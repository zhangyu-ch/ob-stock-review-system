from __future__ import annotations

from datetime import UTC, datetime, timedelta
from pathlib import Path

import pytest

from stock_review_service.tracking import refresh_tracking
from stock_review_service.vault import MANAGED_ROOT_FOLDER, VaultRepository
from stock_review_service.vault.markdown import dump_markdown, read_markdown


def analyst_record(uid: str, analyst: str, when: datetime) -> dict:
    return {
        "type": "analysis.record",
        "uid": uid,
        "author_role": "analyst",
        "primary_author": f"[[{MANAGED_ROOT_FOLDER}/10-Entities/Analysts/{analyst}|{analyst}]]",
        "scope": "stock",
        "subject": (
            f"[[{MANAGED_ROOT_FOLDER}/10-Entities/Stocks/600519 贵州茅台|贵州茅台]]"
        ),
        "decision_at": when.isoformat(),
        "as_of": when.isoformat(),
        "review_status": "human_approved",
    }


def test_tracking_threshold_and_remention(tmp_path: Path) -> None:
    vault = VaultRepository(tmp_path)
    vault.initialize()
    t0 = datetime(2026, 7, 1, tzinfo=UTC)
    vault.write_note("30-Analysis/Analyst", "a", analyst_record("a", "张三", t0), "# A")
    vault.write_note(
        "30-Analysis/Analyst",
        "b",
        analyst_record("b", "李四", t0 + timedelta(days=1)),
        "# B",
    )
    refresh_tracking(vault)
    stock_path = vault.managed_path("10-Entities/Stocks/600519 贵州茅台.md")
    fm, body = read_markdown(stock_path)
    assert fm["tracking_status"] == "active"
    removal = t0 + timedelta(days=5)
    fm["tracking_status"] = "removed"
    fm["removed_at"] = removal.isoformat()
    stock_path.write_text(dump_markdown(fm, body), encoding="utf-8")

    # Historical two-analyst mentions do not immediately reactivate after a manual removal.
    refresh_tracking(vault)
    fm, _ = read_markdown(stock_path)
    assert fm["tracking_status"] == "removed"

    vault.write_note(
        "30-Analysis/Analyst",
        "c",
        analyst_record("c", "王五", removal + timedelta(days=1)),
        "# C",
    )
    refresh_tracking(vault)
    fm, _ = read_markdown(stock_path)
    assert fm["tracking_status"] == "active"
    assert fm["tracking_source"] == "analyst_remention"


def test_repository_isolated_to_managed_root(tmp_path: Path) -> None:
    repository = VaultRepository(tmp_path)
    repository.initialize()

    unrelated = tmp_path / "其他项目" / "同名观点.md"
    unrelated.parent.mkdir(parents=True)
    unrelated_content = dump_markdown(
        {"type": "analysis.record", "uid": "outside", "review_date": "2026-07-27"},
        "# 其他项目",
    )
    unrelated.write_text(unrelated_content, encoding="utf-8")

    managed = repository.write_note(
        "30-Analysis/Self",
        "同名观点",
        {"type": "analysis.record", "uid": "inside", "review_date": "2026-07-27"},
        "# 交易复盘项目",
    )

    assert managed.is_relative_to(tmp_path / MANAGED_ROOT_FOLDER)
    assert {record[1]["uid"] for record in repository.scan(record_type="analysis.record")} == {
        "inside"
    }
    assert unrelated.read_text(encoding="utf-8") == unrelated_content

    symlink = repository.managed_path("30-Analysis/Self/外部符号链接.md")
    try:
        symlink.symlink_to(unrelated)
    except (OSError, NotImplementedError):
        pass
    else:
        assert "outside" not in {record[1].get("uid") for record in repository.scan()}

    with pytest.raises(ValueError, match="cannot escape"):
        repository.managed_path("../其他项目")

    with pytest.raises(ValueError, match="outside"):
        repository.update_note(unrelated, {"review_status": "human_approved"})

    with pytest.raises(ValueError, match="outside"):
        repository.replace_ai_summary(unrelated, "不应写入")


def test_repository_accepts_managed_folder_as_input(tmp_path: Path) -> None:
    managed_root = tmp_path / MANAGED_ROOT_FOLDER
    repository = VaultRepository(managed_root)
    repository.initialize()
    path = repository.write_note("01-Daily", "2026-07-27", {"type": "review.daily"}, "# 日报")

    assert repository.vault_root == tmp_path.resolve()
    assert repository.root == managed_root.resolve()
    assert path == managed_root / "01-Daily/2026-07-27.md"


def test_initialize_does_not_overwrite_existing_managed_scaffold(tmp_path: Path) -> None:
    contracts = tmp_path / "contracts"
    (contracts / "bases").mkdir(parents=True)
    (contracts / "templates").mkdir(parents=True)
    (contracts / "bases" / "DailyReview.base").write_text("first", encoding="utf-8")
    (contracts / "templates" / "T.md").write_text("template", encoding="utf-8")

    repository = VaultRepository(tmp_path / "vault")
    repository.initialize(contracts)
    managed_base = repository.managed_path("00-System/Bases/DailyReview.base")
    assert managed_base.read_text(encoding="utf-8") == "first"

    managed_base.write_text("user-customized", encoding="utf-8")
    (contracts / "bases" / "DailyReview.base").write_text("second", encoding="utf-8")
    repository.initialize(contracts)

    assert managed_base.read_text(encoding="utf-8") == "user-customized"
