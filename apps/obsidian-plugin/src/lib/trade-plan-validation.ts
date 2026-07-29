import type { TradePlanFormData } from "../types";

export interface ValidationResult {
  valid: boolean;
  missing: string[];
  warnings: string[];
}

export function validateTradePlan(data: TradePlanFormData, requireHumanReview = false): ValidationResult {
  const missing: string[] = [];
  const warnings: string[] = [];
  if (!data.stock) missing.push("股票");
  if (!data.direction) missing.push("交易方向");
  if (!data.primary_analysis) missing.push("主来源分析");
  if (!data.trigger_groups.some((group) => group.conditions.length > 0)) missing.push("触发条件");
  if (data.entry_mode === "price_range" && (data.entry_low == null || data.entry_high == null)) missing.push("入场区间");
  if (data.entry_mode === "single_price" && data.entry_price == null) missing.push("入场价格");
  if (data.entry_mode === "relative_to_level" && data.reference_level == null) missing.push("参考位置");
  if (!data.stop_mode) missing.push("风险退出条件");
  if (!data.cancellation_conditions.length) missing.push("取消条件");
  if (!data.valid_from) missing.push("有效起始时间");
  if (data.validity_mode === "trading_days" && !data.validity_trading_days) missing.push("有效交易日数");
  if (data.validity_mode === "fixed_date" && !data.valid_until) missing.push("有效截止日期");
  if (data.risk_budget_pct == null && data.risk_budget_amount == null && data.position_cap_pct == null) missing.push("风险额度或仓位上限");
  if (data.entry_low != null && data.entry_high != null && data.entry_low > data.entry_high) warnings.push("入场下限大于上限");
  if (requireHumanReview) missing.push("人工审核状态由保存后的审核流程确认");
  return { valid: missing.length === 0, missing, warnings };
}
