#!/usr/bin/env python3
"""Build a deterministic, openable demonstration Vault for OB Stock Review V1."""
from __future__ import annotations

import json
import math
import shutil
import sys
from datetime import UTC, date, datetime, timedelta
from pathlib import Path
from zoneinfo import ZoneInfo

import matplotlib.pyplot as plt
import pandas as pd
import yaml

REPO = Path(__file__).resolve().parents[1]
SERVICE_SRC = REPO / "services" / "stock-review-service" / "src"
sys.path.insert(0, str(SERVICE_SRC))

from stock_review_service.ai.orchestrator import AIOrchestrator  # noqa: E402
from stock_review_service.chat.feishu import load_feishu_export, normalize_feishu_messages  # noqa: E402
from stock_review_service.chat.package import materialize_assets, write_conversation_package  # noqa: E402
from stock_review_service.chat.segmenter import segment_messages  # noqa: E402
from stock_review_service.evaluation.engine import evaluate_viewpoint  # noqa: E402
from stock_review_service.models.analysis import (  # noqa: E402
    AnalysisRecord,
    ComparisonRequest,
    DailySynthesisRequest,
    ViewpointSplitRequest,
)
from stock_review_service.models.common import (  # noqa: E402
    AuthorRole,
    ChangeType,
    HorizonBucket,
    ReviewStatus,
    Scope,
    Stance,
    Timeframe,
)
from stock_review_service.models.evaluation import ViewpointEvaluationRequest  # noqa: E402
from stock_review_service.models.signals import SignalCalculationRequest  # noqa: E402
from stock_review_service.models.trades import StopCondition, TradePlanGenerationRequest  # noqa: E402
from stock_review_service.settings import Settings  # noqa: E402
from stock_review_service.signals.engine import calculate_resonance, calculate_signal_snapshot  # noqa: E402
from stock_review_service.signals.providers import CSVBarProvider  # noqa: E402
from stock_review_service.utils import sha256_json  # noqa: E402
from stock_review_service.vault import MANAGED_ROOT_FOLDER, VaultRepository  # noqa: E402
from stock_review_service.vault.markdown import dump_markdown  # noqa: E402

TZ = ZoneInfo("Asia/Shanghai")
REVIEW_DATE = date(2026, 7, 27)
DEMO_NOW = datetime(2026, 7, 27, 20, 30, tzinfo=TZ)
VAULT = REPO / "example-vault"
DATA_ROOT = VAULT / MANAGED_ROOT_FOLDER
EXAMPLES = REPO / "examples"
MARKET_DATA = EXAMPLES / "market-data"
FEISHU = EXAMPLES / "feishu"


def managed_link(relative: str, alias: str | None = None) -> str:
    target = f"{MANAGED_ROOT_FOLDER}/{relative}".removesuffix(".md")
    display = alias or Path(relative).stem
    return f"[[{target}|{display}]]"


STOCK_FILE = "600519-贵州茅台"
STOCK_LINK = managed_link(f"10-Entities/Stocks/{STOCK_FILE}", "贵州茅台")
ZHANG_FILE = "分析师-张三"
LI_FILE = "分析师-李四"
ZHANG_LINK = managed_link(f"10-Entities/Analysts/{ZHANG_FILE}", "张三")
LI_LINK = managed_link(f"10-Entities/Analysts/{LI_FILE}", "李四")
SELF_LINK = managed_link("10-Entities/Analysts/我", "我")
MARKET_LINK = managed_link("10-Entities/Markets/A股", "A股")
BENCHMARK_LINK = managed_link("10-Entities/Markets/沪深300", "沪深300")
FOOD_LINK = managed_link("10-Entities/Classifications/食品饮料", "食品饮料")
BAIJIU_LINK = managed_link("10-Entities/Classifications/白酒", "白酒")
DIVIDEND_LINK = managed_link("10-Entities/Classifications/高股息", "高股息")
RECOVERY_LINK = managed_link("10-Entities/Classifications/消费复苏", "消费复苏")
CITIC_LINK = managed_link("10-Entities/Institutions/中信证券", "中信证券")
GTHAITONG_LINK = managed_link("10-Entities/Institutions/国泰海通", "国泰海通")


def write_text(path: Path, text: str) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(text, encoding="utf-8")


def create_market_csv(path: Path, timeframe: Timeframe, *, drift: float, wave: float) -> None:
    count = 96
    if timeframe == Timeframe.ONE_HOUR:
        timestamps = []
        cursor = datetime(2026, 7, 27, 15, 0, tzinfo=TZ)
        while len(timestamps) < count:
            if cursor.weekday() < 5 and cursor.hour in {10, 11, 14, 15}:
                timestamps.append(cursor)
            cursor -= timedelta(hours=1)
        timestamps.reverse()
    elif timeframe == Timeframe.ONE_DAY:
        timestamps = [
            value.to_pydatetime().replace(hour=15, minute=0, second=0, microsecond=0, tzinfo=TZ)
            for value in pd.bdate_range(end="2026-07-24", periods=count)
        ]
    else:
        timestamps = [
            value.to_pydatetime().replace(hour=15, minute=0, second=0, microsecond=0, tzinfo=TZ)
            for value in pd.date_range(end="2026-07-24", periods=count, freq="W-FRI")
        ]

    rows: list[dict[str, object]] = []
    previous = 1320.0
    for index, timestamp in enumerate(timestamps):
        close = 1320.0 + drift * index + wave * math.sin(index / 5.0) + 2.5 * math.sin(index / 2.7)
        open_price = previous + 1.2 * math.sin(index / 3.0)
        high = max(open_price, close) + 7 + (index % 4)
        low = min(open_price, close) - 6 - (index % 3)
        rows.append(
            {
                "timestamp": timestamp.isoformat(),
                "open": round(open_price, 2),
                "high": round(high, 2),
                "low": round(low, 2),
                "close": round(close, 2),
                "volume": int(800000 + index * 9000 + 50000 * abs(math.sin(index / 4))),
                "completed": True,
            }
        )
        previous = close
    path.parent.mkdir(parents=True, exist_ok=True)
    pd.DataFrame(rows).to_csv(path, index=False)


