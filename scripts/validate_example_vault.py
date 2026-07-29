#!/usr/bin/env python3
"""Validate the generated example Vault and the 0-交易复盘 isolation contract."""
from __future__ import annotations

import json
import re
import sys
from pathlib import Path

REPO = Path(__file__).resolve().parents[1]
SERVICE_SRC = REPO / "services" / "stock-review-service" / "src"
sys.path.insert(0, str(SERVICE_SRC))

from stock_review_service.vault import MANAGED_ROOT_FOLDER, VaultRepository  # noqa: E402

WIKI_LINK = re.compile(r"!?\[\[([^\]|#]+)")


def main() -> int:
    vault = (REPO / "example-vault").resolve()
    managed = vault / MANAGED_ROOT_FOLDER
    if not managed.is_dir():
        raise SystemExit(f"missing managed folder: {managed}")

    top_level = {path.name for path in vault.iterdir()}
    expected = {".obsidian", MANAGED_ROOT_FOLDER, "99-其他资料"}
    unexpected = top_level - expected
    if unexpected:
        raise SystemExit(f"unexpected generated top-level paths: {sorted(unexpected)}")

    plugin_manifest = vault / ".obsidian/plugins/ob-stock-review/manifest.json"
    root_package = REPO / "package.json"
    if not plugin_manifest.is_file():
        raise SystemExit("example Vault is missing the packaged plugin")
    plugin_version = json.loads(plugin_manifest.read_text(encoding="utf-8"))["version"]
    repo_version = json.loads(root_package.read_text(encoding="utf-8"))["version"]
    if plugin_version != repo_version:
        raise SystemExit(f"plugin version {plugin_version} != repository version {repo_version}")

    repository = VaultRepository(vault)
    records = repository.scan()
    if not records:
        raise SystemExit("managed repository scan returned no records")
    outside_records = [path for path, _, _ in records if not path.is_relative_to(managed)]
    if outside_records:
        raise SystemExit(f"repository escaped managed root: {outside_records}")
    if repository.find_by_uid("outside") is not None:
        raise SystemExit("decoy record outside 0-交易复盘 leaked into managed queries")

    base_files = list((managed / "00-System/Bases").glob("*.base"))
    if not base_files:
        raise SystemExit("no Base files generated")
    for path in base_files:
        content = path.read_text(encoding="utf-8")
        if 'file.inFolder("0-交易复盘")' not in content:
            raise SystemExit(f"Base lacks managed-root filter: {path}")

    bare_links: list[tuple[str, str]] = []
    for path in managed.rglob("*.md"):
        for target in WIKI_LINK.findall(path.read_text(encoding="utf-8")):
            if target.startswith(("http://", "https://")):
                continue
            if target and not target.startswith(f"{MANAGED_ROOT_FOLDER}/"):
                bare_links.append((path.relative_to(vault).as_posix(), target))
    if bare_links:
        raise SystemExit(f"managed notes contain non-scoped Wiki links: {bare_links[:10]}")

    outside_markdown = [
        path.relative_to(vault).as_posix()
        for path in vault.rglob("*.md")
        if not path.is_relative_to(managed) and ".obsidian" not in path.parts
    ]
    if outside_markdown != ["99-其他资料/README.md"]:
        raise SystemExit(f"unexpected Markdown outside managed root: {outside_markdown}")

    print(
        json.dumps(
            {
                "status": "ok",
                "version": repo_version,
                "managed_root": MANAGED_ROOT_FOLDER,
                "managed_records": len(records),
                "base_files": len(base_files),
                "outside_decoy_ignored": True,
                "full_path_links": True,
            },
            ensure_ascii=False,
            indent=2,
        )
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
