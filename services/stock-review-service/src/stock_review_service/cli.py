from __future__ import annotations

import json
from datetime import date, datetime
from pathlib import Path
from typing import Annotated

import typer
import uvicorn
import yaml
from rich.console import Console
from rich.table import Table

from stock_review_service.ai import AIOrchestrator
from stock_review_service.chat.feishu import load_feishu_export, normalize_feishu_messages, run_lark_cli
from stock_review_service.chat.package import materialize_assets, read_conversation_package, write_conversation_package
from stock_review_service.chat.segmenter import segment_messages
from stock_review_service.models.analysis import ViewpointSplitRequest
from stock_review_service.models.chat import ImageContent
from stock_review_service.models.media import ImageEvidenceRequest
from stock_review_service.models.common import Timeframe
from stock_review_service.models.signals import SignalCalculationRequest
from stock_review_service.settings import get_settings
from stock_review_service.signals.engine import calculate_signal_snapshot
from stock_review_service.signals.providers import CSVBarProvider, YahooBarProvider
from stock_review_service.tracking import refresh_tracking
from stock_review_service.vault import VaultRepository

app = typer.Typer(no_args_is_help=True, help="OB Stock Review service and data pipeline CLI")
console = Console()


def _parse_iso_date(value: str, *, parameter: str = "review-date") -> date:
    try:
        return date.fromisoformat(value)
    except ValueError as exc:
        raise typer.BadParameter("must use YYYY-MM-DD", param_hint=parameter) from exc


@app.command("serve")
def serve(
    host: str | None = typer.Option(None),
    port: int | None = typer.Option(None),
    reload: bool = typer.Option(False),
) -> None:
    settings = get_settings()
    uvicorn.run(
        "stock_review_service.app:app",
        host=host or settings.host,
        port=port or settings.port,
        reload=reload,
    )


@app.command("init-vault")
def init_vault(vault: Path) -> None:
    repository = VaultRepository(vault)
    repository.initialize(get_settings().repository_root / "contracts")
    console.print(f"[green]Initialized managed folder:[/] {repository.root}")


@app.command("normalize-feishu")
def normalize_feishu(
    input_file: Path,
    output_dir: Path,
    conversation_name: str = typer.Option("飞书研究聊天"),
    conversation_id: str | None = typer.Option(None),
    speaker_map: Path | None = typer.Option(None, help="YAML mapping from Feishu user ID to display name/entity ID"),
    asset_dir: Path | None = typer.Option(None, help="Directory containing media previously downloaded by the user's CLI"),
    asset_command_template: str | None = typer.Option(None, help="Read-only lark command with {key}; stdout is stored as asset bytes"),
) -> None:
    payload = load_feishu_export(input_file)
    mapping = yaml.safe_load(speaker_map.read_text(encoding="utf-8")) if speaker_map else {}
    messages = normalize_feishu_messages(payload, conversation_id=conversation_id, speaker_map=mapping or {})
    materialize_assets(messages, output_dir, source_dir=asset_dir, command_template=asset_command_template)
    manifest = write_conversation_package(output_dir, conversation_name=conversation_name, messages=messages)
    console.print(f"[green]Wrote {manifest.message_count} messages:[/] {output_dir.resolve()}")


@app.command("fetch-feishu")
def fetch_feishu(
    command: str = typer.Option(..., help="Explicit read-only lark-cli command returning JSON"),
    output_dir: Path = typer.Option(...),
    conversation_name: str = typer.Option("飞书研究聊天"),
    conversation_id: str | None = typer.Option(None),
    asset_command_template: str | None = typer.Option(None, help="Read-only lark command with {key}; stdout is stored as media"),
) -> None:
    payload = run_lark_cli(command)
    messages = normalize_feishu_messages(payload, conversation_id=conversation_id)
    materialize_assets(messages, output_dir, command_template=asset_command_template)
    manifest = write_conversation_package(output_dir, conversation_name=conversation_name, messages=messages, command=command)
    console.print(f"[green]Fetched and normalized {manifest.message_count} messages.[/]")


@app.command("analyze-chat-images")
def analyze_chat_images(package_dir: Path) -> None:
    import base64
    import mimetypes

    manifest, messages = read_conversation_package(package_dir)
    orchestrator = AIOrchestrator(get_settings())
    analyzed = 0
    for message in messages:
        context = message.plain_text()
        for content in message.content:
            if not isinstance(content, ImageContent) or not content.local_path:
                continue
            path = package_dir / content.local_path
            if not path.exists():
                continue
            result = orchestrator.analyze_image(
                ImageEvidenceRequest(
                    asset_id=content.asset_id,
                    image_base64=base64.b64encode(path.read_bytes()).decode("ascii"),
                    mime_type=mimetypes.guess_type(path.name)[0] or "image/png",
                    context_text=context,
                )
            )
            content.ocr_text = result.ocr_text
            content.image_summary = result.image_summary
            analyzed += 1
    write_conversation_package(
        package_dir, conversation_name=manifest.conversation_name, messages=messages,
        command=manifest.command, cli_version=manifest.cli_version,
    )
    console.print(f"[green]Analyzed {analyzed} images.[/]")


