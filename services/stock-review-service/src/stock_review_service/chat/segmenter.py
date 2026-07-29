from __future__ import annotations

from datetime import timedelta
from uuid import uuid4

from stock_review_service.models.chat import ChatMessage, ImageContent, SourceItem


def segment_messages(
    messages: list[ChatMessage],
    *,
    max_gap: timedelta = timedelta(minutes=20),
    max_messages: int = 30,
) -> list[SourceItem]:
    """Create deterministic source items from consecutive messages.

    Segments remain deliberately conservative: a speaker change, a large time gap, or the
    maximum message count starts a new item. The AI viewpoint splitter may create multiple
    viewpoint candidates from one source item later.
    """
    if not messages:
        return []
    ordered = sorted(messages, key=lambda message: (message.sent_at, message.sequence))
    groups: list[list[ChatMessage]] = []
    current: list[ChatMessage] = []
    for message in ordered:
        if not current:
            current = [message]
            continue
        previous = current[-1]
        same_speaker = message.speaker.source_speaker_id == previous.speaker.source_speaker_id
        close_in_time = message.sent_at - previous.sent_at <= max_gap
        connected_reply = message.reply_to_message_id in {item.message_id for item in current}
        if len(current) < max_messages and ((same_speaker and close_in_time) or connected_reply):
            current.append(message)
        else:
            groups.append(current)
            current = [message]
    if current:
        groups.append(current)

    source_items: list[SourceItem] = []
    for group in groups:
        text_chunks = [message.plain_text() for message in group if message.plain_text()]
        text = "\n".join(f"[{message.sent_at.isoformat()}] {message.speaker.display_name}: {message.plain_text()}" for message in group if message.plain_text())
        image_ids = [
            content.asset_id
            for message in group
            for content in message.content
            if isinstance(content, ImageContent)
        ]
        first_line = text_chunks[0].replace("\n", " ")[:50] if text_chunks else "图片消息"
        source_items.append(
            SourceItem(
                uid=f"srcitem-{group[0].sent_at:%Y%m%d%H%M%S}-{uuid4().hex[:8]}",
                conversation_id=group[0].conversation_id,
                title=f"{group[0].speaker.display_name}｜{first_line}",
                speaker=group[0].speaker,
                start_message_id=group[0].message_id,
                end_message_id=group[-1].message_id,
                evidence_message_ids=[message.message_id for message in group],
                started_at=group[0].sent_at,
                ended_at=group[-1].sent_at,
                message_count=len(group),
                text=text,
                image_asset_ids=image_ids,
            )
        )
    return source_items
