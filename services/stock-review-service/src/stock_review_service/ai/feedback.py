from __future__ import annotations

import json
from datetime import datetime
from pathlib import Path
from typing import Any

from stock_review_service.utils import ensure_parent, stable_json


class FeedbackStore:
    def __init__(self, path: Path) -> None:
        self.path = path
        ensure_parent(path)

    def append(self, event: dict[str, Any]) -> None:
        payload = {**event, "logged_at": datetime.utcnow().isoformat() + "Z"}
        with self.path.open("a", encoding="utf-8") as handle:
            handle.write(stable_json(payload) + "\n")

    def read_all(self) -> list[dict[str, Any]]:
        if not self.path.exists():
            return []
        return [json.loads(line) for line in self.path.read_text(encoding="utf-8").splitlines() if line.strip()]

    def promote_approved(self, destination: Path, *, skill_name: str | None = None) -> int:
        events = self.read_all()
        approved = [
            event
            for event in events
            if event.get("human_action") in {"approved", "corrected"}
            and (skill_name is None or event.get("skill_name") == skill_name)
        ]
        destination.parent.mkdir(parents=True, exist_ok=True)
        with destination.open("w", encoding="utf-8") as handle:
            for event in approved:
                handle.write(json.dumps(event, ensure_ascii=False) + "\n")
        return len(approved)