def create_chat_fixture() -> None:
    FEISHU.mkdir(parents=True, exist_ok=True)
    asset_dir = FEISHU / "assets"
    asset_dir.mkdir(exist_ok=True)
    image_path = asset_dir / "chart_600519.png"
    x = list(range(30))
    y = [1450 + 4.5 * i + 18 * math.sin(i / 3) for i in x]
    fig, ax = plt.subplots(figsize=(8, 4.2))
    ax.plot(x, y)
    ax.set_title("600519.SS demo price chart")
    ax.set_xlabel("Bar")
    ax.set_ylabel("Price")
    ax.grid(True, alpha=0.25)
    fig.tight_layout()
    fig.savefig(image_path, dpi=120)
    plt.close(fig)

    raw = {
        "data": {
            "items": [
                {
                    "message_id": "om_demo_001",
                    "chat_id": "oc_demo_stock_research",
                    "create_time": "2026-07-27T09:05:00+08:00",
                    "msg_type": "text",
                    "sender": {"id": "ou_zhang", "name": "张三"},
                    "body": {
                        "content": json.dumps(
                            {
                                "text": "600519 贵州茅台日线维持买入，中期看多。食品饮料和白酒景气度修复，利润率改善是主要驱动；技术面 MA10、MA20、MA60 逐步转为多头，风险是跌破前低后观点失效。"
                            },
                            ensure_ascii=False,
                        )
                    },
                },
                {
                    "message_id": "om_demo_002",
                    "chat_id": "oc_demo_stock_research",
                    "create_time": "2026-07-27T09:08:00+08:00",
                    "msg_type": "image",
                    "sender": {"id": "ou_zhang", "name": "张三"},
                    "body": {"content": json.dumps({"image_key": "chart_600519"})},
                    "parent_id": "om_demo_001",
                },
                {
                    "message_id": "om_demo_003",
                    "chat_id": "oc_demo_stock_research",
                    "create_time": "2026-07-27T09:35:00+08:00",
                    "msg_type": "text",
                    "sender": {"id": "ou_li", "name": "李四"},
                    "body": {
                        "content": json.dumps(
                            {
                                "text": "贵州茅台 600519 周线仍偏多，但短线中性，估值修复需要成交量确认。白酒板块相对强度回升，若日线跌破 20 日均线则需降低预期。"
                            },
                            ensure_ascii=False,
                        )
                    },
                },
                {
                    "message_id": "om_demo_004",
                    "chat_id": "oc_demo_stock_research",
                    "create_time": "2026-07-27T10:10:00+08:00",
                    "msg_type": "text",
                    "sender": {"id": "ou_zhang", "name": "张三"},
                    "body": {
                        "content": json.dumps(
                            {
                                "text": "A股大盘短期震荡偏多，成交额温和回升。消费复苏和高股息仍是值得跟踪的主题，但如果市场广度快速走弱则应降低仓位。"
                            },
                            ensure_ascii=False,
                        )
                    },
                },
            ]
        }
    }
    write_text(FEISHU / "raw-chat.json", json.dumps(raw, ensure_ascii=False, indent=2))
    speaker_map = {
        "ou_zhang": {"display_name": "张三", "entity_id": "analyst-zhang-san"},
        "ou_li": {"display_name": "李四", "entity_id": "analyst-li-si"},
    }
    write_text(FEISHU / "speaker-map.yaml", yaml.safe_dump(speaker_map, allow_unicode=True, sort_keys=False))


