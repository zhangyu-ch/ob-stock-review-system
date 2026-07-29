from __future__ import annotations

from datetime import date, datetime
from enum import Enum
from pathlib import Path
from typing import Any

import yaml


def _yaml_value(value: Any) -> Any:
    if isinstance(value, Enum):
        return value.value
    if isinstance(value, (datetime, date)):
        return value.isoformat()
    if isinstance(value, dict):
        return {key: _yaml_value(item) for key, item in value.items() if item is not None}
    if isinstance(value, list):
        return [_yaml_value(item) for item in value]
    return value


def dump_markdown(frontmatter: dict[str, Any], body: str) -> str:
    yaml_text = yaml.safe_dump(
        _yaml_value(frontmatter),
        allow_unicode=True,
        sort_keys=False,
        default_flow_style=False,
        width=1000,
    ).strip()
    return f"---\n{yaml_text}\n---\n\n{body.rstrip()}\n"


def parse_markdown(text: str) -> tuple[dict[str, Any], str]:
    if not text.startswith("---\n"):
        return {}, text
    try:
        _, yaml_text, body = text.split("---", 2)
    except ValueError:
        return {}, text
    data = yaml.safe_load(yaml_text) or {}
    return data, body.lstrip("\n")


def read_markdown(path: Path) -> tuple[dict[str, Any], str]:
    return parse_markdown(path.read_text(encoding="utf-8"))
