from __future__ import annotations

from datetime import datetime
from typing import Annotated, Literal

from pydantic import Field

from .common import StrictModel


class Speaker(StrictModel):
    source_speaker_id: str
    display_name: str
    entity_id: str | None = None


class TextContent(StrictModel):
    type: Literal["text"] = "text"
    text: str


class ImageContent(StrictModel):
    type: Literal["image"] = "image"
    asset_id: str
    local_path: str | None = None
    source_key: str | None = None
    ocr_text: str | None = None
    image_summary: str | None = None


class FileContent(StrictModel):
    type: Literal["file"] = "file"
    asset_id: str
    file_name: str | None = None
    local_path: str | None = None


MessageContent = Annotated[TextContent | ImageContent | FileContent, Field(discriminator="type")]


class ChatMessage(StrictModel):
    schema_version: int = 1
    conversation_id: str
    message_id: str
    sequence: int
    sent_at: datetime
    speaker: Speaker
    content: list[MessageContent]
    reply_to_message_id: str | None = None
    quoted_message_ids: list[str] = Field(default_factory=list)
    source_url: str | None = None
    raw_hash: str
    ingested_at: datetime

    def plain_text(self) -> str:
        chunks: list[str] = []
        for item in self.content:
            if isinstance(item, TextContent):
                chunks.append(item.text)
            elif isinstance(item, ImageContent):
                chunks.append(item.ocr_text or item.image_summary or "[图片]")
            else:
                chunks.append(item.file_name or "[文件]")
        return "\n".join(chunk for chunk in chunks if chunk).strip()


class ConversationManifest(StrictModel):
    schema_version: int = 1
    source_system: str = "feishu"
    conversation_id: str
    conversation_name: str
    exported_at: datetime
    message_count: int
    asset_count: int = 0
    content_hash: str
    command: str | None = None
    cli_version: str | None = None


class SourceItem(StrictModel):
    uid: str
    conversation_id: str
    title: str
    source_kind: str = "chat_segment"
    speaker: Speaker
    start_message_id: str
    end_message_id: str
    evidence_message_ids: list[str]
    started_at: datetime
    ended_at: datetime
    message_count: int
    text: str
    image_asset_ids: list[str] = Field(default_factory=list)
    boundary_method: str = "deterministic"
    boundary_confidence: float = 1.0
