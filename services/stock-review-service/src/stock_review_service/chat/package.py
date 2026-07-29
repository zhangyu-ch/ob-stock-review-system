from __future__ import annotations

import json
from datetime import UTC, datetime
from pathlib import Path

from stock_review_service.models.chat import ChatMessage, ConversationManifest
from stock_review_service.utils import sha256_json


def write_conversation_package(
    output_dir: Path,
    *,
    conversation_name: str,
    messages: list[ChatMessage],
    command: str | None = None,
    cli_version: str | None = None,
) -> ConversationManifest:
    output_dir.mkdir(parents=True, exist_ok=True)
    (output_dir / "assets").mkdir(exist_ok=True)
    conversation_id = messages[0].conversation_id if messages else "unknown-chat"
    manifest = ConversationManifest(
        conversation_id=conversation_id,
        conversation_name=conversation_name,
        exported_at=datetime.now(UTC),
        message_count=len(messages),
        asset_count=len({content.asset_id for message in messages for content in message.content if hasattr(content, "asset_id")}),
        content_hash=sha256_json([message.model_dump(mode="json") for message in messages]),
        command=command,
        cli_version=cli_version,
    )
    (output_dir / "manifest.json").write_text(manifest.model_dump_json(indent=2), encoding="utf-8")
    with (output_dir / "messages.ndjson").open("w", encoding="utf-8") as handle:
        for message in messages:
            handle.write(message.model_dump_json() + "\n")
    return manifest


def read_conversation_package(directory: Path) -> tuple[ConversationManifest, list[ChatMessage]]:
    manifest = ConversationManifest.model_validate_json((directory / "manifest.json").read_text(encoding="utf-8"))
    messages = [
        ChatMessage.model_validate(json.loads(line))
        for line in (directory / "messages.ndjson").read_text(encoding="utf-8").splitlines()
        if line.strip()
    ]
    return manifest, messages


def materialize_assets(
    messages: list[ChatMessage],
    output_dir: Path,
    *,
    source_dir: Path | None = None,
    command_template: str | None = None,
) -> int:
    """Attach image/file bytes to a conversation package.

    `source_dir` supports workflows where the user's existing Feishu CLI exports
    media separately. `command_template` supports a read-only CLI command with a
    `{key}` placeholder and writes the command's stdout bytes to the asset file.
    """
    import mimetypes
    import shlex
    import subprocess
    from shutil import copy2

    from stock_review_service.chat.feishu import run_lark_cli  # noqa: F401 - documents validator
    from stock_review_service.models.chat import FileContent, ImageContent

    assets_dir = output_dir / "assets"
    assets_dir.mkdir(parents=True, exist_ok=True)
    count = 0

    def locate(key: str) -> Path | None:
        if not source_dir or not source_dir.exists():
            return None
        direct = source_dir / key
        if direct.is_file():
            return direct
        for item in source_dir.rglob("*"):
            if item.is_file() and (item.name == key or item.stem == key):
                return item
        return None

    for message in messages:
        for content in message.content:
            if not isinstance(content, (ImageContent, FileContent)):
                continue
            key = getattr(content, "source_key", None) or content.asset_id.removeprefix("feishu:")
            source = locate(key)
            if source:
                suffix = source.suffix or (".png" if isinstance(content, ImageContent) else ".bin")
                destination = assets_dir / f"{key}{suffix}"
                copy2(source, destination)
            elif command_template:
                if "{key}" not in command_template:
                    raise ValueError("asset command template must contain {key}")
                command = command_template.replace("{key}", key)
                args = shlex.split(command)
                if not args or Path(args[0]).name not in {"lark", "lark-cli"}:
                    raise ValueError("asset command must invoke lark or lark-cli")
                forbidden = {"send", "create", "update", "delete", "patch", "reply", "upload", "overwrite"}
                if forbidden.intersection(part.lower() for part in args):
                    raise ValueError("asset command must be read-only")
                completed = subprocess.run(args, check=True, capture_output=True)
                suffix = ".png" if isinstance(content, ImageContent) else ".bin"
                destination = assets_dir / f"{key}{suffix}"
                destination.write_bytes(completed.stdout)
            else:
                continue
            content.local_path = str(destination.relative_to(output_dir))
            if isinstance(content, FileContent) and not content.file_name:
                content.file_name = destination.name
            count += 1
    return count
