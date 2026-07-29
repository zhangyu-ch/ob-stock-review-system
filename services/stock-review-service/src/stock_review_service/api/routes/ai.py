from __future__ import annotations

from typing import Any

from fastapi import APIRouter, Depends
from pydantic import BaseModel, Field

from stock_review_service.ai import AIOrchestrator
from stock_review_service.api.dependencies import get_orchestrator, verify_api_token
from stock_review_service.models.analysis import (
    AIReviewRequest,
    AIReviewResult,
    ComparisonRequest,
    ComparisonResult,
    DailySynthesisRequest,
    DailySynthesisResult,
    ViewpointSplitRequest,
    ViewpointSplitResponse,
)
from stock_review_service.models.trades import TradePlanDraft, TradePlanGenerationRequest

router = APIRouter(prefix="/v1", dependencies=[Depends(verify_api_token)])


@router.post("/viewpoints/split", response_model=ViewpointSplitResponse)
def split_viewpoints(
    request: ViewpointSplitRequest,
    orchestrator: AIOrchestrator = Depends(get_orchestrator),
) -> ViewpointSplitResponse:
    return orchestrator.split_viewpoints(request)


@router.post("/viewpoints/review", response_model=AIReviewResult)
def review_viewpoint(
    request: AIReviewRequest,
    orchestrator: AIOrchestrator = Depends(get_orchestrator),
) -> AIReviewResult:
    return orchestrator.review_viewpoint(request)


@router.post("/analyses/compare", response_model=ComparisonResult)
def compare_analyses(
    request: ComparisonRequest,
    orchestrator: AIOrchestrator = Depends(get_orchestrator),
) -> ComparisonResult:
    return orchestrator.compare(request)


@router.post("/trades/generate", response_model=TradePlanDraft)
def generate_trade_plan(
    request: TradePlanGenerationRequest,
    orchestrator: AIOrchestrator = Depends(get_orchestrator),
) -> TradePlanDraft:
    return orchestrator.generate_trade_plan(request)


@router.post("/daily/synthesize", response_model=DailySynthesisResult)
def synthesize_daily(
    request: DailySynthesisRequest,
    orchestrator: AIOrchestrator = Depends(get_orchestrator),
) -> DailySynthesisResult:
    return orchestrator.synthesize_daily(request)


class FeedbackRequest(BaseModel):
    skill_name: str
    human_action: str
    candidate_id: str | None = None
    generator_version: str | None = None
    reviewer_version: str | None = None
    generator_output: dict[str, Any] = Field(default_factory=dict)
    ai_review_output: dict[str, Any] = Field(default_factory=dict)
    human_final_output: dict[str, Any] = Field(default_factory=dict)
    field_differences: list[dict[str, Any]] = Field(default_factory=list)


@router.post("/feedback")
def log_feedback(
    request: FeedbackRequest,
    orchestrator: AIOrchestrator = Depends(get_orchestrator),
) -> dict[str, bool]:
    orchestrator.log_human_feedback(request.model_dump(mode="json"))
    return {"ok": True}
