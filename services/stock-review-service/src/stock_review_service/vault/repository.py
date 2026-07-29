from __future__ import annotations

import json
import shutil
from datetime import date, datetime
from pathlib import Path
from typing import Any, Iterable

from pydantic import BaseModel

from stock_review_service.utils import slugify
from stock_review_service.vault.markdown import dump_markdown, read_markdown


MANAGED_ROOT_FOLDER = "0-交易复盘"


DEFAULT_FOLDERS = [
    "00-System/Bases",
    "00-System/Templates",
    "01-Daily",
    "10-Entities/Stocks",
    "10-Entities/Analysts",
    "10-Entities/Institutions",
    "10-Entities/Markets",
    "10-Entities/Classifications",
    "20-Sources/Chat",
    "20-Sources/Items",
    "30-Analysis/Candidates",
    "30-Analysis/Analyst",
    "30-Analysis/Self",
    "30-Analysis/Comparisons",
    "40-Market/Markets",
    "40-Market/Sectors",
    "40-Market/Tracking",
    "40-Market/Signals",
    "50-Trading/Cases",
    "50-Trading/Plans",
    "50-Trading/Evaluations",
    "60-ReviewQueue",
    "60-ReviewQueue/Classifications",
    "60-ReviewQueue/Summaries",
    "Assets/Signals",
]


