from __future__ import annotations

import base64
from pathlib import Path

from stock_review_service.ai.orchestrator import AIOrchestrator
from stock_review_service.models.media import ImageEvidenceRequest
from stock_review_service.settings import Settings


def test_mock_image_analysis_requires_human():
    settings = Settings(ai_provider="mock", repository_root=Path(__file__).resolve().parents[3])
    result = AIOrchestrator(settings).analyze_image(ImageEvidenceRequest(
        asset_id="asset-1",
        image_base64=base64.b64encode(b"not-a-real-image").decode("ascii"),
        mime_type="image/png",
        context_text="测试",
    ))
    assert result.asset_id == "asset-1"
    assert result.analysis_status == "requires_human"
    assert result.review_status == "ai_reviewed"
