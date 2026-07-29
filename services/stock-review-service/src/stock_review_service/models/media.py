from __future__ import annotations

from datetime import datetime
from typing import Literal

from pydantic import Field

from .common import ReviewStatus, StrictModel


class ImageEvidenceRequest(StrictModel):
    asset_id: str
    image_base64: str
    mime_type: str = "image/png"
    context_text: str = ""


class ImageEvidenceResult(StrictModel):
    asset_id: str
    ocr_text: str | None = None
    image_summary: str
    chart_observations: list[str] = Field(default_factory=list)
    detected_entities: list[str] = Field(default_factory=list)
    uncertainty_notes: list[str] = Field(default_factory=list)
    generated_at: datetime
    model: str
    prompt_version: str
    review_status: ReviewStatus = ReviewStatus.AI_REVIEWED
    analysis_status: Literal["completed", "requires_human"] = "completed"
