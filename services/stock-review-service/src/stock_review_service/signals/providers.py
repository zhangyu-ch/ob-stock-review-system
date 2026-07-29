from __future__ import annotations

from abc import ABC, abstractmethod
from pathlib import Path

import pandas as pd

from stock_review_service.models.signals import Bar


class BarProvider(ABC):
    @abstractmethod
    def load(self, symbol: str, timeframe: str) -> list[Bar]:
        raise NotImplementedError


class CSVBarProvider(BarProvider):
    def __init__(self, path_template: str) -> None:
        self.path_template = path_template

    def load(self, symbol: str, timeframe: str) -> list[Bar]:
        path = Path(self.path_template.format(symbol=symbol, timeframe=timeframe))
        frame = pd.read_csv(path)
        timestamp_column = next((name for name in ["timestamp", "date", "datetime", "time"] if name in frame.columns), None)
        if timestamp_column is None:
            raise ValueError(f"CSV {path} requires a timestamp/date/datetime/time column")
        return [
            Bar(
                timestamp=row[timestamp_column],
                open=row["open"],
                high=row["high"],
                low=row["low"],
                close=row["close"],
                volume=row.get("volume", 0),
                completed=bool(row.get("completed", True)),
            )
            for _, row in frame.iterrows()
        ]


class YahooBarProvider(BarProvider):
    """Optional provider. Install the service with the `yahoo` extra to use it."""

    def load(self, symbol: str, timeframe: str) -> list[Bar]:
        try:
            import yfinance as yf
        except ImportError as exc:
            raise RuntimeError("Install ob-stock-review-service[yahoo] to use YahooBarProvider") from exc
        interval_map = {"one_hour": "60m", "one_day": "1d", "one_week": "1wk"}
        period_map = {"one_hour": "6mo", "one_day": "2y", "one_week": "10y"}
        frame = yf.download(symbol, interval=interval_map[timeframe], period=period_map[timeframe], progress=False, auto_adjust=False)
        if frame.empty:
            raise ValueError(f"No Yahoo data returned for {symbol} {timeframe}")
        if getattr(frame.columns, "nlevels", 1) > 1:
            frame.columns = frame.columns.get_level_values(0)
        return [
            Bar(
                timestamp=index.to_pydatetime(),
                open=float(row["Open"]),
                high=float(row["High"]),
                low=float(row["Low"]),
                close=float(row["Close"]),
                volume=float(row.get("Volume", 0)),
                completed=True,
            )
            for index, row in frame.dropna(subset=["Open", "High", "Low", "Close"]).iterrows()
        ]
