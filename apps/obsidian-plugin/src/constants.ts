import type { OBStockReviewSettings, SelectOption } from "./types";

export const MANAGED_ROOT_FOLDER = "0-交易复盘";

export const VIEW_DASHBOARD = "ob-stock-review-dashboard";
export const VIEW_REVIEW_QUEUE = "ob-stock-review-review-queue";

export const DEFAULT_SETTINGS: OBStockReviewSettings = {
  serviceUrl: "http://127.0.0.1:8765",
  apiToken: "",
  defaultMarket: "A股",
  defaultRiskControlMode: "risk_pct_and_position_cap",
  defaultRiskBudgetPct: null,
  defaultPositionCapPct: null,
  marketCsvTemplate: "",
  autoRefreshDashboard: true,
  folders: {
    daily: "01-Daily",
    analysisCandidates: "30-Analysis/Candidates",
    analystAnalysis: "30-Analysis/Analyst",
    selfAnalysis: "30-Analysis/Self",
    comparisons: "30-Analysis/Comparisons",
    stocks: "10-Entities/Stocks",
    analysts: "10-Entities/Analysts",
    institutions: "10-Entities/Institutions",
    markets: "10-Entities/Markets",
    classifications: "10-Entities/Classifications",
    sourceItems: "20-Sources/Items",
    marketSnapshots: "40-Market/Markets",
    sectorSnapshots: "40-Market/Sectors",
    tracking: "40-Market/Tracking",
    signals: "40-Market/Signals",
    tradeCases: "50-Trading/Cases",
    tradePlans: "50-Trading/Plans",
    evaluations: "50-Trading/Evaluations",
    signalAssets: "Assets/Signals"
  }
};

export const STANCE_OPTIONS: SelectOption[] = [
  { value: "bullish", label: "看多" },
  { value: "neutral", label: "中性" },
  { value: "bearish", label: "看空" },
  { value: "mixed", label: "混合" },
  { value: "unclear", label: "不明确" }
];

export const SCOPE_OPTIONS: SelectOption[] = [
  { value: "stock", label: "个股" },
  { value: "sector", label: "板块" },
  { value: "market", label: "大盘或市场" },
  { value: "macro", label: "宏观" },
  { value: "cross_asset", label: "跨资产" }
];

export const HORIZON_OPTIONS: SelectOption[] = [
  { value: "intraday", label: "日内" },
  { value: "one_to_five_days", label: "1 至 5 个交易日" },
  { value: "one_to_four_weeks", label: "1 至 4 周" },
  { value: "one_to_three_months", label: "1 至 3 个月" },
  { value: "three_to_twelve_months", label: "3 至 12 个月" },
  { value: "long_term", label: "长期" },
  { value: "unclear", label: "不明确" }
];

export const CHANGE_TYPE_OPTIONS: SelectOption[] = [
  { value: "new", label: "新观点" },
  { value: "reiterated", label: "重申" },
  { value: "supplemented", label: "补充" },
  { value: "correction", label: "修正" },
  { value: "upgraded", label: "上调" },
  { value: "downgraded", label: "下调" },
  { value: "reversed", label: "方向反转" },
  { value: "withdrawn", label: "撤回" }
];

export const REVIEW_STATUS_LABELS: Record<string, string> = {
  unreviewed: "未审核",
  ai_reviewed: "AI 已审核",
  human_approved: "人工原样通过",
  human_corrected: "人工修改后通过",
  human_rejected: "人工拒绝"
};

export const TIMEFRAME_OPTIONS: SelectOption[] = [
  { value: "one_hour", label: "小时线" },
  { value: "one_day", label: "日线" },
  { value: "one_week", label: "周线" },
  { value: "multi", label: "多周期" }
];

export const CONDITION_METRICS: SelectOption[] = [
  { value: "macd_histogram_sign", label: "MACD 红绿柱" },
  { value: "macd_histogram_momentum", label: "MACD 柱体变化" },
  { value: "macd_fast_zero_position", label: "DIF 零轴位置" },
  { value: "ma_alignment", label: "MA10/20/60 排列" },
  { value: "price_vs_ma10", label: "价格相对 MA10" },
  { value: "price_vs_ma20", label: "价格相对 MA20" },
  { value: "price_vs_ma60", label: "价格相对 MA60" },
  { value: "kdj_cross", label: "KDJ 金死叉" },
  { value: "rsi14_value", label: "RSI14 数值" },
  { value: "rsi14_trend", label: "RSI14 方向" },
  { value: "multi_timeframe_resonance", label: "多周期共振" },
  { value: "price_level", label: "指定价格" },
  { value: "custom", label: "自定义条件" }
];

export const OPERATOR_OPTIONS: SelectOption[] = [
  { value: "equals", label: "等于" },
  { value: "not_equals", label: "不等于" },
  { value: "greater_than", label: "大于" },
  { value: "greater_or_equal", label: "大于等于" },
  { value: "less_than", label: "小于" },
  { value: "less_or_equal", label: "小于等于" },
  { value: "crosses_above", label: "上穿" },
  { value: "crosses_below", label: "下穿" }
];
