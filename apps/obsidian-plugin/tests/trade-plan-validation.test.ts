import { describe, expect, it } from "vitest";
import { validateTradePlan } from "../src/lib/trade-plan-validation";
import type { TradePlanFormData } from "../src/types";

function validPlan(): TradePlanFormData {
  return {
    stock: "[[600519 贵州茅台]]",
    review_date: "2026-07-27",
    plan_status: "draft",
    priority: 3,
    direction: "long",
    holding_style: "swing",
    strategy_family: "trend_following",
    setup: "突破后回踩",
    primary_analysis: "[[我的分析]]",
    trigger_groups: [{ id: "A", logic: "all", conditions: [{ id: "c1", group_id: "A", logic_with_previous: "and", timeframe: "one_day", category: "technical", metric: "multi_timeframe_resonance", operator: "equals", value: "bullish", required: true }] }],
    entry_mode: "market_after_trigger",
    stop_mode: "thesis_invalidation",
    stop_description: "观点失效退出",
    cancellation_conditions: ["expired_without_trigger"],
    valid_from: "2026-07-27T15:00:00+08:00",
    validity_mode: "trading_days",
    validity_trading_days: 5,
    risk_control_mode: "position_cap_pct",
    position_cap_pct: 10,
    primary_hypothesis: "趋势延续",
    invalidation_condition: "跌破关键结构",
    expected_catalysts: [],
    deferred_fields: [],
    waived_fields: [],
    not_applicable_fields: []
  };
}

describe("validateTradePlan", () => {
  it("accepts a minimum executable plan", () => {
    expect(validateTradePlan(validPlan()).valid).toBe(true);
  });

  it("requires at least one trigger", () => {
    const data = validPlan();
    data.trigger_groups = [{ id: "A", logic: "all", conditions: [] }];
    const result = validateTradePlan(data);
    expect(result.valid).toBe(false);
    expect(result.missing).toContain("触发条件");
  });

  it("warns when the entry range is inverted", () => {
    const data = validPlan();
    data.entry_mode = "price_range";
    data.entry_low = 101;
    data.entry_high = 99;
    expect(validateTradePlan(data).warnings).toContain("入场下限大于上限");
  });
});