def create_entity_pages(repo: VaultRepository) -> None:
    repo.write_note(
        "10-Entities/Stocks",
        STOCK_FILE,
        {
            "schema_version": 1,
            "type": "entity.stock",
            "uid": "stock-cn-600519",
            "stock_code": "600519",
            "ticker": "600519.SS",
            "stock_name": "贵州茅台",
            "market": MARKET_LINK,
            "classifications": [FOOD_LINK, BAIJIU_LINK, DIVIDEND_LINK],
            "tracking_status": "active",
            "tracking_source": "analyst_threshold",
            "unique_analyst_count": 2,
            "manual_order": 1,
            "created_at": DEMO_NOW.isoformat(),
            "updated_at": DEMO_NOW.isoformat(),
        },
        """# 贵州茅台（600519）

## 当前有效观点

![[0-交易复盘/00-System/Bases/Stock.base#当前有效观点]]

## 历史分析师观点

![[0-交易复盘/00-System/Bases/Stock.base#历史分析师观点]]

## 我的历史观点

![[0-交易复盘/00-System/Bases/Stock.base#我的历史观点]]

## 每日跟踪

![[0-交易复盘/00-System/Bases/Stock.base#每日跟踪]]

## 信号历史

![[0-交易复盘/00-System/Bases/Stock.base#信号历史]]

## 观点对照

![[0-交易复盘/00-System/Bases/Stock.base#观点对照]]

## 交易计划

![[0-交易复盘/00-System/Bases/Stock.base#交易计划]]
""",
        overwrite=True,
    )
    for filename, name, uid, institution in [
        (ZHANG_FILE, "张三", "analyst-zhang-san", CITIC_LINK),
        (LI_FILE, "李四", "analyst-li-si", GTHAITONG_LINK),
    ]:
        repo.write_note(
            "10-Entities/Analysts",
            filename,
            {
                "schema_version": 1,
                "type": "entity.analyst",
                "uid": uid,
                "analyst_name": name,
                "current_institution": institution,
                "created_at": DEMO_NOW.isoformat(),
                "updated_at": DEMO_NOW.isoformat(),
            },
            f"""# 分析师：{name}

## 今日观点

![[0-交易复盘/00-System/Bases/Analyst.base#今日观点]]

## 全部历史观点

![[0-交易复盘/00-System/Bases/Analyst.base#全部历史观点]]

## 个股观点

![[0-交易复盘/00-System/Bases/Analyst.base#个股观点]]

## 板块观点

![[0-交易复盘/00-System/Bases/Analyst.base#板块观点]]

## 与我的观点对照

![[0-交易复盘/00-System/Bases/Analyst.base#与我的观点对照]]
""",
            overwrite=True,
        )
    for name in ["中信证券", "国泰海通"]:
        repo.write_note(
            "10-Entities/Institutions",
            name,
            {"type": "entity.institution", "name": name, "created_at": DEMO_NOW.isoformat()},
            f"# {name}\n",
            overwrite=True,
        )
    repo.write_note(
        "10-Entities/Analysts",
        "我",
        {
            "schema_version": 1,
            "type": "entity.analyst",
            "uid": "analyst-self",
            "analyst_name": "我",
            "author_role": "self",
            "created_at": DEMO_NOW.isoformat(),
            "updated_at": DEMO_NOW.isoformat(),
        },
        "# 我\n",
        overwrite=True,
    )
    for name, uid, kind in [
        ("A股", "market-cn-a", "market"),
        ("沪深300", "index-csi-300", "index"),
    ]:
        repo.write_note(
            "10-Entities/Markets",
            name,
            {
                "schema_version": 1,
                "type": "entity.market",
                "uid": uid,
                "market_name": name,
                "market_kind": kind,
                "created_at": DEMO_NOW.isoformat(),
                "updated_at": DEMO_NOW.isoformat(),
            },
            f"# {name}\n",
            overwrite=True,
        )
    classifications = [
        ("食品饮料", "cls-sw-l1-food-beverage", "sw_l1", None),
        ("白酒", "cls-sw-l2-baijiu", "sw_l2", FOOD_LINK),
        ("高股息", "cls-theme-high-dividend", "custom_theme", None),
        ("消费复苏", "cls-concept-consumption-recovery", "concept", None),
    ]
    for name, uid, kind, parent in classifications:
        repo.write_note(
            "10-Entities/Classifications",
            name,
            {
                "schema_version": 1,
                "type": "classification.entity",
                "uid": uid,
                "name": name,
                "classification_type": kind,
                "parent_classification": parent,
                "aliases": [],
                "status": "active",
                "review_status": "human_approved",
                "reviewed_at": DEMO_NOW.isoformat(),
            },
            f"# {name}\n\n## 相关记录\n",
            overwrite=True,
        )
    repo.write_note(
        "10-Entities/Classifications",
        "顺周期消费-候选",
        {
            "schema_version": 1,
            "type": "classification.candidate",
            "candidate_name": "顺周期消费",
            "suggested_type": "concept",
            "source_analysis": managed_link("30-Analysis/Analyst/2026-07-27-张三-贵州茅台-中期看多"),
            "possible_matches": [RECOVERY_LINK],
            "ai_confidence": 0.62,
            "review_status": "ai_reviewed",
            "reviewed_at": DEMO_NOW.isoformat(),
        },
        "# 新概念候选：顺周期消费\n\n请人工决定新建、合并为 [[0-交易复盘/10-Entities/Classifications/消费复苏|消费复苏]]，或拒绝。\n",
        overwrite=True,
    )


