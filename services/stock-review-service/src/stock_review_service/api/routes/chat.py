from __future__ import annotations

from datetime import timedelta
from typing import Any

from fastapi import APIRouter, Depends
from pydantic import BaseModel, Field

from stock_review_service.api.dependencies import verify_api_token
from stock_review_service.chat.feishu import normalize_feishu_messages
from stock_review_service.chat.segmenter import segment_messages
from stock_review_service.models.chat import ChatMessage, SourceItem

router = APIRouter(prefix="/v1/chat", dependencies=[Depends(verify_api_token)])


class NormalizeChatRequest(BaseModel):
    payload: Any
    conversation_id: str | None = None
    speaker_map: dict[str, dict[str, str] | str] = Field(default_factory=dict)


class NormalizeChatResponse(BaseModel):
    messages: list[ChatMessage]


class SegmentChatRequest(BaseModel):
    messages: list[ChatMessage]
    max_gap_minutes: int = 20
    max_messages: int = 30


class SegmentChatResponse(BaseModel):
    source_items: list[SourceItem]


@router.post("/normalize", response_model=NormalizeChatResponse)
def normalize_chat(request: NormalizeChatRequest) -> NormalizeChatResponse:
    return NormalizeChatResponse(
        messages=normalize_feishu_messages(
            request.payload,
            conversation_id=request.conversation_id,
            speaker_map=request.speaker_map,
        )
    )


@router.post("/segment", response_model=SegmentChatResponse)
def segment_chat(request: SegmentChatRequest) -> SegmentChatResponse:
    return SegmentChatResponse(
        source_items=segment_messages(
            request.messages,
            max_gap=timedelta(minutes=request.max_gap_minutes),
            max_messages=request.max_messages,
        )
    )
