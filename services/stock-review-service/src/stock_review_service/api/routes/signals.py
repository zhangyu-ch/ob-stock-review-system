from __future__ import annotations

from pathlib import Path

from fastapi import APIRouter, Depends
from pydantic import BaseModel

from stock_review_service.api.dependencies import verify_api_token
from stock_review_service.models.signals import (
    MultiTimeframeRequest,
    MultiTimeframeResult,
    SignalCalculationRequest,
    SignalSnapshot,
)
from stock_review_service.signals.engine import calculate_resonance, calculate_signal_snapshot
from stock_review_service.signals.providers import CSVBarProvider

router = APIRouter(prefix="/v1/signals", dependencies=[Depends(verify_api_token)])


@router.post("/calculate", response_model=SignalSnapshot)
def calculate(request: SignalCalculationRequest) -> SignalSnapshot:
    return calculate_signal_snapshot(request)


@router.post("/resonance", response_model=MultiTimeframeResult)
def resonance(request: MultiTimeframeRequest) -> MultiTimeframeResult:
    return calculate_resonance(request.snapshots)


class CSVSignalBundleRequest(BaseModel):
    subject: str
    symbol: str
    one_hour_path: str
    one_day_path: str
    one_week_path: str
    chart_output_dir: str | None = None


class CSVSignalBundleResponse(BaseModel):
    snapshots: list[SignalSnapshot]
    resonance: MultiTimeframeResult


@router.post("/calculate-from-csv", response_model=CSVSignalBundleResponse)
def calculate_from_csv(request: CSVSignalBundleRequest) -> CSVSignalBundleResponse:
    paths = {
        "one_hour": request.one_hour_path,
        "one_day": request.one_day_path,
        "one_week": request.one_week_path,
    }
    snapshots: list[SignalSnapshot] = []
    for timeframe_value, csv_path in paths.items():
        timeframe = __import__("stock_review_service.models.common", fromlist=["Timeframe"]).Timeframe(timeframe_value)
        provider = CSVBarProvider(csv_path)
        snapshots.append(
            calculate_signal_snapshot(
                SignalCalculationRequest(
                    subject=request.subject,
                    symbol=request.symbol,
                    timeframe=timeframe,
                    bars=provider.load(request.symbol, timeframe_value),
                    data_source=f"csv:{Path(csv_path).resolve()}",
                    render_chart=True,
                    chart_output_dir=request.chart_output_dir,
                )
            )
        )
    return CSVSignalBundleResponse(snapshots=snapshots, resonance=calculate_resonance(snapshots))
