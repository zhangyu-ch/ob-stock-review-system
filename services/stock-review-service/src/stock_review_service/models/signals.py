from __future__ import annotations

from datetime import datetime
from typing import Literal

from pydantic import Field, model_validator

from .common import Resonance, StrictModel, Timeframe, TimeframeBias


class Bar(StrictModel):
    timestamp: datetime
    open: float
    high: float
    low: float
    close: float
    volume: float = 0.0
    completed: bool = True


class SignalSnapshot(StrictModel):
    schema_version: int = 1
    type: Literal["signal.snapshot"] = "signal.snapshot"
    uid: str
    subject: str
    symbol: str
    timeframe: Timeframe
    as_of: datetime
    bar_status: Literal["completed", "partial"] = "completed"
    close_price: float
    macd_histogram: float
    macd_histogram_sign: Literal["positive", "negative", "zero"]
    macd_histogram_momentum: Literal["expanding", "contracting", "unchanged"]
    macd_fast_zero_position: Literal["above", "below", "cross_up", "cross_down", "near_zero"]
    ma10: float
    ma20: float
    ma60: float
    ma10_slope: Literal["rising", "flat", "falling"]
    ma20_slope: Literal["rising", "flat", "falling"]
    ma60_slope: Literal["rising", "flat", "falling"]
    ma_alignment: Literal["bullish", "bearish", "mixed"]
    price_vs_ma10: Literal["above", "below", "near"]
    price_vs_ma20: Literal["above", "below", "near"]
    price_vs_ma60: Literal["above", "below", "near"]
    ma_cross_events: list[str] = Field(default_factory=list)
    k: float
    d: float
    j: float
    kdj_cross: Literal["golden", "death", "none"]
    kdj_zone: Literal["overbought", "neutral", "oversold"]
    kdj_bars_since_cross: int | None = None
    rsi14_value: float
    rsi14_zone: Literal["oversold", "weak", "bullish", "overbought"]
    rsi14_trend: Literal["rising", "flat", "falling"]
    timeframe_score: int
    timeframe_bias: TimeframeBias
    triggered_bullish: list[str] = Field(default_factory=list)
    triggered_bearish: list[str] = Field(default_factory=list)
    rule_set_version: str = "technical-signals-v1"
    data_source: str
    source_data_hash: str
    calculated_at: datetime
    chart_path: str | None = None


class SignalCalculationRequest(StrictModel):
    subject: str
    symbol: str
    timeframe: Timeframe
    bars: list[Bar]
    data_source: str = "provided"
    render_chart: bool = False
    chart_output_dir: str | None = None

    @model_validator(mode="after")
    def validate_bars(self) -> "SignalCalculationRequest":
        completed = [bar for bar in self.bars if bar.completed]
        if len(completed) < 65:
            raise ValueError("At least 65 completed bars are required")
        return self


class MultiTimeframeRequest(StrictModel):
    subject: str
    symbol: str
    snapshots: list[SignalSnapshot]


class MultiTimeframeResult(StrictModel):
    subject: str
    symbol: str
    one_hour_bias: TimeframeBias
    one_day_bias: TimeframeBias
    one_week_bias: TimeframeBias
    resonance: Resonance
    resonance_strength: Literal["2_of_3", "3_of_3", "none"]
    resonant_timeframes: list[Timeframe] = Field(default_factory=list)