@app.command("process-chat")
def process_chat(
    package_dir: Path,
    vault: Path,
    review_date: str = typer.Option(..., help="Review date in YYYY-MM-DD format"),
) -> None:
    parsed_review_date = _parse_iso_date(review_date)
    _, messages = read_conversation_package(package_dir)
    items = segment_messages(messages)
    orchestrator = AIOrchestrator(get_settings())
    response = orchestrator.split_viewpoints(
        ViewpointSplitRequest(
            source_items=[item.model_dump(mode="json") for item in items],
            review_date=parsed_review_date,
        )
    )
    repository = VaultRepository(vault)
    repository.initialize(get_settings().repository_root / "contracts")
    for item in items:
        body = f"# {item.title}\n\n{item.text}\n"
        repository.write_note(
            "20-Sources/Items",
            f"{item.started_at:%Y-%m-%d %H%M} {item.title}",
            {"type": "source.item", **item.model_dump(mode="python", exclude_none=True)},
            body,
        )
    for candidate in response.candidates:
        body = "\n".join(
            [
                f"# 观点候选：{candidate.headline}",
                "",
                "## AI 提取结果",
                f"- 作者：{candidate.author_name}",
                f"- 对象：{', '.join(subject.display_name for subject in candidate.subjects)}",
                f"- 方向：{candidate.stance}",
                f"- 周期：{candidate.horizon_bucket}",
                "",
                "## 证据消息",
                *(f"- {message_id}" for message_id in candidate.evidence_message_ids),
            ]
        )
        repository.write_note(
            "30-Analysis/Candidates",
            f"{parsed_review_date.isoformat()} {candidate.author_name} {candidate.headline}",
            {"type": "analysis.candidate", **candidate.model_dump(mode="python", exclude_none=True), "review_date": parsed_review_date},
            body,
        )
    console.print(f"[green]Created {len(items)} source items and {len(response.candidates)} candidates.[/]")


@app.command("daily-create")
def daily_create(
    vault: Path,
    review_date: str = typer.Option(..., help="Review date in YYYY-MM-DD format"),
) -> None:
    parsed_review_date = _parse_iso_date(review_date)
    repository = VaultRepository(vault)
    repository.initialize(get_settings().repository_root / "contracts")
    path = repository.create_daily_review(parsed_review_date)
    console.print(f"[green]Created daily review:[/] {path}")


@app.command("tracking-refresh")
def tracking_refresh(vault: Path) -> None:
    repository = VaultRepository(vault)
    changed = refresh_tracking(repository)
    console.print(f"[green]Updated {len(changed)} stock entity notes.[/]")


@app.command("signals-csv")
def signals_csv(
    symbol: str,
    subject: str,
    timeframe: Timeframe,
    csv_path: Path,
    output: Path | None = None,
    render_chart: bool = True,
) -> None:
    provider = CSVBarProvider(str(csv_path))
    request = SignalCalculationRequest(
        subject=subject,
        symbol=symbol,
        timeframe=timeframe,
        bars=provider.load(symbol, timeframe.value),
        data_source=f"csv:{csv_path}",
        render_chart=render_chart,
        chart_output_dir=str((output or Path.cwd()).parent),
    )
    snapshot = calculate_signal_snapshot(request)
    text = snapshot.model_dump_json(indent=2)
    if output:
        output.parent.mkdir(parents=True, exist_ok=True)
        output.write_text(text, encoding="utf-8")
    else:
        console.print_json(text)


@app.command("signals-yahoo")
def signals_yahoo(
    symbol: str,
    subject: str,
    timeframe: Timeframe,
    output: Path | None = None,
    render_chart: bool = True,
) -> None:
    provider = YahooBarProvider()
    request = SignalCalculationRequest(
        subject=subject,
        symbol=symbol,
        timeframe=timeframe,
        bars=provider.load(symbol, timeframe.value),
        data_source="yahoo",
        render_chart=render_chart,
        chart_output_dir=str((output or Path.cwd()).parent),
    )
    snapshot = calculate_signal_snapshot(request)
    text = snapshot.model_dump_json(indent=2)
    if output:
        output.parent.mkdir(parents=True, exist_ok=True)
        output.write_text(text, encoding="utf-8")
    else:
        console.print_json(text)


@app.command("validate-vault")
def validate_vault(vault: Path) -> None:
    repository = VaultRepository(vault)
    table = Table(title="Vault record summary")
    table.add_column("Type")
    table.add_column("Count", justify="right")
    counts: dict[str, int] = {}
    for _, frontmatter, _ in repository.scan():
        record_type = str(frontmatter.get("type") or "untyped")
        counts[record_type] = counts.get(record_type, 0) + 1
    for key in sorted(counts):
        table.add_row(key, str(counts[key]))
    console.print(table)


@app.command("promote-feedback")
def promote_feedback(
    destination: Path,
    skill_name: str | None = None,
) -> None:
    orchestrator = AIOrchestrator(get_settings())
    count = orchestrator.feedback.promote_approved(destination, skill_name=skill_name)
    console.print(f"[green]Promoted {count} approved feedback events.[/]")


if __name__ == "__main__":
    app()
