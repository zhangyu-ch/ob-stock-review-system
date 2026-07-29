from __future__ import annotations

from datetime import UTC, datetime
from pathlib import Path
from uuid import uuid4

import numpy as np
import pandas as pd

from stock_review_service.models.common import Resonance, Timeframe, TimeframeBias
from stock_review_service.models.signals import (
    Bar,
    MultiTimeframeResult,
    SignalCalculationRequest,
    SignalSnapshot,
)
from stock_review_service.signals.chart import render_rsi_chart
from stock_review_service.utils import sha256_json


def bars_to_frame(bars: list[Bar]) -> pd.DataFrame:
    records = [bar.model_dump(mode="python") for bar in bars if bar.completed]
    frame = pd.DataFrame.from_records(records)
    if frame.empty:
        raise ValueError("No completed bars were supplied")
    frame["timestamp"] = pd.to_datetime(frame["timestamp"], utc=True)
    frame = frame.sort_values("timestamp").drop_duplicates("timestamp", keep="last")
    frame = frame.set_index("timestamp")
    return frame[["open", "high", "low", "close", "volume"]].astype(float)


def _wilder(series: pd.Series, period: int) -> pd.Series:
    return series.ewm(alpha=1 / period, adjust=False, min_periods=period).mean()


def _atr(frame: pd.DataFrame, period: int = 14) -> pd.Series:
    previous_close = frame["close"].shift(1)
    true_range = pd.concat(
        [
            frame["high"] - frame["low"],
            (frame["high"] - previous_close).abs(),
            (frame["low"] - previous_close).abs(),
        ],
        axis=1,
    ).max(axis=1)
    return _wilder(true_range, period)


def _rsi(close: pd.Series, period: int = 14) -> pd.Series:
    delta = close.diff()
    gain = delta.clip(lower=0)
    loss = -delta.clip(upper=0)
    average_gain = _wilder(gain, period)
    average_loss = _wilder(loss, period)
    rs = average_gain / average_loss.replace(0, np.nan)
    rsi = 100 - (100 / (1 + rs))
    rsi = rsi.where(average_loss != 0, 100.0)
    rsi = rsi.where(average_gain != 0, 0.0)
    return rsi


def _position(value: float, reference: float, threshold_pct: float = 0.3) -> str:
    if reference == 0:
        return "near"
    difference_pct = abs(value - reference) / abs(reference) * 100
    if difference_pct <= threshold_pct:
        return "near"
    return "above" if value > reference else "below"


def _slope_state(series: pd.Series, atr: pd.Series, lookback: int = 3) -> str:
    denominator = float(atr.iloc[-1])
    if not np.isfinite(denominator) or denominator == 0:
        return "flat"
    score = float(series.iloc[-1] - series.iloc[-1 - lookback]) / denominator
    if score > 0.10:
        return "rising"
    if score < -0.10:
        return "falling"
    return "flat"


def _cross_event(short: pd.Series, long: pd.Series, up_name: str, down_name: str) -> list[str]:
    previous = float(short.iloc[-2] - long.iloc[-2])
    current = float(short.iloc[-1] - long.iloc[-1])
    if previous <= 0 < current:
        return [up_name]
    if previous >= 0 > current:
        return [down_name]
    return []


def _last_kdj_cross(k: pd.Series, d: pd.Series, lookback: int = 3) -> tuple[str, int | None]:
    diff = k - d
    for bars_since in range(0, lookback):
        current_index = len(diff) - 1 - bars_since
        previous_index = current_index - 1
        if previous_index < 0:
            break
        previous = float(diff.iloc[previous_index])
        current = float(diff.iloc[current_index])
        if previous <= 0 < current:
            return "golden", bars_since
        if previous >= 0 > current:
            return "death", bars_since
    return "none", None


