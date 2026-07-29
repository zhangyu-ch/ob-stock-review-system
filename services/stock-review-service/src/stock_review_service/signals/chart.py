from __future__ import annotations

from pathlib import Path

import matplotlib
import pandas as pd

matplotlib.use("Agg")
import matplotlib.pyplot as plt  # noqa: E402


def render_rsi_chart(frame: pd.DataFrame, rsi: pd.Series, output_path: Path, *, title: str = "") -> Path:
    output_path.parent.mkdir(parents=True, exist_ok=True)
    plot_frame = frame.tail(120)
    plot_rsi = rsi.reindex(plot_frame.index)
    figure, axes = plt.subplots(
        2,
        1,
        figsize=(12, 7),
        sharex=True,
        gridspec_kw={"height_ratios": [2, 1]},
        constrained_layout=True,
    )
    price_axis, rsi_axis = axes
    price_axis.plot(plot_frame.index, plot_frame["close"], linewidth=1.5)
    price_axis.set_ylabel("Close")
    price_axis.set_title(title or "Price and RSI(14)")
    price_axis.grid(True, alpha=0.25)

    rsi_axis.plot(plot_rsi.index, plot_rsi, linewidth=1.4)
    for level in (30, 50, 70):
        rsi_axis.axhline(level, linewidth=0.8, linestyle="--")
    rsi_axis.set_ylim(0, 100)
    rsi_axis.set_ylabel("RSI(14)")
    rsi_axis.set_xlabel("Time")
    rsi_axis.grid(True, alpha=0.25)
    figure.savefig(output_path, dpi=150)
    plt.close(figure)
    return output_path
