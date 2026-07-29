from __future__ import annotations

from typing import Any

from pydantic import BaseModel

from stock_review_service.ai.feedback import FeedbackStore
from stock_review_service.ai.mock_provider import CandidateList, MockAIProvider
from stock_review_service.ai.provider import AIProvider, OpenAIProvider
from stock_review_service.ai.skills import SkillRegistry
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
from stock_review_service.models.media import ImageEvidenceRequest, ImageEvidenceResult
from stock_review_service.settings import Settings


class AIOrchestrator:
    def __init__(self, settings: Settings) -> None:
        self.settings = settings
        self.skills = SkillRegistry(settings.resolved_skills_root())
        self.provider = self._build_provider()
        self.feedback = FeedbackStore(settings.resolved_audit_dir() / "human-feedback.jsonl")

    def _build_provider(self) -> AIProvider:
        provider = self.settings.ai_provider
        if provider == "mock":
            return MockAIProvider()
        if provider == "openai" or (provider == "auto" and self.settings.openai_api_key):
            return OpenAIProvider(
                model=self.settings.openai_model,
                api_key=self.settings.openai_api_key,
                base_url=self.settings.openai_base_url,
                reasoning_effort=self.settings.ai_reasoning_effort,
            )
        return MockAIProvider()

    def split_viewpoints(self, request: ViewpointSplitRequest) -> ViewpointSplitResponse:
        skill = self.skills.load("viewpoint-generator")
        result = self.provider.generate_structured(
            skill=skill,
            payload=request.model_dump(mode="json"),
            output_model=CandidateList,
        )
        return ViewpointSplitResponse(
            candidates=result.candidates,
            provider=self.provider.name,
            model=self.provider.model,
            prompt_version=skill.version,
        )

    def review_viewpoint(self, request: AIReviewRequest) -> AIReviewResult:
        skill = self.skills.load("viewpoint-reviewer")
        return self.provider.generate_structured(
            skill=skill,
            payload=request.model_dump(mode="json"),
            output_model=AIReviewResult,
        )

    def compare(self, request: ComparisonRequest) -> ComparisonResult:
        skill = self.skills.load("viewpoint-comparison")
        return self.provider.generate_structured(
            skill=skill,
            payload=request.model_dump(mode="json"),
            output_model=ComparisonResult,
        )

    def generate_trade_plan(self, request: TradePlanGenerationRequest) -> TradePlanDraft:
        skill = self.skills.load("trade-plan-generator")
        return self.provider.generate_structured(
            skill=skill,
            payload=request.model_dump(mode="json"),
            output_model=TradePlanDraft,
        )

    def synthesize_daily(self, request: DailySynthesisRequest) -> DailySynthesisResult:
        skill = self.skills.load("daily-summary")
        return self.provider.generate_structured(
            skill=skill,
            payload=request.model_dump(mode="json"),
            output_model=DailySynthesisResult,
        )

    def analyze_image(self, request: ImageEvidenceRequest) -> ImageEvidenceResult:
        import base64

        skill = self.skills.load("image-evidence")
        result = self.provider.analyze_image_structured(
            skill=skill,
            image_bytes=base64.b64decode(request.image_base64),
            mime_type=request.mime_type,
            context_text=request.context_text,
            output_model=ImageEvidenceResult,
        )
        # Provider output cannot know the caller's stable asset ID reliably.
        return result.model_copy(update={"asset_id": request.asset_id})

    def log_human_feedback(self, payload: dict[str, Any]) -> None:
        self.feedback.append(payload)


class OutputEnvelope(BaseModel):
    data: Any
