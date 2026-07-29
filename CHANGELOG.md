# Changelog

All notable changes to this project are documented here.

## Unreleased

### Fixed

- Replace the incompatible callable `moment` usage with a typed local date/time formatter.
- Render suggestion metadata with the supported `createEl("small", ...)` API.
- Add date/time format regression checks to the plugin validation suite.

## 0.1.1 - 2026-07-28

### Changed

- Fixed the Obsidian business-data root at `0-交易复盘/` so the system can coexist safely with unrelated folders in the same Vault.
- Scoped plugin creation, lookup, dashboards, candidate suggestions, updates, signal charts, and external-service scans to the managed root.
- Switched generated internal links to full managed paths and added `file.inFolder("0-交易复盘")` guards to every shipped Base blueprint.
- Moved all example Vault business data under `0-交易复盘/` while keeping only the required plugin runtime under `.obsidian/plugins/`.

### Tests

- Added path traversal, outside-folder read/write rejection, duplicate-name isolation, and managed-root input coverage.

## 0.1.0 - 2026-07-27

### Added

- First runnable Obsidian plugin with daily dashboard, candidate review, fixed-option analysis forms, viewpoint revision chains, per-analyst comparisons, structured trade-plan wizard, historical backfill, tracking controls, and multi-timeframe signal import.
- FastAPI and CLI service for Feishu chat normalization, source segmentation, AI candidate generation and review, image evidence processing, comparisons, trade-plan generation, daily synthesis, technical signals, tracking, and evaluation contracts.
- Versioned AI skill packages with prompts, schemas, examples, feedback logs, and promotion workflow.
- 1-hour, daily, and completed-week technical indicators: MACD, MA10/20/60, KDJ, Wilder RSI14, resonance scoring, and dual-panel RSI charts.
- Example Feishu conversation, market data, generated demonstration Vault, JSON Schemas, form definitions, Bases blueprints, OpenAPI contract, documentation, tests, and CI.

### Security

- Localhost-only service defaults, optional bearer token, read-only Lark command validation, ignored secrets/raw research/audit directories, and explicit human approval before plans become executable.