def create_chat_and_candidates(repo: VaultRepository, orchestrator: AIOrchestrator):
    payload = load_feishu_export(FEISHU / "raw-chat.json")
    speaker_map = yaml.safe_load((FEISHU / "speaker-map.yaml").read_text(encoding="utf-8"))
    messages = normalize_feishu_messages(
        payload,
        conversation_id="oc_demo_stock_research",
        speaker_map=speaker_map,
        ingested_at=DEMO_NOW,
    )
    package_dir = DATA_ROOT / "20-Sources/Chat/demo-conversation"
    materialize_assets(messages, package_dir, source_dir=FEISHU / "assets")
    for message in messages:
        for content in message.content:
            if getattr(content, "type", "") == "image":
                content.ocr_text = None
                content.image_summary = "示例股价图；原图已保留。mock 模式要求人工核对图中细节。"
    manifest = write_conversation_package(
        package_dir,
        conversation_name="股票研究群（演示）",
        messages=messages,
        command="demo fixture; no live Feishu call",
        cli_version="demo-v1",
    )
    manifest_data = manifest.model_dump(mode="json")
    manifest_data["exported_at"] = DEMO_NOW.isoformat()
    write_text(package_dir / "manifest.json", json.dumps(manifest_data, ensure_ascii=False, indent=2))

    chat_body = ["# 股票研究群（演示）", ""]
    for message in messages:
        chat_body.extend([f"## {message.sent_at:%H:%M}｜{message.speaker.display_name}", ""])
        for content in message.content:
            if getattr(content, "type", "") == "text":
                chat_body.append(content.text)
            elif getattr(content, "type", "") == "image":
                if content.local_path:
                    chat_body.append(f"![[{MANAGED_ROOT_FOLDER}/20-Sources/Chat/demo-conversation/{content.local_path}]]")
                chat_body.append(f"> AI 派生说明：{content.image_summary}")
        chat_body.extend(["", f"^msg-{message.message_id}", ""])
    repo.write_note(
        "20-Sources/Chat",
        "2026-07-27-股票研究群-演示",
        {
            "schema_version": 1,
            "type": "source.snapshot",
            "uid": "source-chat-demo-20260727",
            "source_system": "feishu",
            "source_resource_type": "chat",
            "conversation_id": "oc_demo_stock_research",
            "title_raw": "股票研究群（演示）",
            "source_created_at": "2026-07-27T09:05:00+08:00",
            "source_modified_at": "2026-07-27T10:10:00+08:00",
            "fetched_at": DEMO_NOW.isoformat(),
            "content_hash": manifest_data["content_hash"],
            "immutable": True,
        },
        "\n".join(chat_body),
        overwrite=True,
    )

    items = segment_messages(messages)
    stable_items = []
    source_links: dict[str, str] = {}
    for index, item in enumerate(items, start=1):
        stable = item.model_copy(update={"uid": f"srcitem-demo-{index:03d}"})
        stable_items.append(stable)
        source_name = f"2026-07-27-聊天观点-{index:02d}-{stable.speaker.display_name}"
        source_links[stable.uid] = managed_link(f"20-Sources/Items/{source_name}")
        evidence_links = "\n".join(
            f"- [[{MANAGED_ROOT_FOLDER}/20-Sources/Chat/2026-07-27-股票研究群-演示#^msg-{message_id}|{message_id}]]"
            for message_id in stable.evidence_message_ids
        )
        repo.write_note(
            "20-Sources/Items",
            source_name,
            {
                "schema_version": 1,
                "type": "source.item",
                **stable.model_dump(mode="python", exclude_none=True),
                "parent_snapshot": managed_link("20-Sources/Chat/2026-07-27-股票研究群-演示"),
                "review_status": "human_approved",
                "reviewed_at": DEMO_NOW.isoformat(),
            },
            f"# {stable.title}\n\n## 标准化内容\n\n{stable.text}\n\n## 消息级证据\n\n{evidence_links}\n",
            overwrite=True,
        )

    split = orchestrator.split_viewpoints(
        ViewpointSplitRequest(
            source_items=[item.model_dump(mode="json") for item in stable_items],
            review_date=REVIEW_DATE,
        )
    )
    candidates = []
    for index, candidate in enumerate(split.candidates, start=1):
        candidate = candidate.model_copy(update={"candidate_id": f"cand-demo-{index:03d}", "generated_at": DEMO_NOW})
        source_item = next(item for item in stable_items if item.uid == candidate.source_item_id)
        reviewed = orchestrator.review_viewpoint(
            __import__("stock_review_service.models.analysis", fromlist=["AIReviewRequest"]).AIReviewRequest(
                candidate=candidate,
                source_item=source_item.model_dump(mode="json"),
            )
        ).model_copy(update={"reviewed_at": DEMO_NOW})
        reviewed_candidate = reviewed.reviewed_candidate.model_copy(
            update={"candidate_id": candidate.candidate_id, "generated_at": DEMO_NOW, "review_status": ReviewStatus.AI_REVIEWED}
        )
        candidates.append(reviewed_candidate)
        candidate_name = f"2026-07-27-观点候选-{index:02d}-{reviewed_candidate.author_name}"
        repo.write_note(
            "30-Analysis/Candidates",
            candidate_name,
            {
                "schema_version": 1,
                "type": "analysis.candidate",
                **reviewed_candidate.model_dump(mode="python", exclude_none=True),
                "source_item": source_links.get(reviewed_candidate.source_item_id),
                "review_date": REVIEW_DATE,
                "reviewed_at": DEMO_NOW.isoformat(),
                "ai_review_verdict": reviewed.verdict,
                "ai_review_issues": [issue.model_dump(mode="python") for issue in reviewed.issues],
            },
            f"# 观点候选：{reviewed_candidate.headline}\n\n- 作者：{reviewed_candidate.author_name}\n- 方向：{reviewed_candidate.stance}\n- 周期：{reviewed_candidate.horizon_bucket}\n\n请在 OB 审核队列中进行人工审核。\n",
            overwrite=True,
        )
    return messages, stable_items, candidates, source_links


