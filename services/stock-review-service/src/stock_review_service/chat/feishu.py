from __future__ import annotations

import json
import shlex
import subprocess
from datetime import UTC, datetime
from pathlib import Path
from typing import Any

from stock_review_service.models.chat import (
    ChatMessage,
    FileContent,
    ImageContent,
    MessageContent,
    Speaker,
    TextContent,
)
from stock_review_service.utils import sha256_json


def run_lark_cli(command: str, *, timeout: int = 180) -> Any:
    """Run an explicitly supplied read-only lark-cli command and parse its JSON output."""
    args = shlex.split(command)
    if not args or Path(args[0]).name not in {"lark-cli", "lark"}:
        raise ValueError("The command must invoke lark-cli or lark")
    forbidden = {"send", "create", "update", "delete", "patch", "reply", "upload", "overwrite"}
    lowered = {part.lower() for part in args}
    if forbidden.intersection(lowered):
        raise ValueError("Only read-only Lark/Feishu commands are allowed by this adapter")
    completed = subprocess.run(args, check=True, capture_output=True, text=True, timeout=timeout)
    return json.loads(completed.stdout)


def load_feishu_export(path: Path) -> Any:
    text = path.read_text(encoding="utf-8")
    if path.suffix.lower() == ".ndjson":
        return [json.loads(line) for line in text.splitlines() if line.strip()]
    return json.loads(text)


def _extract_items(payload: Any) -> list[dict[str, Any]]:
    if isinstance(payload, list):
        return [item for item in payload if isinstance(item, dict)]
    if not isinstance(payload, dict):
        raise TypeError("Feishu export must be a JSON object or array")
    candidates: list[Any] = [
        payload.get("items"),
        payload.get("messages"),
        payload.get("data", {}).get("items") if isinstance(payload.get("data"), dict) else None,
        payload.get("data", {}).get("messages") if isinstance(payload.get("data"), dict) else None,
        payload.get("result", {}).get("items") if isinstance(payload.get("result"), dict) else None,
    ]
    for candidate in candidates:
        if isinstance(candidate, list):
            return [item for item in candidate if isinstance(item, dict)]
    if any(key in payload for key in ["message_id", "msg_type", "body"]):
        return [payload]
    raise ValueError("Could not locate message items in Feishu export")


def _parse_timestamp(value: Any) -> datetime:
    if isinstance(value, datetime):
        return value if value.tzinfo else value.replace(tzinfo=UTC)
    if value is None:
        return datetime.now(UTC)
    text = str(value).strip()
    if text.isdigit():
        number = int(text)
        if number > 10_000_000_000:
            number /= 1000
        return datetime.fromtimestamp(number, tz=UTC)
    parsed = datetime.fromisoformat(text.replace("Z", "+00:00"))
    return parsed if parsed.tzinfo else parsed.replace(tzinfo=UTC)


def _decode_body_content(raw: Any) -> Any:
    if raw is None:
        return {}
    if isinstance(raw, (dict, list)):
        return raw
    if isinstance(raw, str):
        raw = raw.strip()
        if not raw:
            return {}
        try:
            return json.loads(raw)
        except json.JSONDecodeError:
            return {"text": raw}
    return {"text": str(raw)}


def _flatten_post(post: Any) -> list[MessageContent]:
    contents: list[MessageContent] = []
    if not isinstance(post, dict):
        return [TextContent(text=str(post))]
    title = post.get("title")
    if title:
        contents.append(TextContent(text=str(title)))
    rows = post.get("content") or []
    for row in rows:
        if not isinstance(row, list):
            continue
        row_text: list[str] = []
        for node in row:
            if not isinstance(node, dict):
                continue
            tag = node.get("tag")
            if tag == "text":
                row_text.append(str(node.get("text", "")))
            elif tag in {"a", "at"}:
                row_text.append(str(node.get("text") or node.get("user_name") or ""))
            elif tag == "img":
                key = str(node.get("image_key") or node.get("file_key") or "")
                if key:
                    contents.append(ImageContent(asset_id=f"feishu:{key}", source_key=key))
        if row_text:
            contents.append(TextContent(text="".join(row_text)))
    return contents


def _parse_content(item: dict[str, Any]) -> list[MessageContent]:
    msg_type = str(item.get("msg_type") or item.get("message_type") or "text")
    body = item.get("body") if isinstance(item.get("body"), dict) else {}
    raw_content = body.get("content") if body else item.get("content")
    decoded = _decode_body_content(raw_content)
    if msg_type == "text":
        text = decoded.get("text") if isinstance(decoded, dict) else str(decoded)
        return [TextContent(text=str(text or ""))]
    if msg_type == "image":
        key = decoded.get("image_key") if isinstance(decoded, dict) else None
        key = str(key or item.get("image_key") or "unknown")
        return [ImageContent(asset_id=f"feishu:{key}", source_key=key)]
    if msg_type in {"file", "audio", "media"}:
        key = decoded.get("file_key") if isinstance(decoded, dict) else None
        key = str(key or item.get("file_key") or "unknown")
        return [FileContent(asset_id=f"feishu:{key}", file_name=decoded.get("file_name") if isinstance(decoded, dict) else None)]
    if msg_type in {"post", "interactive"}:
        return _flatten_post(decoded)
    return [TextContent(text=json.dumps(decoded, ensure_ascii=False))]


def normalize_feishu_messages(
    payload: Any,
    *,
    conversation_id: str | None = None,
    speaker_map: dict[str, dict[str, str] | str] | None = None,
    ingested_at: datetime | None = None,
) -> list[ChatMessage]:
    items = _extract_items(payload)
    speaker_map = speaker_map or {}
    ingested_at = ingested_at or datetime.now(UTC)
    normalized: list[ChatMessage] = []
    sorted_items = sorted(items, key=lambda item: _parse_timestamp(item.get("create_time") or item.get("sent_at") or item.get("timestamp")).timestamp())
    for index, item in enumerate(sorted_items, start=1):
        sender = item.get("sender") if isinstance(item.get("sender"), dict) else {}
        sender_id = str(
            sender.get("id")
            or sender.get("sender_id")
            or item.get("sender_id")
            or item.get("user_id")
            or "unknown"
        )
        mapping = speaker_map.get(sender_id)
        if isinstance(mapping, dict):
            display_name = mapping.get("display_name") or mapping.get("name") or sender_id
            entity_id = mapping.get("entity_id")
        elif isinstance(mapping, str):
            display_name = mapping
            entity_id = None
        else:
            display_name = str(sender.get("name") or sender.get("display_name") or item.get("sender_name") or sender_id)
            entity_id = None
        message_id = str(item.get("message_id") or item.get("id") or f"message-{index:06d}")
        chat_id = str(conversation_id or item.get("chat_id") or item.get("conversation_id") or "unknown-chat")
        raw_hash = sha256_json(item)
        normalized.append(
            ChatMessage(
                conversation_id=chat_id,
                message_id=message_id,
                sequence=index,
                sent_at=_parse_timestamp(item.get("create_time") or item.get("sent_at") or item.get("timestamp")),
                speaker=Speaker(source_speaker_id=sender_id, display_name=display_name, entity_id=entity_id),
                content=_parse_content(item),
                reply_to_message_id=item.get("parent_id") or item.get("reply_to_message_id"),
                quoted_message_ids=[str(item["root_id"])] if item.get("root_id") else [],
                source_url=item.get("source_url"),
                raw_hash=raw_hash,
                ingested_at=ingested_at,
            )
        )
    return normalized
