from __future__ import annotations

from fastapi import APIRouter, Depends

from stock_review_service.api.dependencies import verify_api_token
from stock_review_service.evaluation import evaluate_signal_batch, evaluate_trade_plan, evaluate_viewpoint
from stock_review_service.models.evaluation import (
    SignalBatchEvaluationRequest,
    SignalBatchEvaluationResult,
    TradeEvaluationRequest,
    TradeEvaluationResult,
    ViewpointEvaluationRequest,
    ViewpointEvaluationResult,
)

router = APIRouter(prefix="/v1/evaluations", dependencies=[Depends(verify_api_token)])


@router.post("/viewpoints/compute", response_model=ViewpointEvaluationResult)
def viewpoint(request: ViewpointEvaluationRequest) -> ViewpointEvaluationResult:
    return evaluate_viewpoint(request)


@router.post("/trades/compute", response_model=TradeEvaluationResult)
def trade(request: TradeEvaluationRequest) -> TradeEvaluationResult:
    return evaluate_trade_plan(request)


@router.post("/signals/batch", response_model=SignalBatchEvaluationResult)
def signal_batch(request: SignalBatchEvaluationRequest) -> SignalBatchEvaluationResult:
    return evaluate_signal_batch(request)


@router.get("/due")
def due() -> dict[str, list]:
    # V1 reserves the contract; scheduling is handled by the vault/plugin layer.
    return {"items": []}
