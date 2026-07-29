from __future__ import annotations

from fastapi import APIRouter, Depends

from stock_review_service.ai import AIOrchestrator
from stock_review_service.api.dependencies import get_orchestrator, verify_api_token
from stock_review_service.models.media import ImageEvidenceRequest, ImageEvidenceResult

router = APIRouter(prefix="/v1/media", dependencies=[Depends(verify_api_token)])


@router.post("/analyze-image", response_model=ImageEvidenceResult)
def analyze_image(
    request: ImageEvidenceRequest,
    orchestrator: AIOrchestrator = Depends(get_orchestrator),
) -> ImageEvidenceResult:
    return orchestrator.analyze_image(request)