def create_analysis_records(repo: VaultRepository, candidates, source_links):
    stock_candidates = [
        candidate
        for candidate in candidates
        if any(subject.display_name in {"600519", "贵州茅台"} for subject in candidate.subjects)
    ]
    zhang_candidate = next(candidate for candidate in stock_candidates if candidate.author_name == "张三")
    li_candidate = next(candidate for candidate in stock_candidates if candidate.author_name == "李四")
    records: list[AnalysisRecord] = []
    specs = [
        (
            zhang_candidate,
            "ana-demo-zhang-600519-20260727",
            "chain-demo-zhang-600519",
            ZHANG_LINK,
            CITIC_LINK,
            Stance.BULLISH,
            HorizonBucket.ONE_TO_THREE_MONTHS,
            "2026-07-27-张三-贵州茅台-中期看多",
            "盈利能力改善与估值修复支撑中期看多",
        ),
        (
            li_candidate,
            "ana-demo-li-600519-20260727",
            "chain-demo-li-600519",
            LI_LINK,
            GTHAITONG_LINK,
            Stance.NEUTRAL,
            HorizonBucket.ONE_TO_FOUR_WEEKS,
            "2026-07-27-李四-贵州茅台-短期中性",
            "周线仍偏多，但短线需要成交量确认",
        ),
    ]
    for candidate, uid, chain, author_link, institution, stance, horizon, filename, headline in specs:
        source_item_link = source_links[candidate.source_item_id]
        record = AnalysisRecord(
            uid=uid,
            viewpoint_chain_id=chain,
            author_role=AuthorRole.ANALYST,
            primary_author=author_link,
            authors=[author_link],
            institution=institution,
            scope=Scope.STOCK,
            subject=STOCK_LINK,
            classifications=[FOOD_LINK, BAIJIU_LINK],
            source_item=source_item_link,
            source_message_ids=candidate.evidence_message_ids,
            published_at=datetime(2026, 7, 27, 9, 5 if author_link == ZHANG_LINK else 35, tzinfo=TZ),
            decision_at=datetime(2026, 7, 27, 9, 5 if author_link == ZHANG_LINK else 35, tzinfo=TZ),
            as_of=datetime(2026, 7, 24, 15, 0, tzinfo=TZ),
            ingested_at=DEMO_NOW,
            review_date=REVIEW_DATE,
            stance=stance,
            horizon_bucket=horizon,
            change_type=ChangeType.REITERATED if author_link == ZHANG_LINK else ChangeType.NEW,
            confidence=4 if stance == Stance.BULLISH else 3,
            headline=headline,
            analysis_domains=candidate.analysis_domains,
            technical_lenses=candidate.technical_lenses,
            latest_viewpoint=managed_link(f"30-Analysis/Analyst/{filename}"),
            is_current=True,
            benchmark=BENCHMARK_LINK,
            evaluation_policy="directional-v1",
            evaluation_horizons=["1d", "5d", "20d", "60d"],
            review_status=ReviewStatus.HUMAN_APPROVED,
            reviewed_at=DEMO_NOW,
            created_at=DEMO_NOW,
            updated_at=DEMO_NOW,
            body_markdown="",
        )
        records.append(record)
        evidence = "\n".join(f"- [[{MANAGED_ROOT_FOLDER}/20-Sources/Chat/2026-07-27-股票研究群-演示#^msg-{mid}|{mid}]]" for mid in candidate.evidence_message_ids)
        body = f"""# {headline}

## 整体结论

{headline}。

## 核心依据

- {candidate.headline}
- 该观点来自标准化聊天来源并已完成人工审核。

## 风险与失效条件

- {'；'.join(candidate.risks) if candidate.risks else '关键技术位置失守时重新评估。'}

## 原始证据

{evidence}
"""
        data = record.model_dump(mode="python", exclude_none=True)
        data.pop("body_markdown", None)
        repo.write_note("30-Analysis/Analyst", filename, data, body, overwrite=True)

    self_filename = "2026-07-27-我的贵州茅台-等待确认后做多"
    self_record = AnalysisRecord(
        uid="ana-demo-self-600519-20260727",
        viewpoint_chain_id="chain-demo-self-600519-daily",
        author_role=AuthorRole.SELF,
        primary_author=SELF_LINK,
        authors=[SELF_LINK],
        scope=Scope.STOCK,
        subject=STOCK_LINK,
        classifications=[FOOD_LINK, BAIJIU_LINK, DIVIDEND_LINK],
        decision_at=datetime(2026, 7, 27, 15, 20, tzinfo=TZ),
        as_of=datetime(2026, 7, 27, 15, 0, tzinfo=TZ),
        review_date=REVIEW_DATE,
        stance=Stance.BULLISH,
        horizon_bucket=HorizonBucket.ONE_TO_FOUR_WEEKS,
        change_type=ChangeType.NEW,
        confidence=4,
        headline="中期方向偏多，但只在多周期信号确认后执行",
        analysis_domains=["fundamental", "valuation", "technical", "risk"],
        technical_lenses=["trend_structure", "momentum", "relative_strength"],
        latest_viewpoint=managed_link(f"30-Analysis/Self/{self_filename}"),
        is_current=True,
        benchmark=BENCHMARK_LINK,
        evaluation_policy="directional-v1",
        evaluation_horizons=["1d", "5d", "20d", "60d"],
        review_status=ReviewStatus.HUMAN_APPROVED,
        reviewed_at=DEMO_NOW,
        created_at=DEMO_NOW,
        updated_at=DEMO_NOW,
        body_markdown="中期方向偏多，但只在多周期信号确认后执行。",
    )
    self_body = """# 中期方向偏多，但只在多周期信号确认后执行

## 整体结论

基本面与估值方向支持中期偏多，但交易层面不提前猜测；等待日线与周线保持多头、小时线回调后重新转强。

## 我与分析师观点的关系

- 对 [[0-交易复盘/30-Analysis/Analyst/2026-07-27-张三-贵州茅台-中期看多|2026-07-27-张三-贵州茅台-中期看多]]：方向一致，但我更强调触发条件。
- 对 [[0-交易复盘/30-Analysis/Analyst/2026-07-27-李四-贵州茅台-短期中性|2026-07-27-李四-贵州茅台-短期中性]]：接受短线仍需确认的判断。

## 失效条件

- 日线跌破主要结构且板块相对强度同步转弱。
- 多周期出现明确看空共振。

## 后续动作

- [ ] 查看逐分析师 AI 对照
- [ ] 补齐交易计划高级评估字段
"""
    data = self_record.model_dump(mode="python", exclude_none=True)
    data.pop("body_markdown", None)
    repo.write_note("30-Analysis/Self", self_filename, data, self_body, overwrite=True)
    return records, self_record, self_filename


def create_signals(repo: VaultRepository):
    specifications = [
        (Timeframe.ONE_HOUR, MARKET_DATA / "600519-one_hour.csv", 1.15, 8.0),
        (Timeframe.ONE_DAY, MARKET_DATA / "600519-one_day.csv", 2.25, 10.0),
        (Timeframe.ONE_WEEK, MARKET_DATA / "600519-one_week.csv", 3.35, 14.0),
    ]
    snapshots = []
    chart_dir = DATA_ROOT / "Assets/Signals"
    for timeframe, path, drift, wave in specifications:
        create_market_csv(path, timeframe, drift=drift, wave=wave)
        bars = CSVBarProvider(str(path)).load("600519.SS", timeframe.value)
        snapshot = calculate_signal_snapshot(
            SignalCalculationRequest(
                subject=STOCK_LINK,
                symbol="600519.SS",
                timeframe=timeframe,
                bars=bars,
                data_source=f"example:{path.relative_to(REPO)}",
                render_chart=True,
                chart_output_dir=str(chart_dir),
            )
        )
        chart_path = Path(snapshot.chart_path or "")
        snapshot = snapshot.model_copy(
            update={
                "uid": f"sig-demo-600519-{timeframe.value}-20260727",
                "calculated_at": DEMO_NOW,
                "chart_path": str(chart_path.relative_to(VAULT)) if chart_path else None,
            }
        )
        snapshots.append(snapshot)
        frontmatter = snapshot.model_dump(mode="python", exclude_none=True)
        frontmatter["review_date"] = REVIEW_DATE
        frontmatter["rsi_chart_path"] = frontmatter.get("chart_path")
        body = f"""# 贵州茅台 {timeframe.value} 技术信号

## 信号摘要

- 周期方向：`{snapshot.timeframe_bias}`
- 得分：`{snapshot.timeframe_score}`
- MACD：`{snapshot.macd_histogram_sign}` / DIF `{snapshot.macd_fast_zero_position}`
- 均线：`{snapshot.ma_alignment}`
- KDJ：`{snapshot.kdj_cross}`
- RSI14：`{snapshot.rsi14_value:.2f}` / `{snapshot.rsi14_zone}` / `{snapshot.rsi14_trend}`

## RSI 双栏图

![[{snapshot.chart_path}]]
"""
        repo.write_note(
            "40-Market/Signals",
            f"600519-2026-07-27-{timeframe.value}-signal",
            frontmatter,
            body,
            overwrite=True,
        )
    resonance = calculate_resonance(snapshots)
    return snapshots, resonance


