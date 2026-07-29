from __future__ import annotations

from collections import defaultdict
from datetime import UTC, datetime
from pathlib import Path
from typing import Any

from stock_review_service.vault.markdown import dump_markdown, read_markdown
from stock_review_service.vault.repository import VaultRepository


def _link_name(value: str) -> str:
    target = value.removeprefix("[[").removesuffix("]]").split("|", 1)[0]
    return Path(target).name


def refresh_tracking(vault: VaultRepository) -> list[Path]:
    mentions: dict[str, list[dict[str, Any]]] = defaultdict(list)
    for _, data, _ in vault.scan(record_type="analysis.record"):
        if data.get("author_role") != "analyst":
            continue
        subject = str(data.get("subject") or "")
        if not subject:
            continue
        mentions[subject].append(data)

    changed: list[Path] = []
    for subject, records in mentions.items():
        analysts = {str(record.get("primary_author")) for record in records if record.get("primary_author")}
        latest = max(
            (datetime.fromisoformat(str(record.get("decision_at") or record.get("as_of")).replace("Z", "+00:00")) for record in records),
            default=datetime.now(UTC),
        )
        stock_name = _link_name(subject)
        entity_path = vault.managed_path("10-Entities/Stocks") / f"{stock_name}.md"
        if entity_path.exists():
            frontmatter, body = read_markdown(entity_path)
        else:
            frontmatter = {"type": "entity.stock", "stock_name": stock_name, "tracking_status": "inactive"}
            body = f"# {stock_name}\n"
        removed_at_raw = frontmatter.get("removed_at")
        removed_at = datetime.fromisoformat(str(removed_at_raw).replace("Z", "+00:00")) if removed_at_raw else None
        manually_active = frontmatter.get("tracking_source") == "manual" and frontmatter.get("tracking_status") == "active"
        threshold_active = len(analysts) >= 2
        reactivated = removed_at is not None and latest > removed_at
        # A manual removal suppresses the historical two-analyst threshold. The stock
        # is only reactivated when a later analyst mention occurs after removed_at.
        should_be_active = manually_active or (threshold_active and removed_at is None) or reactivated
        if should_be_active:
            frontmatter["tracking_status"] = "active"
            frontmatter["tracking_source"] = "analyst_remention" if reactivated else (frontmatter.get("tracking_source") if manually_active else "analyst_threshold")
            if reactivated:
                frontmatter["reactivated_at"] = latest.isoformat()
                frontmatter["manual_order"] = None
        frontmatter["unique_analyst_count"] = len(analysts)
        frontmatter["last_analyst_mention_at"] = latest.isoformat()
        frontmatter.setdefault("first_analyst_mention_at", min(str(record.get("decision_at") or record.get("as_of")) for record in records))
        entity_path.parent.mkdir(parents=True, exist_ok=True)
        entity_path.write_text(dump_markdown(frontmatter, body), encoding="utf-8")
        changed.append(entity_path)
    return changed
