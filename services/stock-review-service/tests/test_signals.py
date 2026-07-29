from __future__ import annotations

from pathlib import Path

from stock_review_service.models.common import Timeframe
from stock_review_service.models.signals import MultiTimeframeRequest, SignalCalculationRequest
from stock_review_service.signals.engine import calculate_resonance, calculate_signal_snapshot


def test_signal_snapshot_and_chart(tmp_path: Path, rising_bars):
    request = SignalCalculationRequest(
        subject="[[600519 贵州茅台]]",
        symbol="600519.SS",
        timeframe=Timeframe.ONE_DAY,
        bars=rising_bars,
        data_source="fixture",
        render_chart=True,
        chart_output_dir=str(tmp_path),
    )
    snapshot = calculate_signal_snapshot(request)
    assert snapshot.bar_status == "completed"
    assert snapshot.ma10 > snapshot.ma20 > snapshot.ma60
    assert snapshot.timeframe_bias in {"bullish", "neutral", "bearish"}
    assert snapshot.chart_path is not None
    assert Path(snapshot.chart_path).exists()


def test_three_timeframe_resonance(rising_bars):
    snapshots = [
        calculate_signal_snapshot(SignalCalculationRequest(subject="[[测试]]", symbol="TEST", timeframe=tf, bars=rising_bars, data_source="fixture"))
        for tf in (Timeframe.ONE_HOUR, Timeframe.ONE_DAY, Timeframe.ONE_WEEK)
    ]
    result = calculate_resonance(snapshots)
    assert result.resonance in {"bullish", "bearish", "non_resonant"}
    assert result.resonance_strength in {"2_of_3", "3_of_3", "none"}