def create_market_tracking_and_plan(repo: VaultRepository, orchestrator: AIOrchestrator, analyst_records, self_record, self_filename, snapshots, resonance):
    repo.write_note(
        "40-Market/Markets",
        "2026-07-27-A股市场快照",
        {
            "schema_version": 1,
            "type": "market.snapshot",
            "uid": "market-demo-a-share-20260727",
            "review_date": REVIEW_DATE,
            "as_of": "2026-07-27T15:00:00+08:00",
            "market": MARKET_LINK,
            "benchmark": BENCHMARK_LINK,
            "index_return": 0.0068,
            "turnover": 1285000000000,
            "advance_count": 3180,
            "decline_count": 1820,
            "trend_regime": "range_to_trend",
            "volatility_regime": "normal",
            "risk_regime": "neutral",
            "multi_timeframe_resonance": "non_resonant",
            "headline": "成交额温和回升，市场维持震荡偏多但尚未全面趋势化",
            "created_at": DEMO_NOW.isoformat(),
            "updated_at": DEMO_NOW.isoformat(),
        },
        "# A股市场快照\n\n成交额温和回升，市场维持震荡偏多，但仍需观察市场广度能否继续改善。\n",
        overwrite=True,
    )
    repo.write_note(
        "40-Market/Sectors",
        "2026-07-27-白酒板块快照",
        {
            "schema_version": 1,
            "type": "sector.snapshot",
            "uid": "sector-demo-baijiu-20260727",
            "review_date": REVIEW_DATE,
            "as_of": "2026-07-27T15:00:00+08:00",
            "sector": BAIJIU_LINK,
            "daily_return": 0.012,
            "rank": 8,
            "relative_strength": 0.73,
            "breadth_score": 0.68,
            "rotation_stage": "strengthening",
            "tracking_status": "focus",
            "priority": 5,
            "multi_timeframe_resonance": resonance.resonance,
            "headline": "白酒相对强度回升，核心个股技术结构改善",
            "created_at": DEMO_NOW.isoformat(),
            "updated_at": DEMO_NOW.isoformat(),
        },
        "# 白酒板块快照\n\n板块相对强度回升，但仍需确认成交量和市场环境的持续性。\n",
        overwrite=True,
    )

    self_link = managed_link(f"30-Analysis/Self/{self_filename}")
    analyst_links = [
        managed_link("30-Analysis/Analyst/2026-07-27-张三-贵州茅台-中期看多"),
        managed_link("30-Analysis/Analyst/2026-07-27-李四-贵州茅台-短期中性"),
    ]
    comparisons = []
    comparison_links = []
    for index, (analyst_record, analyst_link) in enumerate(zip(analyst_records, [ZHANG_LINK, LI_LINK], strict=True), start=1):
        result = orchestrator.compare(
            ComparisonRequest(
                self_analysis=self_record,
                analyst=analyst_link,
                analyst_analyses=[analyst_record],
                depth="brief",
                comparison_as_of=self_record.decision_at,
            )
        ).model_copy(
            update={
                "uid": f"cmp-demo-600519-{index:02d}",
                "generated_at": DEMO_NOW,
                "comparison_as_of": self_record.decision_at,
            }
        )
        comparisons.append(result)
        analyst_name = "张三" if analyst_link == ZHANG_LINK else "李四"
        filename = f"2026-07-27-我的观点-vs-{analyst_name}"
        comparison_links.append(managed_link(f"30-Analysis/Comparisons/{filename}"))
        data = result.model_dump(mode="python", exclude_none=True)
        data.update(
            {
                "review_date": REVIEW_DATE,
                "self_analysis": self_link,
                "analyst": analyst_link,
                "analyst_analyses": [analyst_links[index - 1]],
            }
        )
        optional_sections = []
        for title, values in [
            ("主要一致点", result.agreements),
            ("主要差异", result.differences),
            ("需要补充的信息", result.missing_information),
            ("对交易计划的影响", result.trading_implications),
        ]:
            if values:
                optional_sections.append(f"## {title}\n\n" + "\n".join(f"- {value}" for value in values))
        repo.write_note(
            "30-Analysis/Comparisons",
            filename,
            data,
            f"# 我的观点与{analyst_name}观点对照\n\n## 整体结论\n\n{result.overall_conclusion}\n\n" + "\n\n".join(optional_sections) + "\n",
            overwrite=True,
        )

    snapshot_links = [managed_link(f"40-Market/Signals/600519-2026-07-27-{str(snapshot.timeframe)}-signal") for snapshot in snapshots]
    tracking = {
        "schema_version": 1,
        "type": "stock.tracking",
        "uid": "tracking-demo-600519-20260727",
        "review_date": REVIEW_DATE,
        "as_of": "2026-07-27T15:00:00+08:00",
        "stock": STOCK_LINK,
        "classifications": [FOOD_LINK, BAIJIU_LINK, DIVIDEND_LINK],
        "tracking_status": "active",
        "tracking_source": "analyst_threshold",
        "priority": 5,
        "manual_order": 1,
        "unique_analyst_count": 2,
        "first_analyst_mention_at": "2026-07-27T09:05:00+08:00",
        "last_analyst_mention_at": "2026-07-27T09:35:00+08:00",
        "timeframe_1h_bias": resonance.one_hour_bias,
        "timeframe_1d_bias": resonance.one_day_bias,
        "timeframe_1w_bias": resonance.one_week_bias,
        "multi_timeframe_resonance": resonance.resonance,
        "resonance_strength": resonance.resonance_strength,
        "signal_snapshots": snapshot_links,
        "latest_self_analysis": self_link,
        "active_analyst_views": analyst_links,
        "latest_comparisons": comparison_links,
        "thesis_status": "active",
        "next_action": "等待触发条件确认；不提前入场",
        "next_review_date": "2026-07-28",
        "headline": "多周期偏多，交易层面等待确认",
        "created_at": DEMO_NOW.isoformat(),
        "updated_at": DEMO_NOW.isoformat(),
    }
    repo.write_note(
        "40-Market/Tracking",
        "2026-07-27-600519-贵州茅台-跟踪",
        tracking,
        "# 贵州茅台每日跟踪\n\n- 两名分析师历史提及，自动进入重点跟踪。\n- 当前动作：等待触发条件确认；不提前入场。\n",
        overwrite=True,
    )

    generated = orchestrator.generate_trade_plan(
        TradePlanGenerationRequest(
            stock=STOCK_LINK,
            review_date=REVIEW_DATE,
            primary_analysis=self_record.model_dump(mode="json"),
            market_analyses=[{"uid": "market-demo-a-share-20260727", "headline": "市场震荡偏多"}],
            sector_analyses=[{"uid": "sector-demo-baijiu-20260727", "headline": "白酒相对强度回升"}],
            comparisons=[item.model_dump(mode="json") for item in comparisons],
            signal_snapshots=[
                {**snapshot.model_dump(mode="json"), "multi_timeframe_resonance": resonance.resonance}
                for snapshot in snapshots
            ],
            user_defaults={"risk_budget_pct": 0.5, "position_cap_pct": 10},
        )
    )
    plan = generated.model_copy(
        update={
            "uid": "plan-demo-600519-20260727",
            "as_of": DEMO_NOW,
            "trade_case": managed_link("50-Trading/Cases/贵州茅台-交易案例-001"),
            "plan_status": "planned",
            "priority": 5,
            "primary_analysis": self_link,
            "market_analyses": [managed_link("40-Market/Markets/2026-07-27-A股市场快照")],
            "sector_analyses": [managed_link("40-Market/Sectors/2026-07-27-白酒板块快照")],
            "comparison_refs": comparison_links,
            "signal_snapshots": snapshot_links,
            "entry_mode": "price_range",
            "entry_low": 1480.0,
            "entry_high": 1510.0,
            "stop_conditions": [StopCondition(mode="fixed_price", stop_price=1435.0, description="跌破结构低点退出")],
            "target_1": 1600.0,
            "target_2": 1680.0,
            "valid_from": DEMO_NOW,
            "valid_until": datetime(2026, 8, 3, 15, 0, tzinfo=TZ),
            "risk_control_mode": "risk_pct_and_position_cap",
            "risk_budget_pct": 0.5,
            "position_cap_pct": 10.0,
            "planned_r_multiple": 2.0,
            "execution_model": "分两次入场",
            "risk_model": "固定风险 + 结构止损",
            "exit_model": "第一目标减仓 + 趋势移动止盈",
            "expected_holding_period": "5-20 个交易日",
            "benchmark": BENCHMARK_LINK,
            "evaluation_policy": "directional-v1",
            "deferred_fields": ["expected_volatility", "expected_mfe", "expected_mae"],
            "waived_fields": [],
            "not_applicable_fields": [],
            "completion_status": "minimum_complete",
            "review_status": ReviewStatus.HUMAN_CORRECTED,
            "reviewed_at": DEMO_NOW,
            "generated_at": DEMO_NOW,
        }
    )
    plan_data = plan.model_dump(mode="python", exclude_none=True)
    plan_data["stop_price"] = 1435.0
    plan_data["trigger_types"] = ["multi_timeframe_resonance"]
    condition_json = json.dumps(
        {"logic": "all", "groups": [group.model_dump(mode="json") for group in plan.trigger_groups]},
        ensure_ascii=False,
        indent=2,
    )
    repo.write_note(
        "50-Trading/Plans",
        "2026-07-27-贵州茅台-等待确认后做多",
        plan_data,
        f"""# 贵州茅台交易计划

## 核心假设

{plan.primary_hypothesis}

## 执行摘要

- 入场区间：1480—1510
- 止损：1435
- 第一目标：1600
- 第二目标：1680
- 单计划风险预算：账户权益的 0.5%
- 仓位上限：10%

## 触发条件

等待多周期看多共振保持，且价格进入计划区间后再执行。

```json
{condition_json}
```

## 待补全字段

- expected_volatility
- expected_mfe
- expected_mae
""",
        overwrite=True,
    )
    repo.write_note(
        "50-Trading/Cases",
        "贵州茅台-交易案例-001",
        {
            "schema_version": 1,
            "type": "trade.case",
            "uid": "trade-case-demo-600519-001",
            "stock": STOCK_LINK,
            "direction": "long",
            "status": "planned",
            "origin_analysis": self_link,
            "current_plan": managed_link("50-Trading/Plans/2026-07-27-贵州茅台-等待确认后做多"),
            "created_at": DEMO_NOW.isoformat(),
            "updated_at": DEMO_NOW.isoformat(),
        },
        "# 贵州茅台交易案例 001\n\n当前处于计划阶段，尚未自动下单。\n",
        overwrite=True,
    )
    return comparisons, tracking, plan


