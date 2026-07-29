from __future__ import annotations

from datetime import date, datetime
from typing import Any, Literal

from pydantic import Field

from .common import PlanStatus, ReviewStatus, StrictModel, Timeframe


class StructuredCondition(StrictModel):
    id: str
    group_id: str = "A"
    logic_with_previous: Literal["and", "or"] = "and"
    timeframe: Timeframe
    category: str
    metric: str
    operator: Literal[
        "equals",
        "not_equals",
        "greater_than",
        "greater_or_equal",
        "less_than",
        "less_or_equal",
        "crosses_above",
        "crosses_below",
        "contains",
    ]
    value: Any
    required: bool = True
    label: str | None = None


class ConditionGroup(StrictModel):
    id: str
    logic: Literal["all", "any"] = "all"
    conditions: list[StructuredCondition]


class StopCondition(StrictModel):
    mode: Literal[
        "fixed_price",
        "fixed_percentage",
        "atr",
        "technical_invalidation",
        "thesis_invalidation",
        "time_stop",
        "combined",
        "custom",
    ]
    stop_price: float | None = None
    stop_pct: float | None = None
    atr_multiple: float | None = None
    trading_days: int | None = None
    description: str | None = None


class TradePlanGenerationRequest(StrictModel):
    stock: str
    review_date: date
    primary_analysis: dict[str, Any]
    market_analyses: list[dict[str, Any]] = Field(default_factory=list)
    sector_analyses: list[dict[str, Any]] = Field(default_factory=list)
    comparisons: list[dict[str, Any]] = Field(default_factory=list)
    signal_snapshots: list[dict[str, Any]] = Field(default_factory=list)
    user_defaults: dict[str, Any] = Field(default_factory=dict)


class TradePlanDraft(StrictModel):
    schema_version: int = 1
    type: Literal["trade.plan.snapshot"] = "trade.plan.snapshot"
    uid: str
    trade_case: str | None = None
    stock: str
    review_date: date
    as_of: datetime
    plan_status: PlanStatus = PlanStatus.DRAFT
    priority: int = Field(default=3, ge=1, le=5)
    direction: Literal["long", "short"]
    holding_style: Literal["intraday", "short_term", "swing", "medium_term", "long_term"]
    strategy_family: str
    setup: str | None = None
    trigger_method: str | None = None
    trigger_groups: list[ConditionGroup] = Field(default_factory=list)
    entry_mode: Literal[
        "price_range", "single_price", "market_after_trigger", "relative_to_level", "pullback_zone"
    ]
    entry_low: float | None = None
    entry_high: float | None = None
    entry_price: float | None = None
    reference_level: float | None = None
    entry_offset_pct_low: float | None = None
    entry_offset_pct_high: float | None = None
    stop_conditions: list[StopCondition] = Field(default_factory=list)
    cancellation_conditions: list[str] = Field(default_factory=list)
    target_1: float | None = None
    target_2: float | None = None
    valid_from: datetime
    validity_mode: Literal["trading_days", "fixed_date", "until_event", "manual"]
    validity_trading_days: int | None = None
    valid_until: datetime | None = None
    validity_event: str | None = None
    risk_control_mode: str | None = None
    risk_budget_pct: float | None = None
    risk_budget_amount: float | None = None
    position_cap_pct: float | None = None
    position_size: float | None = None
    planned_r_multiple: float | None = None
    primary_analysis: str
    supporting_analyses: list[str] = Field(default_factory=list)
    market_analyses: list[str] = Field(default_factory=list)
    sector_analyses: list[str] = Field(default_factory=list)
    comparison_refs: list[str] = Field(default_factory=list)
    signal_snapshots: list[str] = Field(default_factory=list)
    primary_hypothesis: str
    supporting_evidence: list[str] = Field(default_factory=list)
    invalidation_condition: str
    expected_catalysts: list[str] = Field(default_factory=list)
    execution_model: str | None = None
    risk_model: str | None = None
    exit_model: str | None = None
    method_version: str = "trade-method-v1"
    signal_rule_set_version: str = "technical-signals-v1"
    expected_holding_period: str | None = None
    expected_volatility: float | None = None
    expected_mfe: float | None = None
    expected_mae: float | None = None
    benchmark: str | None = None
    evaluation_policy: str | None = None
    evaluation_horizons: list[str] = Field(default_factory=lambda: ["1d", "5d", "20d", "60d"])
    evaluation_status: str = "not_scheduled"
    next_evaluation_at: datetime | None = None
    deferred_fields: list[str] = Field(default_factory=list)
    waived_fields: list[str] = Field(default_factory=list)
    not_applicable_fields: list[str] = Field(default_factory=list)
    next_completion_at: datetime | None = None
    completion_status: Literal["incomplete", "minimum_complete", "complete"] = "incomplete"
    review_status: ReviewStatus = ReviewStatus.UNREVIEWED
    reviewed_at: datetime | None = None
    ai_generated: bool = True
    generated_at: datetime
    model: str
    prompt_version: str
    input_hash: str


class TradePlanValidationResult(StrictModel):
    valid_for_executable: bool
    missing_required_fields: list[str] = Field(default_factory=list)
    warnings: list[str] = Field(default_factory=list)
