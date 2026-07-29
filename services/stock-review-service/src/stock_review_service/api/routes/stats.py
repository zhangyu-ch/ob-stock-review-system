from __future__ import annotations

from fastapi import APIRouter, Depends

from stock_review_service.api.dependencies import verify_api_token

router = APIRouter(prefix="/v1/stats", dependencies=[Depends(verify_api_token)])


@router.get("/analysts")
def analyst_stats() -> dict[str, list]:
    return {"items": []}


@router.get("/strategies")
def strategy_stats() -> dict[str, list]:
    return {"items": []}


@router.get("/signals")
def signal_stats() -> dict[str, list]:
    return {"items": []}