def create_evaluation(repo: VaultRepository, analyst_record: AnalysisRecord) -> None:
    bars = CSVBarProvider(str(MARKET_DATA / "600519-one_day.csv")).load("600519.SS", Timeframe.ONE_DAY.value)
    chosen = bars[-20:]
    result = evaluate_viewpoint(
        ViewpointEvaluationRequest(
            target_uid=analyst_record.uid,
            target_content_hash=sha256_json(analyst_record.model_dump(mode="json")),
            stance=analyst_record.stance,
            reference_at=chosen[0].timestamp,
            reference_price=chosen[0].close,
            evaluation_horizon="20d",
            bars=chosen,
            benchmark_bars=[],
        )
    ).model_copy(update={"uid": "eval-demo-zhang-600519-20d"})
    data = result.model_dump(mode="python", exclude_none=True)
    data.update(
        {
            "target": managed_link("30-Analysis/Analyst/2026-07-27-张三-贵州茅台-中期看多"),
            "review_date": REVIEW_DATE,
            "review_status": "ai_reviewed",
            "reviewed_at": DEMO_NOW.isoformat(),
        }
    )
    repo.write_note(
        "50-Trading/Evaluations",
        "张三-贵州茅台-20日观点评估-示例",
        data,
        f"# 观点后验评估示例\n\n- 20 日方向命中：{result.direction_hit}\n- 收益：{result.raw_return:.2%}\n- MFE：{result.mfe:.2%}\n- MAE：{result.mae:.2%}\n",
        overwrite=True,
    )


