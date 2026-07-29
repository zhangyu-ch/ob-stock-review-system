# 设计包清单

更新日期：2026-07-28（V1.1 Vault 隔离规则）

## 校验结果

- YAML：通过
- JSON Schema 元结构：通过
- HTML 本地链接与图片：通过
- 11 类正式对象示例：通过
- 3 条标准化聊天消息：通过
- `0-交易复盘/` 固定业务根目录与 Base 过滤：通过

## 文件树

```text
./DECISIONS.yaml
./PACKAGE_MANIFEST.md
./README.md
./assets/rsi_dual_panel_mockup.png
./assets/system_overview_previous.png
./bases/Analyst.base
./bases/Classification.base
./bases/DailyReview.base
./bases/ReviewQueue.base
./bases/Sector.base
./bases/Source.base
./bases/Stock.base
./config/api-reservations.yaml
./config/condition-catalog-v1.yaml
./config/enums.yaml
./config/review-workflow-v1.yaml
./config/signal-rules-v1.yaml
./config/summary-regeneration-v1.yaml
./config/tracking-policy-v1.yaml
./config/trade-plan-field-rules-v1.yaml
./docs/01_architecture.md
./docs/02_implementation_order.md
./docs/03_manual_outline.md
./docs/04_api_and_storage.md
./docs/05_form_and_schema_source_of_truth.md
./examples/chat/asset_chart_0001.json
./examples/chat/manifest.json
./examples/chat/messages.ndjson
./examples/records/analysis-comparison.json
./examples/records/analysis-record.json
./examples/records/classification-entity.json
./examples/records/evaluation-record.json
./examples/records/market-snapshot.json
./examples/records/review-daily.json
./examples/records/sector-snapshot.json
./examples/records/signal-snapshot.json
./examples/records/source-item.json
./examples/records/stock-tracking.json
./examples/records/trade-plan-snapshot.json
./field-dictionaries/analysis-comparison.yaml
./field-dictionaries/analysis-record.yaml
./field-dictionaries/chat-message.yaml
./field-dictionaries/classification-candidate.yaml
./field-dictionaries/classification-entity.yaml
./field-dictionaries/evaluation-record.yaml
./field-dictionaries/market-snapshot.yaml
./field-dictionaries/review-daily.yaml
./field-dictionaries/sector-snapshot.yaml
./field-dictionaries/signal-snapshot.yaml
./field-dictionaries/source-item.yaml
./field-dictionaries/stock-tracking.yaml
./field-dictionaries/trade-case.yaml
./field-dictionaries/trade-plan-snapshot.yaml
./formal_design_v1.html
./forms/analysis-record.form.yaml
./forms/chat-source-review.form.yaml
./forms/classification-candidate-review.form.yaml
./forms/comparison-generate.form.yaml
./forms/daily-review-close.form.yaml
./forms/history-backfill.form.yaml
./forms/trade-plan.form.yaml
./openapi/stock-review-api.yaml
./schemas/analysis-comparison.schema.json
./schemas/analysis-record.schema.json
./schemas/chat-message.schema.json
./schemas/classification-entity.schema.json
./schemas/common-defs.schema.json
./schemas/evaluation-record.schema.json
./schemas/market-snapshot.schema.json
./schemas/review-daily.schema.json
./schemas/sector-snapshot.schema.json
./schemas/signal-snapshot.schema.json
./schemas/source-item.schema.json
./schemas/stock-tracking.schema.json
./schemas/trade-plan-snapshot.schema.json
./scripts/validate_examples.py
./scripts/validate_package.py
./templates/T-个股跟踪.md
./templates/T-交易计划.md
./templates/T-分析观点.md
./templates/T-分类实体.md
./templates/T-每日复盘.md
./templates/T-观点对照.md
./templates/T-评估记录.md
```
