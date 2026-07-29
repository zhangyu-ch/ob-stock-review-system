from __future__ import annotations

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from stock_review_service import __version__
from stock_review_service.api.dependencies import get_orchestrator
from stock_review_service.api.routes import ai, chat, evaluations, media, signals, stats
from stock_review_service.models.common import HealthResponse
from stock_review_service.settings import get_settings


def create_app() -> FastAPI:
    settings = get_settings()
    app = FastAPI(
        title="OB Stock Review Service",
        version=__version__,
        description="AI orchestration, Feishu chat processing, signals and evaluation service for the OB Stock Review Obsidian plugin.",
    )
    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )
    app.include_router(ai.router)
    app.include_router(chat.router)
    app.include_router(signals.router)
    app.include_router(media.router)
    app.include_router(evaluations.router)
    app.include_router(stats.router)

    @app.get("/health", response_model=HealthResponse)
    def health() -> HealthResponse:
        orchestrator = get_orchestrator()
        return HealthResponse(status="ok", version=__version__, ai_provider=orchestrator.provider.name)

    return app


app = create_app()
