from __future__ import annotations

from datetime import UTC, datetime, timedelta

import pytest

from stock_review_service.models.signals import Bar


@pytest.fixture
def rising_bars() -> list[Bar]:
    start = datetime(2025, 1, 1, tzinfo=UTC)
    bars: list[Bar] = []
    for i in range(120):
        close = 100 + i * 0.55 + ((i % 7) - 3) * 0.12
        bars.append(
            Bar(
                timestamp=start + timedelta(days=i),
                open=close - 0.25,
                high=close + 0.9,
                low=close - 0.8,
                close=close,
                volume=1_000_000 + i * 1000,
                completed=True,
            )
        )
    return bars
