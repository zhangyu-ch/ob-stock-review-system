from pathlib import Path

from typer.testing import CliRunner

from stock_review_service.cli import app
from stock_review_service.vault import MANAGED_ROOT_FOLDER

runner = CliRunner()


def test_cli_help_loads_all_commands() -> None:
    result = runner.invoke(app, ["--help"])
    assert result.exit_code == 0, result.output
    assert "daily-create" in result.output
    assert "process-chat" in result.output
    assert "validate-vault" in result.output


def test_daily_create_parses_iso_date(tmp_path: Path) -> None:
    vault = tmp_path / "vault"
    result = runner.invoke(
        app,
        ["daily-create", str(vault), "--review-date", "2026-07-27"],
    )
    assert result.exit_code == 0, result.output
    assert (vault / MANAGED_ROOT_FOLDER / "01-Daily" / "2026-07-27.md").exists()


def test_daily_create_rejects_non_iso_date(tmp_path: Path) -> None:
    result = runner.invoke(
        app,
        ["daily-create", str(tmp_path / "vault"), "--review-date", "07/27/2026"],
    )
    assert result.exit_code != 0
    assert "YYYY-MM-DD" in result.output
