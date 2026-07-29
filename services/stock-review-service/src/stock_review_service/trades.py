from __future__ import annotations

from stock_review_service.models.common import ReviewStatus
from stock_review_service.models.trades import TradePlanDraft, TradePlanValidationResult


def validate_trade_plan_for_executable(plan: TradePlanDraft) -> TradePlanValidationResult:
    missing: list[str] = []
    warnings: list[str] = []
    if not plan.stock:
        missing.append("stock")
    if not plan.direction:
        missing.append("direction")
    if not plan.primary_analysis:
        missing.append("primary_analysis")
    if not any(group.conditions for group in plan.trigger_groups):
        missing.append("trigger_conditions")
    if plan.entry_mode == "price_range" and (plan.entry_low is None or plan.entry_high is None):
        missing.append("entry_range")
    elif plan.entry_mode == "single_price" and plan.entry_price is None:
        missing.append("entry_price")
    elif plan.entry_mode == "relative_to_level" and plan.reference_level is None:
        missing.append("reference_level")
    if not plan.stop_conditions:
        missing.append("stop_conditions")
    if not plan.cancellation_conditions:
        missing.append("cancellation_conditions")
    if plan.validity_mode == "trading_days" and not plan.validity_trading_days:
        missing.append("validity_trading_days")
    elif plan.validity_mode == "fixed_date" and plan.valid_until is None:
        missing.append("valid_until")
    elif plan.validity_mode == "until_event" and not plan.validity_event:
        missing.append("validity_event")
    if all(value is None for value in [plan.risk_budget_pct, plan.risk_budget_amount, plan.position_cap_pct]):
        missing.append("risk_budget_or_position_cap")
    if plan.review_status not in {ReviewStatus.HUMAN_APPROVED, ReviewStatus.HUMAN_CORRECTED}:
        missing.append("human_review")
    if plan.entry_low is not None and plan.entry_high is not None and plan.entry_low > plan.entry_high:
        warnings.append("entry_low is greater than entry_high")
    return TradePlanValidationResult(valid_for_executable=not missing, missing_required_fields=missing, warnings=warnings)