class VaultRepository:
    """Read and write only inside the dedicated OB Stock Review folder.

    ``vault_root`` is normally the Obsidian Vault root. All managed files are
    resolved below ``0-交易复盘``. Passing the managed folder itself is also
    supported for scripts, but the repository never scans or writes sibling
    folders.
    """

    def __init__(self, vault_root: Path) -> None:
        root_folder = MANAGED_ROOT_FOLDER
        candidate = vault_root.expanduser().resolve()
        if candidate.name == root_folder:
            self.vault_root = candidate.parent
            self.root = candidate
        else:
            self.vault_root = candidate
            self.root = (candidate / root_folder).resolve()
        if self.root.parent != self.vault_root and self.vault_root not in self.root.parents:
            raise ValueError("managed root must be inside the Obsidian Vault")
        self.root_folder = root_folder

    def managed_path(self, relative: str | Path = "") -> Path:
        raw = str(relative).replace("\\", "/").strip().strip("/")
        parts = [part for part in raw.split("/") if part and part != "."]
        if any(part == ".." for part in parts):
            raise ValueError("managed paths cannot escape 0-交易复盘")
        if parts and parts[0] == self.root_folder:
            parts = parts[1:]
        path = self.root.joinpath(*parts).resolve()
        if path != self.root and self.root not in path.parents:
            raise ValueError("managed path escaped 0-交易复盘")
        return path

    def relative_to_vault(self, path: Path) -> Path:
        return path.resolve().relative_to(self.vault_root)

    def initialize(self, contracts_root: Path | None = None) -> None:
        self.root.mkdir(parents=True, exist_ok=True)
        for folder in DEFAULT_FOLDERS:
            self.managed_path(folder).mkdir(parents=True, exist_ok=True)
        if contracts_root:
            for source_name, target_name in [("bases", "00-System/Bases"), ("templates", "00-System/Templates")]:
                source = contracts_root / source_name
                target = self.managed_path(target_name)
                if source.exists():
                    for item in source.iterdir():
                        destination = target / item.name
                        if item.is_file() and not destination.exists():
                            shutil.copy2(item, destination)
        config = self.managed_path("00-System/ob-stock-review.json")
        if not config.exists():
            config.write_text(
                json.dumps(
                    {
                        "schema_version": 1,
                        "managed_root": self.root_folder,
                        "initialized_at": datetime.now().isoformat(),
                    },
                    ensure_ascii=False,
                    indent=2,
                ),
                encoding="utf-8",
            )
        readme = self.managed_path("README.md")
        if not readme.exists():
            readme.write_text(
                "# 0-交易复盘\n\n"
                "OB 股票复盘系统的全部业务数据都保存在本目录中。外部服务只扫描和写入本目录，"
                "不会读取、创建、修改或删除 Vault 中的其他业务文件夹。\n\n"
                "Obsidian 插件运行文件仍按 Obsidian 规范安装在 Vault 根目录的 `.obsidian/plugins/` 中；"
                "该目录不属于业务数据。\n",
                encoding="utf-8",
            )

    def write_note(
        self,
        folder: str,
        filename: str,
        frontmatter: dict[str, Any] | BaseModel,
        body: str,
        *,
        overwrite: bool = False,
    ) -> Path:
        directory = self.managed_path(folder)
        directory.mkdir(parents=True, exist_ok=True)
        path = directory / f"{slugify(filename)}.md"
        if path.exists() and not overwrite:
            index = 2
            while (directory / f"{slugify(filename)}-{index}.md").exists():
                index += 1
            path = directory / f"{slugify(filename)}-{index}.md"
        data = frontmatter.model_dump(mode="python", exclude_none=True) if isinstance(frontmatter, BaseModel) else frontmatter
        path.write_text(dump_markdown(data, body), encoding="utf-8")
        return path

    def update_note(self, path: Path, updates: dict[str, Any], *, append_body: str | None = None) -> None:
        path = path.resolve()
        if path != self.root and self.root not in path.parents:
            raise ValueError("refusing to update a file outside 0-交易复盘")
        frontmatter, body = read_markdown(path)
        frontmatter.update(updates)
        if append_body:
            body = body.rstrip() + "\n\n" + append_body.rstrip() + "\n"
        path.write_text(dump_markdown(frontmatter, body), encoding="utf-8")

    def scan(self, *, record_type: str | None = None) -> list[tuple[Path, dict[str, Any], str]]:
        records: list[tuple[Path, dict[str, Any], str]] = []
        for path in self.root.rglob("*.md"):
            if ".obsidian" in path.parts:
                continue
            resolved = path.resolve()
            if resolved != self.root and self.root not in resolved.parents:
                continue
            relative = path.relative_to(self.root)
            if len(relative.parts) >= 2 and relative.parts[:2] == ("00-System", "Templates"):
                continue
            frontmatter, body = read_markdown(path)
            if record_type is None or frontmatter.get("type") == record_type:
                records.append((path, frontmatter, body))
        return records

    def find_by_uid(self, uid: str) -> tuple[Path, dict[str, Any], str] | None:
        return next((record for record in self.scan() if record[1].get("uid") == uid), None)

    def create_daily_review(
        self,
        review_date: date,
        *,
        overwrite: bool = False,
        opened_at: datetime | None = None,
    ) -> Path:
        opened_at = opened_at or datetime.now()
        frontmatter = {
            "schema_version": 1,
            "type": "review.daily",
            "date": review_date.isoformat(),
            "market": "[[0-交易复盘/10-Entities/Markets/A股|A股]]",
            "review_status": "open",
            "opened_at": opened_at.isoformat(),
            "last_refreshed_at": None,
            "closed_at": None,
            "ai_synthesis_status": "not_generated",
            "ai_synthesis_input_hash": None,
            "ai_synthesis_version": None,
            "ai_synthesis_generated_at": None,
            "ai_synthesis_approved_at": None,
            "pending_revision_draft": False,
        }
        body = f"""# {review_date.isoformat()} 每日复盘

## 〇、今日总览

<!-- OB-AI-SUMMARY:START -->
待生成。
<!-- OB-AI-SUMMARY:END -->

## 一、当日各个分析师的观点

![[0-交易复盘/00-System/Bases/DailyReview.base#01-当日分析师观点]]

### 重要观点变化

![[0-交易复盘/00-System/Bases/DailyReview.base#01-重要观点变化]]

## 二、大盘情况

![[0-交易复盘/00-System/Bases/DailyReview.base#02-大盘快照]]

![[0-交易复盘/00-System/Bases/DailyReview.base#02-大盘观点]]

## 三、板块情况

![[0-交易复盘/00-System/Bases/DailyReview.base#03-重点板块]]

## 四、个股跟踪

![[0-交易复盘/00-System/Bases/DailyReview.base#04-个股跟踪]]

### 日线 RSI 双栏图

> 默认在个股跟踪记录中打开日线图；个股页可查看小时、日、周三个周期。

## 五、我的交易计划

![[0-交易复盘/00-System/Bases/DailyReview.base#05-我的交易计划]]

## 六、待验证与待处理

![[0-交易复盘/00-System/Bases/DailyReview.base#06-待验证与待处理]]

## 七、我的复盘结论

### 今天判断正确的部分

- 待补充

### 判断存疑或需要修正的部分

- 待补充

### 计划与执行偏差

- 待补充

### 明日重点

- 待补充
"""
        return self.write_note("01-Daily", review_date.isoformat(), frontmatter, body, overwrite=overwrite)

    def replace_ai_summary(
        self,
        path: Path,
        markdown: str,
        *,
        status: str = "draft",
        metadata: dict[str, Any] | None = None,
    ) -> None:
        path = path.resolve()
        if path != self.root and self.root not in path.parents:
            raise ValueError("refusing to modify a file outside 0-交易复盘")
        frontmatter, body = read_markdown(path)
        start = "<!-- OB-AI-SUMMARY:START -->"
        end = "<!-- OB-AI-SUMMARY:END -->"
        replacement = f"{start}\n{markdown.rstrip()}\n{end}"
        if start in body and end in body:
            prefix, remainder = body.split(start, 1)
            _, suffix = remainder.split(end, 1)
            body = prefix + replacement + suffix
        else:
            body = replacement + "\n\n" + body
        frontmatter["ai_synthesis_status"] = status
        frontmatter.update(metadata or {})
        path.write_text(dump_markdown(frontmatter, body), encoding="utf-8")