def calculate_signal_snapshot(request: SignalCalculationRequest) -> SignalSnapshot:
    frame = bars_to_frame(request.bars)
    close = frame["close"]
    atr14 = _atr(frame, 14)

    ema12 = close.ewm(span=12, adjust=False).mean()
    ema26 = close.ewm(span=26, adjust=False).mean()
    dif = ema12 - ema26
    dea = dif.ewm(span=9, adjust=False).mean()
    histogram = 2 * (dif - dea)

    current_hist = float(histogram.iloc[-1])
    previous_hist = float(histogram.iloc[-2])
    epsilon = 1e-6
    if current_hist > epsilon:
        histogram_sign = "positive"
    elif current_hist < -epsilon:
        histogram_sign = "negative"
    else:
        histogram_sign = "zero"
    if abs(current_hist) > abs(previous_hist) + epsilon:
        histogram_momentum = "expanding"
    elif abs(current_hist) + epsilon < abs(previous_hist):
        histogram_momentum = "contracting"
    else:
        histogram_momentum = "unchanged"

    current_dif = float(dif.iloc[-1])
    previous_dif = float(dif.iloc[-2])
    near_zero_threshold = max(float(atr14.iloc[-1]) * 0.01, epsilon)
    if previous_dif <= 0 < current_dif:
        fast_zero_position = "cross_up"
    elif previous_dif >= 0 > current_dif:
        fast_zero_position = "cross_down"
    elif abs(current_dif) <= near_zero_threshold:
        fast_zero_position = "near_zero"
    else:
        fast_zero_position = "above" if current_dif > 0 else "below"

    ma10 = close.rolling(10).mean()
    ma20 = close.rolling(20).mean()
    ma60 = close.rolling(60).mean()
    current_ma10 = float(ma10.iloc[-1])
    current_ma20 = float(ma20.iloc[-1])
    current_ma60 = float(ma60.iloc[-1])
    if current_ma10 > current_ma20 > current_ma60:
        ma_alignment = "bullish"
    elif current_ma10 < current_ma20 < current_ma60:
        ma_alignment = "bearish"
    else:
        ma_alignment = "mixed"
    ma10_slope = _slope_state(ma10, atr14)
    ma20_slope = _slope_state(ma20, atr14)
    ma60_slope = _slope_state(ma60, atr14)
    close_value = float(close.iloc[-1])
    price_vs_ma10 = _position(close_value, current_ma10)
    price_vs_ma20 = _position(close_value, current_ma20)
    price_vs_ma60 = _position(close_value, current_ma60)
    ma_cross_events = []
    ma_cross_events += _cross_event(ma10, ma20, "ma10_cross_ma20_up", "ma10_cross_ma20_down")
    ma_cross_events += _cross_event(ma10, ma60, "ma10_cross_ma60_up", "ma10_cross_ma60_down")
    ma_cross_events += _cross_event(ma20, ma60, "ma20_cross_ma60_up", "ma20_cross_ma60_down")

    lowest_low = frame["low"].rolling(9).min()
    highest_high = frame["high"].rolling(9).max()
    denominator = (highest_high - lowest_low).replace(0, np.nan)
    rsv = ((close - lowest_low) / denominator * 100).fillna(50.0)
    k = rsv.ewm(alpha=1 / 3, adjust=False).mean()
    d = k.ewm(alpha=1 / 3, adjust=False).mean()
    j = 3 * k - 2 * d
    k_value = float(k.iloc[-1])
    d_value = float(d.iloc[-1])
    j_value = float(j.iloc[-1])
    kdj_cross, bars_since_cross = _last_kdj_cross(k, d, lookback=3)
    if k_value >= 80 and d_value >= 80:
        kdj_zone = "overbought"
    elif k_value <= 20 and d_value <= 20:
        kdj_zone = "oversold"
    else:
        kdj_zone = "neutral"

    rsi14 = _rsi(close, 14)
    rsi_value = float(rsi14.iloc[-1])
    if rsi_value < 30:
        rsi_zone = "oversold"
    elif rsi_value < 50:
        rsi_zone = "weak"
    elif rsi_value < 70:
        rsi_zone = "bullish"
    else:
        rsi_zone = "overbought"
    rsi_delta = rsi_value - float(rsi14.iloc[-4])
    if rsi_delta > 3:
        rsi_trend = "rising"
    elif rsi_delta < -3:
        rsi_trend = "falling"
    else:
        rsi_trend = "flat"

    bullish: list[str] = []
    bearish: list[str] = []
    score = 0
    if histogram_sign == "positive":
        score += 1
        bullish.append("macd_histogram_positive")
    elif histogram_sign == "negative":
        score -= 1
        bearish.append("macd_histogram_negative")
    if current_dif > near_zero_threshold:
        score += 1
        bullish.append("dif_above_zero")
    elif current_dif < -near_zero_threshold:
        score -= 1
        bearish.append("dif_below_zero")
    if ma_alignment == "bullish":
        score += 2
        bullish.append("bullish_ma_alignment")
    elif ma_alignment == "bearish":
        score -= 2
        bearish.append("bearish_ma_alignment")
    slopes = [ma10_slope, ma20_slope, ma60_slope]
    if slopes.count("rising") >= 2:
        score += 1
        bullish.append("at_least_two_ma_rising")
    if slopes.count("falling") >= 2:
        score -= 1
        bearish.append("at_least_two_ma_falling")
    positions = [price_vs_ma10, price_vs_ma20, price_vs_ma60]
    if positions.count("above") == 3:
        score += 1
        bullish.append("price_above_all_ma")
    if positions.count("below") == 3:
        score -= 1
        bearish.append("price_below_all_ma")
    if kdj_cross == "golden" and bars_since_cross is not None and bars_since_cross <= 2:
        score += 1
        bullish.append("recent_kdj_golden_cross")
    if kdj_cross == "death" and bars_since_cross is not None and bars_since_cross <= 2:
        score -= 1
        bearish.append("recent_kdj_death_cross")
    if rsi_value >= 50 and rsi_trend == "rising":
        score += 1
        bullish.append("rsi_gte_50_and_rising")
    if rsi_value < 50 and rsi_trend == "falling":
        score -= 1
        bearish.append("rsi_lt_50_and_falling")

    bias = TimeframeBias.BULLISH if score >= 3 else TimeframeBias.BEARISH if score <= -3 else TimeframeBias.NEUTRAL
    data_hash = sha256_json([bar.model_dump(mode="json") for bar in request.bars if bar.completed])
    as_of = frame.index[-1].to_pydatetime()
    snapshot = SignalSnapshot(
        uid=f"sig-{request.symbol}-{as_of:%Y%m%d%H%M}-{str(request.timeframe)}-{uuid4().hex[:6]}",
        subject=request.subject,
        symbol=request.symbol,
        timeframe=request.timeframe,
        as_of=as_of,
        close_price=close_value,
        macd_histogram=current_hist,
        macd_histogram_sign=histogram_sign,
        macd_histogram_momentum=histogram_momentum,
        macd_fast_zero_position=fast_zero_position,
        ma10=current_ma10,
        ma20=current_ma20,
        ma60=current_ma60,
        ma10_slope=ma10_slope,
        ma20_slope=ma20_slope,
        ma60_slope=ma60_slope,
        ma_alignment=ma_alignment,
        price_vs_ma10=price_vs_ma10,
        price_vs_ma20=price_vs_ma20,
        price_vs_ma60=price_vs_ma60,
        ma_cross_events=ma_cross_events,
        k=k_value,
        d=d_value,
        j=j_value,
        kdj_cross=kdj_cross,
        kdj_zone=kdj_zone,
        kdj_bars_since_cross=bars_since_cross,
        rsi14_value=rsi_value,
        rsi14_zone=rsi_zone,
        rsi14_trend=rsi_trend,
        timeframe_score=score,
        timeframe_bias=bias,
        triggered_bullish=bullish,
        triggered_bearish=bearish,
        data_source=request.data_source,
        source_data_hash=data_hash,
        calculated_at=datetime.now(UTC),
    )
    if request.render_chart:
        output_dir = Path(request.chart_output_dir or ".").resolve()
        chart_path = output_dir / f"{request.symbol}-{as_of:%Y%m%d}-{str(request.timeframe)}-rsi.png"
        render_rsi_chart(frame, rsi14, chart_path, title=f"{request.symbol} {str(request.timeframe)}")
        snapshot.chart_path = str(chart_path)
    return snapshot


