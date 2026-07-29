from __future__ import annotations

from functools import lru_cache

from fastapi import Header, HTTPException, status

from stock_review_service.ai import AIOrchestrator
from stock_review_service.settings import get_settings


@lru_cache(maxsize=1)
def get_orchestrator() -> AIOrchestrator:
    return AIOrchestrator(get_settings())


def verify_api_token(authorization: str | None = Header(default=None)) -> None:
    expected = get_settings().api_token
    if not expected:
        return
    if authorization != f"Bearer {expected}":
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid API token")
