from __future__ import annotations

from datetime import UTC, datetime
from statistics import median
from uuid import uuid4

from stock_review_service.models.common import Stance
from stock_review_service.models.evaluation import (
    SignalBatchEvaluationRequest,
    SignalBatchEvaluationResult,
    TradeEvaluationRequest,
    TradeEvaluationResult,
    ViewpointEvaluationRequest,
    ViewpointEvaluationResult,
)


def _directional_path_returns(reference: float, highs: list[float], lows: list[float], closes: list[float], direction: str) -> tuple[float, float, float]:
    if direction == "short":
        end_return = (reference - closes[-1]) / reference
        favorable = max((reference - low) / reference for low in lows)
        adverse = min((reference - high) / reference for high in highs)
    else:
        end_return = (closes[-1] - reference) / reference
        favorable = max((high - reference) / reference for high in highs)
        adverse = min((low - reference) / reference for low in lows)
    return end_return, favorable, adverse


def evaluate_viewpoint(request: ViewpointEvaluationRequest) -> ViewpointEvaluationResult:
    bars = sorted([bar for bar in request.bars if bar.completed], key=lambda bar: bar.timestamp)
    if not bars:
        raise ValueError("No completed bars supplied for viewpoint evaluation")
    raw_return = (bars[-1].close - request.reference_price) / request.reference_price
    benchmark_return = None
    if request.benchmark_bars:
        benchmark = sorted([bar for bar in request.benchmark_bars if bar.completed], key=lambda bar: bar.timestamp)
        if benchmark:
            benchmark_return = (benchmark[-1].close - benchmark[0].close) / benchmark[0].close
    excess_return = raw_return - benchmark_return if benchmark_return is not None else None
    mfe = max((bar.high - request.reference_price) / request.reference_price for bar in bars)
    mae = min((bar.low - request.reference_price) / request.reference_price for bar in bars)
    if request.stance == Stance.BULLISH:
        hit = raw_return >= request.bullish_threshold
    elif request.stance == Stance.BEARISH:
        hit = raw_return <= request.bearish_threshold
    elif request.stance == Stance.NEUTRAL:
        hit = abs(raw_return) <= request.neutral_band
    else:
        hit = False
    verdict = "validated" if hit else "invalidated"
    return ViewpointEvaluationResult(
        uid=f"eval-{request.target_uid}-{request.evaluation_horizon}-{uuid4().hex[:8]}",
        target_uid=request.target_uid,
        target_content_hash=request.target_content_hash,
        evaluation_horizon=request.evaluation_horizon,
        reference_at=request.reference_at,
        reference_price=request.reference_price,
        evaluated_at=bars[-1].timestamp,
        end_price=bars[-1].close,
        raw_return=raw_return,
        benchmark_return=benchmark_return,
        excess_return=excess_return,
        mfe=mfe,
        mae=mae,
        direction_hit=hit,
        thesis_verdict=verdict,
    )


def evaluate_trade_plan(request: TradeEvaluationRequest) -> TradeEvaluationResult:
    bars = sorted([bar for bar in request.bars if bar.completed], key=lambda bar: bar.timestamp)
    if not bars:
        raise ValueError("No completed bars supplied for trade evaluation")
    closes = [bar.close for bar in bars]
    highs = [bar.high for bar in bars]
    lows = [bar.low for bar in bars]
    return_pct, mfe, mae = _directional_path_returns(request.entry_price, highs, lows, closes, request.direction)
    if request.direction == "long":
        stop_hit = request.stop_price is not None and min(lows) <= request.stop_price
        target_hit = request.target_price is not None and max(highs) >= request.target_price
    else:
        stop_hit = request.stop_price is not None and max(highs) >= request.stop_price
        target_hit = request.target_price is not None and min(lows) <= request.target_price
    theoretical_r = None
    if request.stop_price is not None:
        risk = abs(request.entry_price - request.stop_price)
        theoretical_r = ((closes[-1] - request.entry_price) if request.direction == "long" else (request.entry_price - closes[-1])) / risk if risk else None
    return TradeEvaluationResult(
        trade_plan_uid=request.trade_plan_uid,
        evaluated_at=bars[-1].timestamp,
        end_price=closes[-1],
        return_pct=return_pct,
        mfe=mfe,
        mae=mae,
        stop_hit=stop_hit,
        target_hit=target_hit,
        theoretical_r=theoretical_r,
    )


def evaluate_signal_batch(request: SignalBatchEvaluationRequest) -> SignalBatchEvaluationResult:
    returns: list[float] = []
    mfes: list[float] = []
    maes: list[float] = []
    hits = 0
    for event in request.events:
        reference = float(event["reference_price"])
        direction = str(event.get("direction", "long"))
        bars = event.get("bars", [])[: request.horizon_bars]
        if not bars:
            continue
        highs = [float(bar["high"]) for bar in bars]
        lows = [float(bar["low"]) for bar in bars]
        closes = [float(bar["close"]) for bar in bars]
        result, mfe, mae = _directional_path_returns(reference, highs, lows, closes, direction)
        returns.append(result)
        mfes.append(mfe)
        maes.append(mae)
        if result > 0:
            hits += 1
    if not returns:
        return SignalBatchEvaluationResult(
            signal_rule_id=request.signal_rule_id,
            signal_rule_version=request.signal_rule_version,
            sample_size=0,
            hit_rate=0,
            average_return=0,
            median_return=0,
            average_mfe=0,
            average_mae=0,
        )
    return SignalBatchEvaluationResult(
        signal_rule_id=request.signal_rule_id,
        signal_rule_version=request.signal_rule_version,
        sample_size=len(returns),
        hit_rate=hits / len(returns),
        average_return=sum(returns) / len(returns),
        median_return=median(returns),
        average_mfe=sum(mfes) / len(mfes),
        average_mae=sum(maes) / len(maes),
    )