def calculate_resonance(snapshots: list[SignalSnapshot]) -> MultiTimeframeResult:
    by_timeframe = {snapshot.timeframe: snapshot for snapshot in snapshots}
    required = [Timeframe.ONE_HOUR, Timeframe.ONE_DAY, Timeframe.ONE_WEEK]
    missing = [timeframe.value for timeframe in required if timeframe not in by_timeframe]
    if missing:
        raise ValueError(f"Missing signal snapshots: {', '.join(missing)}")
    biases = {timeframe: by_timeframe[timeframe].timeframe_bias for timeframe in required}
    bullish = [tf for tf, bias in biases.items() if bias == TimeframeBias.BULLISH]
    bearish = [tf for tf, bias in biases.items() if bias == TimeframeBias.BEARISH]
    if len(bullish) >= 2 and not bearish:
        resonance = Resonance.BULLISH
        resonant = bullish
    elif len(bearish) >= 2 and not bullish:
        resonance = Resonance.BEARISH
        resonant = bearish
    else:
        resonance = Resonance.NON_RESONANT
        resonant = []
    strength = "3_of_3" if len(resonant) == 3 else "2_of_3" if len(resonant) == 2 else "none"
    sample = snapshots[0]
    return MultiTimeframeResult(
        subject=sample.subject,
        symbol=sample.symbol,
        one_hour_bias=biases[Timeframe.ONE_HOUR],
        one_day_bias=biases[Timeframe.ONE_DAY],
        one_week_bias=biases[Timeframe.ONE_WEEK],
        resonance=resonance,
        resonance_strength=strength,
        resonant_timeframes=resonant,
    )
