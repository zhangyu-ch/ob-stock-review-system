import type { TFile } from "obsidian";

export interface OBStockReviewSettings {
  serviceUrl: string;
  apiToken: string;
  defaultMarket: string;
  defaultRiskControlMode: string;
  defaultRiskBudgetPct: number | null;
  defaultPositionCapPct: number | null;
  marketCsvTemplate: string;
  autoRefreshDashboard: boolean;
  folders: VaultFolders;
}

export interface VaultFolders {
  daily: string;
  analysisCandidates: string;
  analystAnalysis: string;
  selfAnalysis: string;
  comparisons: string;
  stocks: string;
  analysts: string;
  institutions: string;
  markets: string;
  classifications: string;
  sourceItems: string;
  marketSnapshots: string;
  sectorSnapshots: string;
  tracking: string;
  signals: string;
  tradeCases: string;
  tradePlans: string;
  evaluations: string;
  signalAssets: string;
}

export interface VaultRecord {
  file: TFile;
  frontmatter: Record<string, any>;
}

export interface SelectOption {
  value: string;
  label: string;
}

export interface StructuredCondition {
  id: string;
  group_id: string;
  logic_with_previous: "and" | "or";
  timeframe: "one_hour" | "one_day" | "one_week" | "multi";
  category: string;
  metric: string;
  operator: string;
  value: unknown;
  required: boolean;
  label?: string;
}

export interface ConditionGroup {
  id: string;
  logic: "all" | "any";
  conditions: StructuredCondition[];
}

export interface TradePlanFormData {
  stock: string;
  review_date: string;
  plan_status: string;
  priority: number;
  direction: "long" | "short";
  holding_style: string;
  strategy_family: string;
  setup: string;
  primary_analysis: string;
  trigger_groups: ConditionGroup[];
  entry_mode: string;
  entry_low?: number;
  entry_high?: number;
  entry_price?: number;
  reference_level?: number;
  stop_mode: string;
  stop_value?: number;
  stop_description: string;
  cancellation_conditions: string[];
  valid_from: string;
  validity_mode: string;
  validity_trading_days?: number;
  valid_until?: string;
  risk_control_mode: string;
  risk_budget_pct?: number;
  risk_budget_amount?: number;
  position_cap_pct?: number;
  target_1?: number;
  target_2?: number;
  primary_hypothesis: string;
  invalidation_condition: string;
  expected_catalysts: string[];
  deferred_fields: string[];
  waived_fields: string[];
  not_applicable_fields: string[];
}

export interface CandidateReviewResult {
  verdict: "pass" | "needs_correction" | "reject";
  issues: Array<{ field: string; severity: string; reason: string; suggested_value?: unknown }>;
  reviewed_candidate: Record<string, any>;
}