def create_daily(repo: VaultRepository, orchestrator: AIOrchestrator, analyst_records, self_record, comparisons, tracking, plan) -> None:
    daily_path = repo.create_daily_review(REVIEW_DATE, overwrite=True, opened_at=DEMO_NOW)
    synthesis = orchestrator.synthesize_daily(
        DailySynthesisRequest(
            review_date=REVIEW_DATE,
            analyst_viewpoints=analyst_records,
            self_viewpoints=[self_record],
            market_snapshots=[{"uid": "market-demo-a-share-20260727", "headline": "成交额温和回升，市场震荡偏多"}],
            sector_snapshots=[{"uid": "sector-demo-baijiu-20260727", "headline": "白酒相对强度回升"}],
            stock_tracking=[tracking],
            trade_plans=[plan.model_dump(mode="json")],
            comparisons=comparisons,
        )
    ).model_copy(update={"generated_at": DEMO_NOW})
    repo.replace_ai_summary(
        daily_path,
        synthesis.markdown,
        status="draft",
        metadata={
            "ai_synthesis_generated_at": DEMO_NOW.isoformat(),
            "ai_synthesis_input_hash": synthesis.input_hash,
            "ai_synthesis_version": synthesis.prompt_version,
        },
    )


def install_demo_plugin() -> None:
    obsidian = VAULT / ".obsidian"
    plugin_dir = obsidian / "plugins/ob-stock-review"
    plugin_dir.mkdir(parents=True, exist_ok=True)
    for name in ["main.js", "manifest.json", "styles.css", "versions.json"]:
        shutil.copy2(REPO / "apps/obsidian-plugin/release/ob-stock-review" / name, plugin_dir / name)
    write_text(obsidian / "community-plugins.json", json.dumps(["ob-stock-review"], ensure_ascii=False, indent=2))
    write_text(obsidian / "app.json", json.dumps({"showUnsupportedFiles": True, "alwaysUpdateLinks": True}, indent=2))
    write_text(obsidian / "core-plugins.json", json.dumps({"file-explorer": True, "search": True, "backlink": True, "bases": True}, indent=2))


def main() -> None:
    if VAULT.exists():
        shutil.rmtree(VAULT)
    create_chat_fixture()
    for timeframe, drift, wave in [
        (Timeframe.ONE_HOUR, 1.15, 8.0),
        (Timeframe.ONE_DAY, 2.25, 10.0),
        (Timeframe.ONE_WEEK, 3.35, 14.0),
    ]:
        create_market_csv(MARKET_DATA / f"600519-{timeframe.value}.csv", timeframe, drift=drift, wave=wave)

    repo = VaultRepository(VAULT)
    repo.initialize(REPO / "contracts")
    settings = Settings(
        ai_provider="mock",
        repository_root=REPO,
        skills_root=REPO / "skills",
        audit_dir=REPO / "data/audit-demo",
        artifacts_dir=REPO / "data/artifacts-demo",
    )
    orchestrator = AIOrchestrator(settings)
    create_entity_pages(repo)
    _, _, candidates, source_links = create_chat_and_candidates(repo, orchestrator)
    analyst_records, self_record, self_filename = create_analysis_records(repo, candidates, source_links)
    snapshots, resonance = create_signals(repo)
    comparisons, tracking, plan = create_market_tracking_and_plan(
        repo, orchestrator, analyst_records, self_record, self_filename, snapshots, resonance
    )
    create_evaluation(repo, analyst_records[0])
    create_daily(repo, orchestrator, analyst_records, self_record, comparisons, tracking, plan)
    install_demo_plugin()
    write_text(
        DATA_ROOT / "README.md",
        f"""# 0-交易复盘｜演示数据

从 `{MANAGED_ROOT_FOLDER}/01-Daily/2026-07-27.md` 开始查看。

本目录包含：

- 飞书图文聊天标准包与消息级来源；
- AI 观点候选和审核队列；
- 两名分析师正式观点；
- 一条我的观点与逐分析师对照；
- 小时、日、周信号和 RSI 双栏图；
- 自动重点跟踪记录；
- 方案 D 交易计划；
- 观点评估示例。

插件只管理本目录。Vault 根目录的 `.obsidian/` 仅用于安装插件，`99-其他资料/` 用于证明其他项目不会被扫描或修改。

所有内容均为演示数据，不构成投资建议。
""",
    )
    write_text(
        VAULT / "99-其他资料/README.md",
        """---
type: analysis.record
review_date: 2026-07-27
---

# 其他项目的同类型文件

该文件故意放在 `0-交易复盘/` 之外，用于验证插件和外部服务不会扫描、查询或修改它。
""",
    )
    records: dict[str, int] = {}
    for _, frontmatter, _ in repo.scan():
        kind = str(frontmatter.get("type") or "untyped")
        records[kind] = records.get(kind, 0) + 1
    write_text(DATA_ROOT / "00-System/demo-record-counts.json", json.dumps(records, ensure_ascii=False, indent=2, sort_keys=True))
    print(f"Built demo Vault at {VAULT}")
    print(json.dumps(records, ensure_ascii=False, indent=2, sort_keys=True))


if __name__ == "__main__":
    main()
