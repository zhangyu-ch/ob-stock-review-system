from __future__ import annotations

from datetime import datetime
from typing import Literal

from pydantic import Field

from .common import Stance, StrictModel
from .signals import Bar


class ViewpointEvaluationRequest(StrictModel):
    target_uid: str
    target_content_hash: str
    stance: Stance
    reference_at: datetime
    reference_price: float
    evaluation_horizon: str
    bars: list[Bar]
    benchmark_bars: list[Bar] = Field(default_factory=list)
    bullish_threshold: float = 0.02
    bearish_threshold: float = -0.02
    neutral_band: float = 0.02


class ViewpointEvaluationResult(StrictModel):
    type: Literal["evaluation.record"] = "evaluation.record"
    uid: str
    evaluation_type: Literal["viewpoint"] = "viewpoint"
    target_uid: str
    target_content_hash: str
    evaluation_horizon: str
    reference_at: datetime
    reference_price: float
    evaluated_at: datetime
    end_price: float
    raw_return: float
    benchmark_return: float | None = None
    excess_return: float | None = None
    mfe: float
    mae: float
    direction_hit: bool
    thesis_verdict: Literal["validated", "partially_validated", "invalidated", "unresolved"]
    evaluation_policy_version: str = "directional-v1"


class TradeEvaluationRequest(StrictModel):
    trade_plan_uid: str
    direction: Literal["long", "short"]
    entry_price: float
    stop_price: float | None = None
    target_price: float | None = None
    bars: list[Bar]


class TradeEvaluationResult(StrictModel):
    trade_plan_uid: str
    evaluated_at: datetime
    end_price: float
    return_pct: float
    mfe: float
    mae: float
    stop_hit: bool
    target_hit: bool
    theoretical_r: float | None = None


class SignalBatchEvaluationRequest(StrictModel):
    signal_rule_id: str
    signal_rule_version: str
    horizon_bars: int
    events: list[dict]


class SignalBatchEvaluationResult(StrictModel):
    signal_rule_id: str
    signal_rule_version: str
    sample_size: int
    hit_rate: float
    average_return: float
    median_return: float
    average_mfe: float
    average_mae: float
