---
is_template: true
type: trade.plan.snapshot
uid: "{{uid}}"
schema_version: "1.0.0"
trade_case: "{{trade_case}}"
stock: "{{stock}}"
review_date: "{{review_date}}"
as_of: "{{as_of}}"
plan_status: draft
completion_status: incomplete
priority:
direction: "{{direction}}"
primary_analysis: "{{primary_analysis}}"
supporting_analyses: []
market_analyses: []
sector_analyses: []
comparison_refs: []
signal_snapshots: []
primary_hypothesis: ""
supporting_evidence: []
invalidation_condition: ""
expected_catalysts: []
holding_style:
strategy_family:
setup:
trigger_method:
execution_model:
risk_model:
exit_model:
method_version:
signal_rule_set_version: technical-signals-v1
entry_mode:
entry_low:
entry_high:
entry_price:
reference_level:
entry_offset_pct_low:
entry_offset_pct_high:
stop_price:
stop_pct:
stop_atr_multiple:
time_stop_trading_days:
target_1:
target_2:
valid_from: "{{now}}"
validity_mode:
validity_trading_days:
valid_until:
validity_event:
risk_control_mode:
risk_budget_pct:
risk_budget_amount:
position_cap_pct:
position_size:
planned_r_multiple:
expected_holding_period:
expected_volatility:
expected_mfe:
expected_mae:
benchmark:
evaluation_policy:
evaluation_horizons:
  - 1d
  - 5d
  - 20d
  - 60d
evaluation_status: not_scheduled
next_evaluation_at:
deferred_fields: []
waived_fields: []
not_applicable_fields: []
next_completion_at:
ai_generated: false
review_status: unreviewed
reviewed_at:
---

# {{stock}}｜{{review_date}} 交易计划

## 核心交易假设


## 触发条件

```trade-conditions
{
  "logic": "all",
  "groups": []
}
```

## 入场计划

- 入场方式：
- 入场区域：

## 止损或风险退出

```trade-stop-conditions
{
  "logic": "all",
  "groups": []
}
```

## 取消条件

```trade-cancellation-conditions
{
  "logic": "any",
  "groups": []
}
```

## 目标与退出

- 第一目标：
- 第二目标：
- 退出模型：

## 风险与仓位

- 风险额度：
- 仓位上限：
- 计划 R：

## 来源与证据

- 主来源分析：
- 大盘分析：
- 板块分析：
- 逐分析师对照：
- 信号快照：

## 待补全字段

- 稍后补充：
- 主动不填：
- 不适用：
