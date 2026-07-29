from __future__ import annotations

from functools import lru_cache
from pathlib import Path

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_prefix="OBSR_",
        env_file=(".env", "../../.env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    host: str = "127.0.0.1"
    port: int = 8765
    api_token: str | None = None
    cors_origins: list[str] = Field(default_factory=lambda: ["app://obsidian.md", "http://localhost"])

    ai_provider: str = "auto"  # auto, openai, mock
    openai_model: str = "gpt-5"
    openai_api_key: str | None = None
    openai_base_url: str | None = None
    ai_reasoning_effort: str | None = None

    repository_root: Path = Path(__file__).resolve().parents[4]
    skills_root: Path | None = None
    audit_dir: Path = Path("data/audit")
    artifacts_dir: Path = Path("data/artifacts")
    default_timezone: str = "Asia/Shanghai"

    def resolved_skills_root(self) -> Path:
        return (self.skills_root or self.repository_root / "skills").resolve()

    def resolved_audit_dir(self) -> Path:
        path = self.audit_dir
        if not path.is_absolute():
            path = self.repository_root / path
        return path.resolve()

    def resolved_artifacts_dir(self) -> Path:
        path = self.artifacts_dir
        if not path.is_absolute():
            path = self.repository_root / path
        return path.resolve()


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    settings = Settings()
    settings.resolved_audit_dir().mkdir(parents=True, exist_ok=True)
    settings.resolved_artifacts_dir().mkdir(parents=True, exist_ok=True)
    return settings
