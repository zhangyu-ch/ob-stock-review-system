from __future__ import annotations

from datetime import UTC, date, datetime
from pathlib import Path

from stock_review_service.ai.orchestrator import AIOrchestrator
from stock_review_service.models.trades import TradePlanGenerationRequest
from stock_review_service.settings import Settings
from stock_review_service.trades import validate_trade_plan_for_executable


def analysis() -> dict:
    now = datetime.now(UTC).isoformat()
    return {
        "schema_version": 1,
        "type": "analysis.record",
        "uid": "ana-self-1",
        "viewpoint_chain_id": "chain-1",
        "author_role": "self",
        "primary_author": "[[我]]",
        "authors": ["[[我]]"],
        "scope": "stock",
        "subject": "[[600519 贵州茅台]]",
        "decision_at": now,
        "as_of": now,
        "review_date": date.today().isoformat(),
        "stance": "bullish",
        "horizon_bucket": "one_to_four_weeks",
        "change_type": "new",
        "headline": "趋势改善但等待确认",
        "review_status": "human_approved",
        "reviewed_at": now,
        "created_at": now,
        "updated_at": now,
        "body_markdown": "失效条件：跌破关键低点。",
    }


def test_trade_plan_generation_and_validation():
    settings = Settings(ai_provider="mock", repository_root=Path(__file__).resolve().parents[3])
    draft = AIOrchestrator(settings).generate_trade_plan(
        TradePlanGenerationRequest(stock="[[600519 贵州茅台]]", review_date=date.today(), primary_analysis=analysis())
    )
    result = validate_trade_plan_for_executable(draft)
    assert draft.ai_generated is True
    assert result.valid_for_executable is False
    assert "trigger_groups" in result.missing_required_fields or "risk_budget_or_position_cap" in result.missing_required_fields
