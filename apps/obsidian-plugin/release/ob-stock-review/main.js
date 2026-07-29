/* OB Stock Review - self-contained plugin bundle */
(function () {
  const __nativeRequire = require;
  const __modules = {
"src/constants": function(module, exports, require) {
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.OPERATOR_OPTIONS = exports.CONDITION_METRICS = exports.TIMEFRAME_OPTIONS = exports.REVIEW_STATUS_LABELS = exports.CHANGE_TYPE_OPTIONS = exports.HORIZON_OPTIONS = exports.SCOPE_OPTIONS = exports.STANCE_OPTIONS = exports.DEFAULT_SETTINGS = exports.VIEW_REVIEW_QUEUE = exports.VIEW_DASHBOARD = exports.MANAGED_ROOT_FOLDER = void 0;
exports.MANAGED_ROOT_FOLDER = "0-交易复盘";
exports.VIEW_DASHBOARD = "ob-stock-review-dashboard";
exports.VIEW_REVIEW_QUEUE = "ob-stock-review-review-queue";
exports.DEFAULT_SETTINGS = {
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
exports.STANCE_OPTIONS = [
    { value: "bullish", label: "看多" },
    { value: "neutral", label: "中性" },
    { value: "bearish", label: "看空" },
    { value: "mixed", label: "混合" },
    { value: "unclear", label: "不明确" }
];
exports.SCOPE_OPTIONS = [
    { value: "stock", label: "个股" },
    { value: "sector", label: "板块" },
    { value: "market", label: "大盘或市场" },
    { value: "macro", label: "宏观" },
    { value: "cross_asset", label: "跨资产" }
];
exports.HORIZON_OPTIONS = [
    { value: "intraday", label: "日内" },
    { value: "one_to_five_days", label: "1 至 5 个交易日" },
    { value: "one_to_four_weeks", label: "1 至 4 周" },
    { value: "one_to_three_months", label: "1 至 3 个月" },
    { value: "three_to_twelve_months", label: "3 至 12 个月" },
    { value: "long_term", label: "长期" },
    { value: "unclear", label: "不明确" }
];
exports.CHANGE_TYPE_OPTIONS = [
    { value: "new", label: "新观点" },
    { value: "reiterated", label: "重申" },
    { value: "supplemented", label: "补充" },
    { value: "correction", label: "修正" },
    { value: "upgraded", label: "上调" },
    { value: "downgraded", label: "下调" },
    { value: "reversed", label: "方向反转" },
    { value: "withdrawn", label: "撤回" }
];
exports.REVIEW_STATUS_LABELS = {
    unreviewed: "未审核",
    ai_reviewed: "AI 已审核",
    human_approved: "人工原样通过",
    human_corrected: "人工修改后通过",
    human_rejected: "人工拒绝"
};
exports.TIMEFRAME_OPTIONS = [
    { value: "one_hour", label: "小时线" },
    { value: "one_day", label: "日线" },
    { value: "one_week", label: "周线" },
    { value: "multi", label: "多周期" }
];
exports.CONDITION_METRICS = [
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
exports.OPERATOR_OPTIONS = [
    { value: "equals", label: "等于" },
    { value: "not_equals", label: "不等于" },
    { value: "greater_than", label: "大于" },
    { value: "greater_or_equal", label: "大于等于" },
    { value: "less_than", label: "小于" },
    { value: "less_or_equal", label: "小于等于" },
    { value: "crosses_above", label: "上穿" },
    { value: "crosses_below", label: "下穿" }
];

},
"src/lib/trade-plan-validation": function(module, exports, require) {
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.validateTradePlan = validateTradePlan;
function validateTradePlan(data, requireHumanReview = false) {
    const missing = [];
    const warnings = [];
    if (!data.stock)
        missing.push("股票");
    if (!data.direction)
        missing.push("交易方向");
    if (!data.primary_analysis)
        missing.push("主来源分析");
    if (!data.trigger_groups.some((group) => group.conditions.length > 0))
        missing.push("触发条件");
    if (data.entry_mode === "price_range" && (data.entry_low == null || data.entry_high == null))
        missing.push("入场区间");
    if (data.entry_mode === "single_price" && data.entry_price == null)
        missing.push("入场价格");
    if (data.entry_mode === "relative_to_level" && data.reference_level == null)
        missing.push("参考位置");
    if (!data.stop_mode)
        missing.push("风险退出条件");
    if (!data.cancellation_conditions.length)
        missing.push("取消条件");
    if (!data.valid_from)
        missing.push("有效起始时间");
    if (data.validity_mode === "trading_days" && !data.validity_trading_days)
        missing.push("有效交易日数");
    if (data.validity_mode === "fixed_date" && !data.valid_until)
        missing.push("有效截止日期");
    if (data.risk_budget_pct == null && data.risk_budget_amount == null && data.position_cap_pct == null)
        missing.push("风险额度或仓位上限");
    if (data.entry_low != null && data.entry_high != null && data.entry_low > data.entry_high)
        warnings.push("入场下限大于上限");
    if (requireHumanReview)
        missing.push("人工审核状态由保存后的审核流程确认");
    return { valid: missing.length === 0, missing, warnings };
}

},
"src/lib/utils": function(module, exports, require) {
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.today = today;
exports.nowIso = nowIso;
exports.uid = uid;
exports.sanitizeFilename = sanitizeFilename;
exports.asLink = asLink;
exports.linkTarget = linkTarget;
exports.linkBasename = linkBasename;
exports.formatValue = formatValue;
exports.splitList = splitList;
exports.replaceDelimitedBlock = replaceDelimitedBlock;
exports.resolveSubjectCandidates = resolveSubjectCandidates;
const obsidian_1 = require("obsidian");
function today() {
    return (0, obsidian_1.moment)().format("YYYY-MM-DD");
}
function nowIso() {
    return (0, obsidian_1.moment)().format("YYYY-MM-DDTHH:mm:ssZ");
}
function uid(prefix) {
    const random = crypto.randomUUID?.() ?? `${Date.now()}-${Math.random()}`;
    return `${prefix}-${random.replaceAll("-", "")}`;
}
function sanitizeFilename(value) {
    return value
        .normalize("NFKC")
        .replace(/[\\/:*?"<>|#^\[\]]+/g, "-")
        .replace(/\s+/g, " ")
        .replace(/-+/g, "-")
        .trim()
        .replace(/[. ]+$/g, "") || "记录";
}
function asLink(value) {
    const trimmed = value.trim();
    if (!trimmed)
        return "";
    return trimmed.startsWith("[[") ? trimmed : `[[${trimmed}]]`;
}
function linkTarget(value) {
    if (typeof value !== "string")
        return "";
    return ((value.replace(/^\[\[/, "").replace(/\]\]$/, "").split("|")[0] ?? "").split("#")[0] ?? "");
}
function linkBasename(value) {
    const target = linkTarget(value).replace(/\\/g, "/").replace(/\.md$/, "");
    return target.split("/").filter(Boolean).at(-1) ?? "";
}
function formatValue(value) {
    if (value == null)
        return "";
    if (Array.isArray(value))
        return value.map(formatValue).join("、");
    if (typeof value === "object")
        return JSON.stringify(value, null, 2);
    return String(value);
}
function splitList(value) {
    return value.split(/[，,;；\n]/).map((item) => item.trim()).filter(Boolean);
}
function replaceDelimitedBlock(body, start, end, replacement) {
    const startIndex = body.indexOf(start);
    const endIndex = body.indexOf(end);
    const block = `${start}\n${replacement.trim()}\n${end}`;
    if (startIndex >= 0 && endIndex > startIndex) {
        return body.slice(0, startIndex) + block + body.slice(endIndex + end.length);
    }
    return `${block}\n\n${body}`;
}
function resolveSubjectCandidates(subjects, scope) {
    const candidates = Array.isArray(subjects) ? subjects : [];
    const values = candidates
        .map((item) => typeof item === "string" ? item : String(item?.display_name ?? item?.raw_text ?? ""))
        .map((item) => item.trim())
        .filter(Boolean);
    if (scope === "stock") {
        const code = values.find((item) => /^\d{6}$/.test(item));
        const name = values.find((item) => !/^\d{6}$/.test(item) && item !== "未识别标的");
        if (code && name)
            return { filename: `${code}-${name}`, displayName: name, stockCode: code };
        if (name)
            return { filename: name, displayName: name };
        if (code)
            return { filename: code, displayName: code, stockCode: code };
    }
    const displayName = values.find((item) => item !== "未识别标的") ?? values[0] ?? "未识别标的";
    return { filename: displayName, displayName };
}

},
"src/main": function(module, exports, require) {
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const obsidian_1 = require("obsidian");
const constants_1 = require("./constants");
const service_client_1 = require("./service-client");
const vault_repository_1 = require("./vault-repository");
const settings_1 = require("./settings");
const dashboard_view_1 = require("./views/dashboard-view");
const review_queue_view_1 = require("./views/review-queue-view");
const analysis_modal_1 = require("./modals/analysis-modal");
const trade_plan_wizard_1 = require("./modals/trade-plan-wizard");
const simple_modals_1 = require("./modals/simple-modals");
const scaffold_1 = require("./scaffold");
const utils_1 = require("./lib/utils");
const APPROVED = new Set(["human_approved", "human_corrected"]);
const ANALYSIS_FIELDS = [
    "schema_version", "type", "uid", "viewpoint_chain_id", "author_role", "primary_author",
    "authors", "institution", "scope", "subject", "classifications", "source_item",
    "source_message_ids", "published_at", "decision_at", "as_of", "ingested_at",
    "review_date", "stance", "horizon_bucket", "change_type", "confidence", "headline",
    "analysis_domains", "technical_lenses", "supersedes", "superseded_by", "latest_viewpoint",
    "is_current", "benchmark", "evaluation_policy", "evaluation_horizons", "review_status",
    "reviewed_at", "created_at", "updated_at"
];
const CANDIDATE_FIELDS = [
    "candidate_id", "source_item_id", "author_role", "author_name", "analyst_entity_id",
    "institution", "scope", "subjects", "classifications", "stance", "horizon_bucket",
    "primary_timeframe", "change_type", "headline", "claims", "catalysts", "risks",
    "invalidation_conditions", "analysis_domains", "technical_lenses", "confidence",
    "uncertain_fields", "evidence_message_ids", "generated_at", "generator_version",
    "input_hash", "review_status"
];
function pick(source, fields) {
    return Object.fromEntries(fields.filter((key) => source[key] !== undefined).map((key) => [key, source[key]]));
}
class OBStockReviewPlugin extends obsidian_1.Plugin {
    settings = structuredClone(constants_1.DEFAULT_SETTINGS);
    repository;
    service;
    async onload() {
        await this.loadSettings();
        this.repository = new vault_repository_1.VaultRepository(this.app, () => this.settings);
        this.service = new service_client_1.StockReviewServiceClient(() => this.settings);
        this.registerView(constants_1.VIEW_DASHBOARD, (leaf) => new dashboard_view_1.DashboardView(leaf, this));
        this.registerView(constants_1.VIEW_REVIEW_QUEUE, (leaf) => new review_queue_view_1.ReviewQueueView(leaf, this));
        this.addSettingTab(new settings_1.OBStockReviewSettingTab(this.app, this));
        this.addRibbonIcon("chart-candlestick", "打开 OB 股票复盘", () => void this.activateView(constants_1.VIEW_DASHBOARD));
        this.addRibbonIcon("list-checks", "打开 OB 审核队列", () => void this.activateView(constants_1.VIEW_REVIEW_QUEUE));
        this.registerCommands();
    }
    onunload() {
        this.app.workspace.detachLeavesOfType(constants_1.VIEW_DASHBOARD);
        this.app.workspace.detachLeavesOfType(constants_1.VIEW_REVIEW_QUEUE);
    }
    async loadSettings() {
        const loaded = await this.loadData();
        const loadedFolders = loaded?.folders ?? {};
        const safeFolders = Object.fromEntries(Object.entries({ ...constants_1.DEFAULT_SETTINGS.folders, ...loadedFolders }).map(([key, raw]) => {
            const value = String(raw).replaceAll("\\", "/").replace(/^\/+|\/+$/g, "");
            const withoutRoot = value.startsWith(`${constants_1.MANAGED_ROOT_FOLDER}/`)
                ? value.slice(constants_1.MANAGED_ROOT_FOLDER.length + 1)
                : value;
            const fallback = constants_1.DEFAULT_SETTINGS.folders[key];
            return [key, !withoutRoot || withoutRoot.split("/").includes("..") ? fallback : withoutRoot];
        }));
        this.settings = {
            ...structuredClone(constants_1.DEFAULT_SETTINGS),
            ...(loaded ?? {}),
            folders: safeFolders
        };
    }
    async saveSettings() {
        await this.saveData(this.settings);
    }
    registerCommands() {
        this.addCommand({
            id: "initialize-vault",
            name: "初始化 0-交易复盘 数据目录",
            callback: () => void this.initializeVault()
        });
        this.addCommand({
            id: "open-dashboard",
            name: "打开每日复盘仪表盘",
            callback: () => void this.activateView(constants_1.VIEW_DASHBOARD)
        });
        this.addCommand({
            id: "open-review-queue",
            name: "打开 AI / 人工审核队列",
            callback: () => void this.activateView(constants_1.VIEW_REVIEW_QUEUE)
        });
        this.addCommand({
            id: "create-daily-review",
            name: "创建或打开今日复盘",
            callback: () => void this.repository.createDailyReview()
        });
        this.addCommand({
            id: "create-self-analysis",
            name: "创建我的观点",
            callback: () => new analysis_modal_1.AnalysisModal(this.app, this.repository).open()
        });
        this.addCommand({
            id: "create-analysis-revision",
            name: "基于当前观点创建新版本",
            checkCallback: (checking) => {
                const file = this.app.workspace.getActiveFile();
                const valid = file instanceof obsidian_1.TFile && this.repository.isManagedFile(file) && this.repository.getRecord(file).frontmatter.type === "analysis.record";
                if (valid && !checking) {
                    new simple_modals_1.RevisionTypeModal(this.app, async (changeType) => {
                        await this.repository.createRevision(file, changeType);
                    }).open();
                }
                return valid;
            }
        });
        this.addCommand({
            id: "compare-current-analysis",
            name: "将当前我的观点与所有相关分析师逐个对照",
            checkCallback: (checking) => {
                const file = this.app.workspace.getActiveFile();
                const managed = file instanceof obsidian_1.TFile && this.repository.isManagedFile(file);
                const fm = managed ? this.repository.getRecord(file).frontmatter : {};
                const valid = managed && fm.type === "analysis.record" && fm.author_role === "self";
                if (valid && !checking)
                    void this.generateComparisons(file);
                return valid;
            }
        });
        this.addCommand({
            id: "generate-trade-plan-current-analysis",
            name: "从当前分析生成交易计划草案",
            checkCallback: (checking) => {
                const file = this.app.workspace.getActiveFile();
                const managed = file instanceof obsidian_1.TFile && this.repository.isManagedFile(file);
                const fm = managed ? this.repository.getRecord(file).frontmatter : {};
                const valid = managed && fm.type === "analysis.record" && fm.author_role === "self";
                if (valid && !checking)
                    void this.generateTradePlan(file);
                return valid;
            }
        });
        this.addCommand({
            id: "create-trade-plan-manual",
            name: "创建结构化交易计划",
            callback: () => this.openTradeWizard({})
        });
        this.addCommand({
            id: "generate-daily-summary",
            name: "生成今日 AI 复盘摘要",
            callback: () => void this.generateDailySummary((0, utils_1.today)())
        });
        this.addCommand({
            id: "approve-daily-summary",
            name: "批准当前每日页 AI 摘要",
            checkCallback: (checking) => {
                const file = this.app.workspace.getActiveFile();
                const valid = file instanceof obsidian_1.TFile && this.repository.isManagedFile(file) && this.repository.getRecord(file).frontmatter.type === "review.daily";
                if (valid && !checking)
                    void this.approveDailySummary(file);
                return valid;
            }
        });
        this.addCommand({
            id: "close-daily-review",
            name: "关闭当前每日复盘",
            checkCallback: (checking) => {
                const file = this.app.workspace.getActiveFile();
                const valid = file instanceof obsidian_1.TFile && this.repository.isManagedFile(file) && this.repository.getRecord(file).frontmatter.type === "review.daily";
                if (valid && !checking)
                    void this.closeDailyReview(file);
                return valid;
            }
        });
        this.addCommand({
            id: "history-backfill",
            name: "历史补录",
            callback: () => new simple_modals_1.BackfillModal(this.app, (type, reviewDate) => this.openBackfill(type, reviewDate)).open()
        });
        this.addCommand({
            id: "calculate-signals-csv",
            name: "从 CSV 计算小时 / 日 / 周信号与 RSI 图",
            callback: () => new simple_modals_1.SignalCsvModal(this.app, this).open()
        });
        this.addCommand({
            id: "add-manual-tracking",
            name: "手工加入重点股票",
            callback: () => new simple_modals_1.TrackingAddModal(this.app, this).open()
        });
        this.addCommand({
            id: "remove-current-stock-tracking",
            name: "将当前股票从重点跟踪移除",
            checkCallback: (checking) => {
                const file = this.app.workspace.getActiveFile();
                const valid = file instanceof obsidian_1.TFile && this.repository.isManagedFile(file) && this.repository.getRecord(file).frontmatter.type === "entity.stock";
                if (valid && !checking)
                    void this.repository.manualRemoveTracking(file).then(() => new obsidian_1.Notice("已移除；后续分析师再次提及时可自动重新加入。"));
                return valid;
            }
        });
        this.addCommand({
            id: "refresh-tracking-rules",
            name: "刷新重点跟踪规则",
            callback: () => void this.refreshTracking()
        });
    }
    async activateView(type) {
        let leaf = this.app.workspace.getLeavesOfType(type)[0] ?? null;
        if (!leaf) {
            leaf = this.app.workspace.getLeaf("tab");
            await leaf.setViewState({ type, active: true });
        }
        this.app.workspace.revealLeaf(leaf);
    }
    async initializeVault() {
        const folders = new Set([
            ...Object.values(this.settings.folders),
            "00-System/Bases", "00-System/Templates", "60-ReviewQueue/Classifications",
            "60-ReviewQueue/Summaries", "20-Sources/Chat", "20-Sources/Items"
        ]);
        for (const folder of folders)
            await this.repository.ensureFolder(folder);
        for (const [path, content] of Object.entries(scaffold_1.SCAFFOLD_FILES)) {
            await this.repository.ensureTextFile(path, content);
        }
        await this.repository.ensureTextFile("00-System/ob-stock-review.json", JSON.stringify({
            schema_version: 1,
            managed_root: constants_1.MANAGED_ROOT_FOLDER,
            plugin_version: this.manifest.version,
            initialized_at: (0, utils_1.nowIso)()
        }, null, 2));
        await this.repository.ensureEntity(this.settings.folders.analysts, "我", {
            type: "entity.analyst", analyst_name: "我", author_role: "self", created_at: (0, utils_1.nowIso)(), updated_at: (0, utils_1.nowIso)()
        });
        await this.repository.ensureEntity(this.settings.folders.markets, "A股", {
            type: "entity.market", market_name: "A股", created_at: (0, utils_1.nowIso)(), updated_at: (0, utils_1.nowIso)()
        });
        await this.repository.createDailyReview();
        new obsidian_1.Notice(`OB 股票复盘已初始化到 ${this.repository.getRootFolder()}/，其他 Vault 文件夹不会被扫描或修改`);
    }
    candidatePayload(record) {
        return pick(record.frontmatter, CANDIDATE_FIELDS);
    }
    async analysisPayload(record) {
        const payload = pick(record.frontmatter, ANALYSIS_FIELDS);
        const raw = await this.app.vault.read(record.file);
        return { ...payload, body_markdown: raw.replace(/^---[\s\S]*?---\s*/m, "") };
    }
    async generateComparisons(file) {
        try {
            const selfRecord = this.repository.getRecord(file);
            const subject = String(selfRecord.frontmatter.subject ?? "");
            const cutoff = Date.parse(String(selfRecord.frontmatter.decision_at ?? (0, utils_1.nowIso)()));
            const relevant = this.repository.listByType("analysis.record").filter((record) => {
                if (record.frontmatter.author_role !== "analyst")
                    return false;
                if (String(record.frontmatter.subject) !== subject)
                    return false;
                if (!APPROVED.has(String(record.frontmatter.review_status)))
                    return false;
                const at = Date.parse(String(record.frontmatter.decision_at ?? record.frontmatter.published_at ?? 0));
                return Number.isNaN(cutoff) || Number.isNaN(at) || at <= cutoff;
            });
            const grouped = new Map();
            for (const record of relevant) {
                const analyst = String(record.frontmatter.primary_author ?? "未知分析师");
                grouped.set(analyst, [...(grouped.get(analyst) ?? []), record]);
            }
            if (!grouped.size) {
                new obsidian_1.Notice("没有找到同一对象、且在观点形成时已经存在的已审核分析师观点");
                return;
            }
            let created = 0;
            const selfPayload = await this.analysisPayload(selfRecord);
            for (const [analyst, records] of grouped) {
                const response = await this.service.compareAnalyses({
                    self_analysis: selfPayload,
                    analyst: (0, utils_1.linkTarget)(analyst) || analyst,
                    analyst_analyses: await Promise.all(records.map((record) => this.analysisPayload(record))),
                    depth: "brief",
                    comparison_as_of: selfPayload.decision_at
                });
                await this.repository.writeComparison(response);
                created += 1;
            }
            new obsidian_1.Notice(`已生成 ${created} 条逐分析师对照`);
        }
        catch (error) {
            new obsidian_1.Notice(error instanceof Error ? error.message : String(error));
        }
    }
    async generateTradePlan(file) {
        try {
            const primary = this.repository.getRecord(file);
            const subject = String(primary.frontmatter.subject ?? "");
            const reviewDate = String(primary.frontmatter.review_date ?? (0, utils_1.today)());
            const recordsForDate = (type) => this.repository.listByDate(type, reviewDate).map((record) => record.frontmatter);
            const comparisons = this.repository.listByType("analysis.comparison").filter((record) => {
                const selfLink = String(record.frontmatter.self_analysis ?? "");
                return (0, utils_1.linkTarget)(selfLink) === file.path.replace(/\.md$/, "") || record.frontmatter.self_analysis_uid === primary.frontmatter.uid;
            }).map((record) => record.frontmatter);
            const signals = this.repository.listByType("signal.snapshot").filter((record) => String(record.frontmatter.subject) === subject).slice(-3).map((record) => record.frontmatter);
            const draft = await this.service.generateTradePlan({
                stock: subject,
                review_date: reviewDate,
                primary_analysis: await this.analysisPayload(primary),
                market_analyses: recordsForDate("analysis.record").filter((item) => item.scope === "market"),
                sector_analyses: recordsForDate("analysis.record").filter((item) => item.scope === "sector"),
                comparisons,
                signal_snapshots: signals,
                user_defaults: {
                    risk_control_mode: this.settings.defaultRiskControlMode,
                    risk_budget_pct: this.settings.defaultRiskBudgetPct,
                    position_cap_pct: this.settings.defaultPositionCapPct
                }
            });
            this.openTradeWizard({ ...draft, primary_analysis: this.repository.linkForFile(file), ai_generated: true });
        }
        catch (error) {
            new obsidian_1.Notice(error instanceof Error ? error.message : String(error));
        }
    }
    openTradeWizard(initial) {
        new trade_plan_wizard_1.TradePlanWizardModal(this.app, this.repository, {
            riskControlMode: this.settings.defaultRiskControlMode,
            riskBudgetPct: this.settings.defaultRiskBudgetPct,
            positionCapPct: this.settings.defaultPositionCapPct
        }, initial).open();
    }
    async generateDailySummary(reviewDate) {
        try {
            const daily = await this.repository.createDailyReview(reviewDate);
            const dailyRecord = this.repository.getRecord(daily);
            const approvedAnalysis = this.repository.listByDate("analysis.record", reviewDate).filter((record) => APPROVED.has(String(record.frontmatter.review_status)));
            const comparisons = this.repository.listByType("analysis.comparison").filter((record) => {
                const date = String(record.frontmatter.comparison_as_of ?? record.frontmatter.generated_at ?? "").slice(0, 10);
                return date === reviewDate;
            });
            const result = await this.service.synthesizeDaily({
                review_date: reviewDate,
                analyst_viewpoints: await Promise.all(approvedAnalysis.filter((r) => r.frontmatter.author_role === "analyst").map((r) => this.analysisPayload(r))),
                self_viewpoints: await Promise.all(approvedAnalysis.filter((r) => r.frontmatter.author_role === "self").map((r) => this.analysisPayload(r))),
                market_snapshots: this.repository.listByDate("market.snapshot", reviewDate).map((r) => r.frontmatter),
                sector_snapshots: this.repository.listByDate("sector.snapshot", reviewDate).map((r) => r.frontmatter),
                stock_tracking: this.repository.listByDate("stock.tracking", reviewDate).map((r) => r.frontmatter),
                trade_plans: this.repository.listByDate("trade.plan.snapshot", reviewDate).filter((r) => APPROVED.has(String(r.frontmatter.review_status))).map((r) => r.frontmatter),
                comparisons: comparisons.map((r) => r.frontmatter),
                previous_approved_summary: null
            });
            if (dailyRecord.frontmatter.ai_synthesis_status === "approved") {
                const draft = await this.repository.createNote("60-ReviewQueue/Summaries", `${reviewDate} AI 摘要修订草稿`, {
                    type: "daily.summary.revision", uid: (0, utils_1.uid)("summary"), review_date: reviewDate,
                    daily_review: this.repository.linkForFile(daily), input_hash: result.input_hash, model: result.model,
                    prompt_version: result.prompt_version, review_status: "ai_reviewed", reviewed_at: result.generated_at
                }, `# ${reviewDate} AI 摘要修订草稿\n\n${result.markdown}`, false);
                await this.repository.updateFrontmatter(daily, {
                    ai_synthesis_status: "stale", pending_revision_draft: true,
                    ai_synthesis_revision_draft: this.repository.linkForFile(draft), last_refreshed_at: (0, utils_1.nowIso)()
                });
                new obsidian_1.Notice("原摘要已批准，已生成独立修订草稿，未覆盖人工批准版");
            }
            else {
                await this.repository.replaceAiSummary(daily, result.markdown, {
                    ai_synthesis_status: "draft", ai_synthesis_input_hash: result.input_hash,
                    ai_synthesis_version: result.prompt_version, ai_synthesis_generated_at: result.generated_at,
                    pending_revision_draft: false, last_refreshed_at: (0, utils_1.nowIso)()
                });
                new obsidian_1.Notice("AI 每日摘要草稿已生成");
            }
        }
        catch (error) {
            new obsidian_1.Notice(error instanceof Error ? error.message : String(error));
        }
    }
    async approveDailySummary(file) {
        await this.repository.updateFrontmatter(file, {
            ai_synthesis_status: "approved", ai_synthesis_approved_at: (0, utils_1.nowIso)(), pending_revision_draft: false
        });
        new obsidian_1.Notice("当前 AI 摘要已标记为人工批准");
    }
    async closeDailyReview(file) {
        const fm = this.repository.getRecord(file).frontmatter;
        if (["not_generated", "stale", "failed"].includes(String(fm.ai_synthesis_status))) {
            await this.generateDailySummary(String(fm.date ?? (0, utils_1.today)()));
        }
        await this.repository.updateFrontmatter(file, { review_status: "closed", closed_at: (0, utils_1.nowIso)() });
        new obsidian_1.Notice("每日复盘已关闭；人工复盘结论不会被自动覆盖");
    }
    openBackfill(type, reviewDate) {
        if (type === "analysis")
            new analysis_modal_1.AnalysisModal(this.app, this.repository, { review_date: reviewDate }).open();
        else if (type === "trade")
            this.openTradeWizard({ review_date: reviewDate });
        else
            void this.repository.createDailyReview(reviewDate);
    }
    async calculateSignalsFromCsv(input) {
        const absoluteVault = this.repository.getAbsoluteVaultPath();
        const chartOutputDir = this.repository.getAbsoluteManagedPath(this.settings.folders.signalAssets);
        if (!absoluteVault || !chartOutputDir)
            throw new Error("只有桌面端文件系统 Vault 才支持从本地 CSV 生成图表");
        await this.repository.ensureFolder(this.settings.folders.signalAssets);
        const response = await this.service.calculateSignalsFromCsv({
            subject: input.subject, symbol: input.symbol,
            one_hour_path: input.oneHour, one_day_path: input.oneDay, one_week_path: input.oneWeek,
            chart_output_dir: chartOutputDir
        });
        const subjectFile = this.repository.findByLink(input.subject);
        if (!subjectFile)
            throw new Error(`股票必须选择 ${this.repository.getRootFolder()}/ 内的实体`);
        const subjectLink = this.repository.linkForFile(subjectFile);
        const written = {};
        for (const snapshot of response.snapshots) {
            if (snapshot.chart_path && String(snapshot.chart_path).startsWith(absoluteVault)) {
                snapshot.chart_path = (0, obsidian_1.normalizePath)(String(snapshot.chart_path).slice(absoluteVault.length).replace(/^[/\\]+/, ""));
            }
            snapshot.subject = subjectLink;
            const file = await this.repository.writeSignal(snapshot);
            written[String(snapshot.timeframe)] = this.repository.linkForFile(file);
        }
        await this.repository.writeStockTracking({
            schema_version: 1, type: "stock.tracking", uid: (0, utils_1.uid)("track"),
            stock: subjectLink, review_date: (0, utils_1.today)(), as_of: (0, utils_1.nowIso)(),
            tracking_status: "active", tracking_source: "signal_update", priority: 3,
            signal_snapshots: Object.values(written),
            timeframe_1h_bias: response.resonance.one_hour_bias,
            timeframe_1d_bias: response.resonance.one_day_bias,
            timeframe_1w_bias: response.resonance.one_week_bias,
            multi_timeframe_resonance: response.resonance.resonance,
            resonance_strength: response.resonance.resonance_strength,
            next_action: "结合最新观点与交易计划人工判断",
            created_at: (0, utils_1.nowIso)(), updated_at: (0, utils_1.nowIso)()
        });
        new obsidian_1.Notice(`多周期信号已写入：${response.resonance.resonance}`);
    }
    async refreshTracking() {
        const changed = await this.repository.refreshTrackingRules();
        new obsidian_1.Notice(`重点跟踪规则已刷新，更新 ${changed} 个股票实体`);
    }
}
exports.default = OBStockReviewPlugin;

},
"src/modals/analysis-modal": function(module, exports, require) {
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.AnalysisModal = void 0;
const obsidian_1 = require("obsidian");
const constants_1 = require("../constants");
const utils_1 = require("../lib/utils");
const note_suggest_1 = require("./note-suggest");
class AnalysisModal extends obsidian_1.Modal {
    repository;
    data = {
        scope: "stock",
        subject: "",
        stance: "unclear",
        horizon_bucket: "unclear",
        change_type: "new",
        confidence: 3,
        headline: "",
        classifications: [],
        analysis_domains: [],
        technical_lenses: [],
        review_date: (0, utils_1.today)(),
        decision_at: (0, utils_1.nowIso)(),
        as_of: (0, utils_1.nowIso)(),
        body: ""
    };
    constructor(app, repository, initial = {}) {
        super(app);
        this.repository = repository;
        Object.assign(this.data, initial);
    }
    onOpen() {
        this.modalEl.addClass("ob-stock-review-modal", "ob-analysis-modal");
        this.titleEl.setText("创建我的观点");
        const content = this.contentEl;
        new obsidian_1.Setting(content).setName("分析对象类型").addDropdown((dropdown) => {
            for (const option of constants_1.SCOPE_OPTIONS)
                dropdown.addOption(option.value, option.label);
            dropdown.setValue(this.data.scope).onChange((value) => this.data.scope = value);
        });
        new obsidian_1.Setting(content).setName("分析对象").setDesc("输入或选择个股、板块或市场实体").addText((text) => {
            text.setValue(this.data.subject).onChange((value) => this.data.subject = value);
            new note_suggest_1.NoteSuggest(this.app, text.inputEl, this.repository.getRootFolder(), (file) => {
                const type = this.app.metadataCache.getFileCache(file)?.frontmatter?.type;
                return ["entity.stock", "classification.entity", "entity.market"].includes(type);
            });
        });
        new obsidian_1.Setting(content).setName("观点方向").addDropdown((dropdown) => {
            for (const option of constants_1.STANCE_OPTIONS)
                dropdown.addOption(option.value, option.label);
            dropdown.setValue(this.data.stance).onChange((value) => this.data.stance = value);
        });
        new obsidian_1.Setting(content).setName("主要周期").addDropdown((dropdown) => {
            for (const option of constants_1.HORIZON_OPTIONS)
                dropdown.addOption(option.value, option.label);
            dropdown.setValue(this.data.horizon_bucket).onChange((value) => this.data.horizon_bucket = value);
        });
        new obsidian_1.Setting(content).setName("变化类型").addDropdown((dropdown) => {
            for (const option of constants_1.CHANGE_TYPE_OPTIONS)
                dropdown.addOption(option.value, option.label);
            dropdown.setValue(this.data.change_type).onChange((value) => this.data.change_type = value);
        });
        new obsidian_1.Setting(content).setName("置信度").addSlider((slider) => slider
            .setLimits(1, 5, 1)
            .setValue(this.data.confidence)
            .setDynamicTooltip()
            .onChange((value) => this.data.confidence = value));
        new obsidian_1.Setting(content).setName("复盘日期").addText((text) => text.setValue(this.data.review_date).onChange((value) => this.data.review_date = value));
        new obsidian_1.Setting(content).setName("观点形成时间").addText((text) => text.setValue(this.data.decision_at).onChange((value) => this.data.decision_at = value));
        new obsidian_1.Setting(content).setName("一句话结论").addText((text) => text.setValue(this.data.headline).onChange((value) => this.data.headline = value));
        new obsidian_1.Setting(content).setName("分类实体").setDesc("用逗号分隔；正式分类应已通过人工批准").addText((text) => text
            .setValue((this.data.classifications ?? []).join(", "))
            .onChange((value) => this.data.classifications = (0, utils_1.splitList)(value)));
        new obsidian_1.Setting(content).setName("分析维度").setDesc("例如 fundamental, valuation, technical").addText((text) => text
            .setValue((this.data.analysis_domains ?? []).join(", "))
            .onChange((value) => this.data.analysis_domains = (0, utils_1.splitList)(value)));
        new obsidian_1.Setting(content).setName("技术视角").setDesc("例如 trend_structure, momentum").addText((text) => text
            .setValue((this.data.technical_lenses ?? []).join(", "))
            .onChange((value) => this.data.technical_lenses = (0, utils_1.splitList)(value)));
        new obsidian_1.Setting(content).setName("详细分析").addTextArea((area) => {
            area.inputEl.rows = 14;
            area.inputEl.addClass("ob-wide-textarea");
            area.setValue(this.data.body).onChange((value) => this.data.body = value);
        });
        const footer = content.createDiv({ cls: "ob-modal-footer" });
        const cancel = footer.createEl("button", { text: "取消" });
        cancel.onclick = () => this.close();
        const save = footer.createEl("button", { text: "保存观点", cls: "mod-cta" });
        save.onclick = async () => {
            if (!this.data.subject || !this.data.headline) {
                new obsidian_1.Notice("分析对象和一句话结论不能为空");
                return;
            }
            try {
                const body = `# ${this.data.headline}\n\n## 核心结论\n\n${this.data.body || this.data.headline}\n\n## 证据链\n\n- 待补充\n\n## 催化剂\n\n- 待补充\n\n## 风险与反证\n\n- 待补充\n\n## 失效条件\n\n- 待补充\n`;
                await this.repository.createSelfAnalysis(this.data, body);
                this.close();
            }
            catch (error) {
                new obsidian_1.Notice(error instanceof Error ? error.message : String(error));
            }
        };
    }
    onClose() {
        this.contentEl.empty();
    }
}
exports.AnalysisModal = AnalysisModal;

},
"src/modals/candidate-review-modal": function(module, exports, require) {
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.CandidateReviewModal = void 0;
const obsidian_1 = require("obsidian");
const constants_1 = require("../constants");
class CandidateReviewModal extends obsidian_1.Modal {
    repository;
    file;
    service;
    corrected;
    constructor(app, repository, file, service) {
        super(app);
        this.repository = repository;
        this.file = file;
        this.service = service;
        this.corrected = { ...repository.getRecord(file).frontmatter };
    }
    onOpen() {
        this.modalEl.addClass("ob-stock-review-modal");
        this.titleEl.setText("人工审核观点候选");
        const content = this.contentEl;
        const source = content.createDiv({ cls: "ob-review-source" });
        source.createEl("h3", { text: "候选摘要" });
        source.createEl("p", { text: String(this.corrected.headline ?? "") });
        source.createEl("small", { text: `证据消息：${(this.corrected.evidence_message_ids ?? []).join(", ") || "无"}` });
        new obsidian_1.Setting(content).setName("分析师").addText((text) => text.setValue(String(this.corrected.author_name ?? "")).onChange((value) => this.corrected.author_name = value));
        const subject = Array.isArray(this.corrected.subjects) ? this.corrected.subjects[0]?.display_name : this.corrected.subject;
        new obsidian_1.Setting(content).setName("分析对象").addText((text) => text.setValue(String(subject ?? "")).onChange((value) => {
            this.corrected.subjects = [{ raw_text: value, display_name: value, entity_type: this.corrected.scope ?? "stock", confidence: 1 }];
        }));
        new obsidian_1.Setting(content).setName("方向").addDropdown((dropdown) => {
            for (const option of constants_1.STANCE_OPTIONS)
                dropdown.addOption(option.value, option.label);
            dropdown.setValue(String(this.corrected.stance ?? "unclear")).onChange((value) => this.corrected.stance = value);
        });
        new obsidian_1.Setting(content).setName("周期").addDropdown((dropdown) => {
            for (const option of constants_1.HORIZON_OPTIONS)
                dropdown.addOption(option.value, option.label);
            dropdown.setValue(String(this.corrected.horizon_bucket ?? "unclear")).onChange((value) => this.corrected.horizon_bucket = value);
        });
        new obsidian_1.Setting(content).setName("一句话观点").addTextArea((area) => {
            area.inputEl.rows = 4;
            area.setValue(String(this.corrected.headline ?? "")).onChange((value) => this.corrected.headline = value);
        });
        const footer = content.createDiv({ cls: "ob-modal-footer" });
        footer.createEl("button", { text: "拒绝" }).onclick = async () => {
            const original = { ...this.repository.getRecord(this.file).frontmatter };
            await this.repository.updateFrontmatter(this.file, { review_status: "human_rejected", reviewed_at: new Date().toISOString() });
            await this.logFeedback("rejected", original, { ...original, review_status: "human_rejected" });
            this.close();
        };
        footer.createEl("button", { text: "原样通过" }).onclick = async () => {
            try {
                const original = { ...this.repository.getRecord(this.file).frontmatter };
                await this.repository.approveCandidate(this.file);
                await this.logFeedback("approved", original, original);
                this.close();
            }
            catch (error) {
                new obsidian_1.Notice(error instanceof Error ? error.message : String(error));
            }
        };
        footer.createEl("button", { text: "修改后通过", cls: "mod-cta" }).onclick = async () => {
            try {
                const original = { ...this.repository.getRecord(this.file).frontmatter };
                await this.repository.approveCandidate(this.file, this.corrected);
                await this.logFeedback("corrected", original, this.corrected);
                this.close();
            }
            catch (error) {
                new obsidian_1.Notice(error instanceof Error ? error.message : String(error));
            }
        };
    }
    async logFeedback(action, original, final) {
        if (!this.service)
            return;
        const fields = new Set([...Object.keys(original), ...Object.keys(final)]);
        const differences = [...fields].filter((field) => JSON.stringify(original[field]) !== JSON.stringify(final[field])).map((field) => ({
            field, ai_value: original[field] ?? null, human_value: final[field] ?? null
        }));
        try {
            await this.service.logFeedback({
                skill_name: "viewpoint-generator",
                human_action: action,
                candidate_id: original.candidate_id ?? null,
                generator_version: original.generator_version ?? null,
                reviewer_version: original.reviewer_version ?? null,
                generator_output: original,
                ai_review_output: { verdict: original.ai_review_verdict, issues: original.ai_review_issues ?? [] },
                human_final_output: final,
                field_differences: differences
            });
        }
        catch {
            // Feedback logging must not block the human review action.
        }
    }
}
exports.CandidateReviewModal = CandidateReviewModal;

},
"src/modals/classification-approval-modal": function(module, exports, require) {
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ClassificationApprovalModal = void 0;
const obsidian_1 = require("obsidian");
const note_suggest_1 = require("./note-suggest");
class ClassificationApprovalModal extends obsidian_1.Modal {
    repository;
    file;
    action = "create";
    target = "";
    type = "concept";
    constructor(app, repository, file) {
        super(app);
        this.repository = repository;
        this.file = file;
    }
    onOpen() {
        const data = this.repository.getRecord(this.file).frontmatter;
        this.titleEl.setText(`审核分类候选：${data.candidate_name ?? this.file.basename}`);
        new obsidian_1.Setting(this.contentEl).setName("处理方式").addDropdown((dropdown) => dropdown
            .addOptions({ create: "创建新实体", merge: "合并至已有实体", alias: "作为已有实体别名", reject: "拒绝" })
            .setValue(this.action)
            .onChange((value) => this.action = value));
        new obsidian_1.Setting(this.contentEl).setName("分类类型").addDropdown((dropdown) => dropdown
            .addOptions({ sw_l1: "申万一级行业", sw_l2: "申万二级行业", custom_theme: "自定义主题板块", concept: "概念" })
            .setValue(this.type)
            .onChange((value) => this.type = value));
        new obsidian_1.Setting(this.contentEl).setName("合并/别名目标").addText((text) => {
            text.setValue(this.target).onChange((value) => this.target = value);
            new note_suggest_1.NoteSuggest(this.app, text.inputEl, this.repository.getRootFolder(), (file) => this.app.metadataCache.getFileCache(file)?.frontmatter?.type === "classification.entity");
        });
        const footer = this.contentEl.createDiv({ cls: "ob-modal-footer" });
        footer.createEl("button", { text: "取消" }).onclick = () => this.close();
        footer.createEl("button", { text: "确认", cls: "mod-cta" }).onclick = async () => {
            if ((this.action === "merge" || this.action === "alias") && !this.target) {
                new obsidian_1.Notice("请选择目标分类实体");
                return;
            }
            await this.repository.approveClassificationCandidate(this.file, this.action, this.target, this.type);
            this.close();
        };
    }
}
exports.ClassificationApprovalModal = ClassificationApprovalModal;

},
"src/modals/note-suggest": function(module, exports, require) {
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.NoteSuggest = void 0;
const obsidian_1 = require("obsidian");
class NoteSuggest extends obsidian_1.AbstractInputSuggest {
    targetInputEl;
    rootFolder;
    predicate;
    constructor(app, targetInputEl, rootFolder, predicate) {
        super(app, targetInputEl);
        this.targetInputEl = targetInputEl;
        this.rootFolder = rootFolder;
        this.predicate = predicate;
    }
    getSuggestions(query) {
        const normalized = query.toLowerCase();
        const prefix = `${this.rootFolder}/`;
        return this.app.vault.getMarkdownFiles()
            .filter((file) => file.path === this.rootFolder || file.path.startsWith(prefix))
            .filter((file) => !this.predicate || this.predicate(file))
            .filter((file) => file.basename.toLowerCase().includes(normalized))
            .slice(0, 50);
    }
    renderSuggestion(file, el) {
        el.createDiv({ text: file.basename });
        el.createSmall({ text: file.path });
    }
    selectSuggestion(file) {
        const target = file.path.replace(/\.md$/, "");
        this.targetInputEl.value = `[[${target}|${file.basename}]]`;
        this.targetInputEl.trigger("input");
        this.close();
    }
}
exports.NoteSuggest = NoteSuggest;

},
"src/modals/simple-modals": function(module, exports, require) {
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.SignalCsvModal = exports.TrackingAddModal = exports.BackfillModal = exports.RevisionTypeModal = void 0;
const obsidian_1 = require("obsidian");
const constants_1 = require("../constants");
const utils_1 = require("../lib/utils");
const note_suggest_1 = require("./note-suggest");
class RevisionTypeModal extends obsidian_1.Modal {
    onSubmit;
    changeType = "correction";
    constructor(app, onSubmit) {
        super(app);
        this.onSubmit = onSubmit;
    }
    onOpen() {
        this.titleEl.setText("创建新观点版本");
        new obsidian_1.Setting(this.contentEl).setName("变化类型").addDropdown((dropdown) => {
            for (const option of constants_1.CHANGE_TYPE_OPTIONS)
                dropdown.addOption(option.value, option.label);
            dropdown.setValue(this.changeType).onChange((value) => this.changeType = value);
        });
        const footer = this.contentEl.createDiv({ cls: "ob-modal-footer" });
        footer.createEl("button", { text: "取消" }).onclick = () => this.close();
        footer.createEl("button", { text: "创建", cls: "mod-cta" }).onclick = async () => { await this.onSubmit(this.changeType); this.close(); };
    }
}
exports.RevisionTypeModal = RevisionTypeModal;
class BackfillModal extends obsidian_1.Modal {
    onSubmit;
    reviewDate = (0, utils_1.today)();
    type = "analysis";
    constructor(app, onSubmit) {
        super(app);
        this.onSubmit = onSubmit;
    }
    onOpen() {
        this.titleEl.setText("历史补录");
        new obsidian_1.Setting(this.contentEl).setName("历史复盘日期").addText((text) => {
            text.inputEl.type = "date";
            text.setValue(this.reviewDate).onChange((value) => this.reviewDate = value);
        });
        new obsidian_1.Setting(this.contentEl).setName("补录对象").addDropdown((dropdown) => dropdown
            .addOptions({ analysis: "我的观点", daily: "每日复盘页", trade: "交易计划" })
            .setValue(this.type)
            .onChange((value) => this.type = value));
        this.contentEl.createEl("p", { text: "补录使用与正常录入相同的记录结构；created_at 仍保留实际录入时间。" });
        const footer = this.contentEl.createDiv({ cls: "ob-modal-footer" });
        footer.createEl("button", { text: "继续", cls: "mod-cta" }).onclick = () => { this.onSubmit(this.type, this.reviewDate); this.close(); };
    }
}
exports.BackfillModal = BackfillModal;
class TrackingAddModal extends obsidian_1.Modal {
    plugin;
    stock = "";
    constructor(app, plugin) {
        super(app);
        this.plugin = plugin;
    }
    onOpen() {
        this.titleEl.setText("手工加入重点跟踪");
        new obsidian_1.Setting(this.contentEl).setName("股票实体").addText((text) => {
            text.setValue(this.stock).onChange((value) => this.stock = value);
            new note_suggest_1.NoteSuggest(this.app, text.inputEl, this.plugin.repository.getRootFolder(), (file) => this.app.metadataCache.getFileCache(file)?.frontmatter?.type === "entity.stock");
        });
        this.contentEl.createEl("button", { text: "加入", cls: "mod-cta" }).onclick = async () => {
            if (!this.stock) {
                new obsidian_1.Notice("请选择股票");
                return;
            }
            await this.plugin.repository.manualAddTracking(this.stock);
            this.close();
        };
    }
}
exports.TrackingAddModal = TrackingAddModal;
class SignalCsvModal extends obsidian_1.Modal {
    plugin;
    subject = "";
    symbol = "";
    oneHour = "";
    oneDay = "";
    oneWeek = "";
    constructor(app, plugin) {
        super(app);
        this.plugin = plugin;
    }
    onOpen() {
        this.titleEl.setText("从 CSV 计算多周期信号");
        new obsidian_1.Setting(this.contentEl).setName("股票实体").addText((text) => { text.setValue(this.subject).onChange((value) => this.subject = value); new note_suggest_1.NoteSuggest(this.app, text.inputEl, this.plugin.repository.getRootFolder()); });
        new obsidian_1.Setting(this.contentEl).setName("行情代码").setDesc("例如 600519.SS").addText((text) => text.setValue(this.symbol).onChange((value) => { this.symbol = value; this.fillTemplate(); }));
        new obsidian_1.Setting(this.contentEl).setName("小时线 CSV").addText((text) => text.setValue(this.oneHour).onChange((value) => this.oneHour = value));
        new obsidian_1.Setting(this.contentEl).setName("日线 CSV").addText((text) => text.setValue(this.oneDay).onChange((value) => this.oneDay = value));
        new obsidian_1.Setting(this.contentEl).setName("周线 CSV").addText((text) => text.setValue(this.oneWeek).onChange((value) => this.oneWeek = value));
        const footer = this.contentEl.createDiv({ cls: "ob-modal-footer" });
        footer.createEl("button", { text: "计算并写入", cls: "mod-cta" }).onclick = async () => {
            try {
                await this.plugin.calculateSignalsFromCsv({ subject: this.subject, symbol: this.symbol, oneHour: this.oneHour, oneDay: this.oneDay, oneWeek: this.oneWeek });
                this.close();
            }
            catch (error) {
                new obsidian_1.Notice(error instanceof Error ? error.message : String(error));
            }
        };
    }
    fillTemplate() {
        const template = this.plugin.settings.marketCsvTemplate;
        if (!template || !this.symbol)
            return;
        this.oneHour ||= template.replaceAll("{symbol}", this.symbol).replaceAll("{timeframe}", "one_hour");
        this.oneDay ||= template.replaceAll("{symbol}", this.symbol).replaceAll("{timeframe}", "one_day");
        this.oneWeek ||= template.replaceAll("{symbol}", this.symbol).replaceAll("{timeframe}", "one_week");
    }
}
exports.SignalCsvModal = SignalCsvModal;

},
"src/modals/trade-plan-wizard": function(module, exports, require) {
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.TradePlanWizardModal = void 0;
const obsidian_1 = require("obsidian");
const constants_1 = require("../constants");
const utils_1 = require("../lib/utils");
const trade_plan_validation_1 = require("../lib/trade-plan-validation");
const note_suggest_1 = require("./note-suggest");
const STEP_LABELS = ["基本信息", "触发与入场", "风险与退出", "来源与证据", "高级研究与评估"];
class TradePlanWizardModal extends obsidian_1.Modal {
    repository;
    defaults;
    step = 0;
    data;
    generationMeta = {};
    advanced = {
        execution_model: "staged_entry",
        risk_model: "combined",
        exit_model: "staged_targets",
        method_version: "trade-method-v1",
        signal_rule_set_version: "technical-signals-v1",
        expected_holding_period: "",
        expected_volatility: null,
        expected_mfe: null,
        expected_mae: null,
        benchmark: "",
        evaluation_policy: "",
        evaluation_horizons: ["1d", "5d", "20d", "60d"],
        next_completion_at: ""
    };
    constructor(app, repository, defaults, initial = {}) {
        super(app);
        this.repository = repository;
        this.defaults = defaults;
        this.data = {
            stock: initial.stock ?? "",
            review_date: initial.review_date ?? (0, utils_1.today)(),
            plan_status: initial.plan_status ?? "draft",
            priority: initial.priority ?? 3,
            direction: initial.direction ?? "long",
            holding_style: initial.holding_style ?? "swing",
            strategy_family: initial.strategy_family ?? "trend_following",
            setup: initial.setup ?? "",
            primary_analysis: initial.primary_analysis ?? "",
            trigger_groups: initial.trigger_groups ?? [{ id: "A", logic: "all", conditions: [] }],
            entry_mode: initial.entry_mode ?? "market_after_trigger",
            entry_low: initial.entry_low,
            entry_high: initial.entry_high,
            entry_price: initial.entry_price,
            reference_level: initial.reference_level,
            stop_mode: initial.stop_conditions?.[0]?.mode ?? initial.stop_mode ?? "thesis_invalidation",
            stop_value: initial.stop_conditions?.[0]?.stop_price ?? initial.stop_value,
            stop_description: initial.stop_conditions?.[0]?.description ?? initial.stop_description ?? "来源观点失效时退出",
            cancellation_conditions: initial.cancellation_conditions ?? ["expired_without_trigger"],
            valid_from: initial.valid_from ?? (0, utils_1.nowIso)(),
            validity_mode: initial.validity_mode ?? "trading_days",
            validity_trading_days: initial.validity_trading_days ?? 5,
            valid_until: initial.valid_until,
            risk_control_mode: initial.risk_control_mode ?? defaults.riskControlMode,
            risk_budget_pct: initial.risk_budget_pct ?? defaults.riskBudgetPct ?? undefined,
            risk_budget_amount: initial.risk_budget_amount,
            position_cap_pct: initial.position_cap_pct ?? defaults.positionCapPct ?? undefined,
            target_1: initial.target_1,
            target_2: initial.target_2,
            primary_hypothesis: initial.primary_hypothesis ?? "",
            invalidation_condition: initial.invalidation_condition ?? "",
            expected_catalysts: initial.expected_catalysts ?? [],
            deferred_fields: initial.deferred_fields ?? ["expected_volatility", "expected_mfe", "expected_mae", "benchmark", "evaluation_policy"],
            waived_fields: initial.waived_fields ?? [],
            not_applicable_fields: initial.not_applicable_fields ?? []
        };
        Object.assign(this.advanced, initial);
        this.generationMeta = {
            ai_generated: Boolean(initial.ai_generated),
            model: initial.model ?? "manual",
            prompt_version: initial.prompt_version ?? "manual-form-v1",
            input_hash: initial.input_hash ?? null,
            generated_at: initial.generated_at ?? (0, utils_1.nowIso)()
        };
    }
    onOpen() {
        this.modalEl.addClass("ob-stock-review-modal", "ob-trade-plan-wizard");
        this.render();
    }
    render() {
        this.contentEl.empty();
        this.titleEl.setText(`交易计划：${this.step + 1}. ${STEP_LABELS[this.step]}`);
        const progress = this.contentEl.createDiv({ cls: "ob-wizard-progress" });
        STEP_LABELS.forEach((label, index) => {
            const item = progress.createDiv({ cls: `ob-wizard-step ${index === this.step ? "is-active" : ""} ${index < this.step ? "is-complete" : ""}` });
            item.setText(`${index + 1} ${label}`);
            item.onclick = () => { this.step = index; this.render(); };
        });
        const panel = this.contentEl.createDiv({ cls: "ob-wizard-panel" });
        if (this.step === 0)
            this.renderBasic(panel);
        if (this.step === 1)
            this.renderTriggerEntry(panel);
        if (this.step === 2)
            this.renderRiskExit(panel);
        if (this.step === 3)
            this.renderSources(panel);
        if (this.step === 4)
            this.renderAdvanced(panel);
        this.renderFooter();
    }
    renderBasic(container) {
        new obsidian_1.Setting(container).setName("股票").addText((text) => {
            text.setValue(this.data.stock).onChange((value) => this.data.stock = value);
            new note_suggest_1.NoteSuggest(this.app, text.inputEl, this.repository.getRootFolder(), (file) => this.app.metadataCache.getFileCache(file)?.frontmatter?.type === "entity.stock");
        });
        new obsidian_1.Setting(container).setName("复盘日期").addText((text) => text.setValue(this.data.review_date).onChange((value) => this.data.review_date = value));
        new obsidian_1.Setting(container).setName("计划状态").addDropdown((dropdown) => dropdown
            .addOptions({ idea: "交易想法", draft: "草稿", incomplete: "待补全", planned: "已形成计划", executable: "可执行" })
            .setValue(this.data.plan_status)
            .onChange((value) => this.data.plan_status = value));
        new obsidian_1.Setting(container).setName("优先级").addSlider((slider) => slider.setLimits(1, 5, 1).setValue(this.data.priority).setDynamicTooltip().onChange((value) => this.data.priority = value));
        new obsidian_1.Setting(container).setName("交易方向").addDropdown((dropdown) => dropdown
            .addOptions({ long: "做多", short: "做空" })
            .setValue(this.data.direction)
            .onChange((value) => this.data.direction = value));
        new obsidian_1.Setting(container).setName("持有方式").addDropdown((dropdown) => dropdown
            .addOptions({ intraday: "日内", short_term: "短线", swing: "波段", medium_term: "中期", long_term: "长期" })
            .setValue(this.data.holding_style)
            .onChange((value) => {
            this.data.holding_style = value;
            const defaults = { intraday: 1, short_term: 3, swing: 5, medium_term: 20, long_term: undefined };
            this.data.validity_trading_days = defaults[value];
        }));
        new obsidian_1.Setting(container).setName("策略家族").addDropdown((dropdown) => dropdown
            .addOptions({
            trend_following: "趋势跟随",
            mean_reversion: "均值回归",
            breakout: "突破",
            event_driven: "事件驱动",
            sector_rotation: "板块轮动",
            relative_strength: "相对强弱",
            fundamental_repricing: "基本面重估",
            custom: "自定义"
        })
            .setValue(this.data.strategy_family)
            .onChange((value) => this.data.strategy_family = value));
        new obsidian_1.Setting(container).setName("Setup / 机会结构").addText((text) => text.setValue(this.data.setup).onChange((value) => this.data.setup = value));
        new obsidian_1.Setting(container).setName("主来源分析").setDesc("必须选择我的正式 analysis.record").addText((text) => {
            text.setValue(this.data.primary_analysis).onChange((value) => this.data.primary_analysis = value);
            new note_suggest_1.NoteSuggest(this.app, text.inputEl, this.repository.getRootFolder(), (file) => {
                const fm = this.app.metadataCache.getFileCache(file)?.frontmatter;
                return fm?.type === "analysis.record" && fm?.author_role === "self";
            });
        });
    }
    renderTriggerEntry(container) {
        container.createEl("h3", { text: "触发条件构建器" });
        const group = this.data.trigger_groups[0] ?? { id: "A", logic: "all", conditions: [] };
        this.data.trigger_groups = [group];
        new obsidian_1.Setting(container).setName("组内逻辑").addDropdown((dropdown) => dropdown
            .addOptions({ all: "全部满足（AND）", any: "任意满足（OR）" })
            .setValue(group.logic)
            .onChange((value) => { group.logic = value; }));
        const rows = container.createDiv({ cls: "ob-condition-list" });
        group.conditions.forEach((condition, index) => this.renderConditionRow(rows, condition, index));
        const add = container.createEl("button", { text: "+ 添加条件" });
        add.onclick = () => {
            group.conditions.push({
                id: (0, utils_1.uid)("cond"), group_id: "A", logic_with_previous: "and", timeframe: "one_day",
                category: "technical", metric: "multi_timeframe_resonance", operator: "equals", value: "bullish", required: true
            });
            this.render();
        };
        container.createEl("h3", { text: "入场方式" });
        new obsidian_1.Setting(container).setName("入场模式").addDropdown((dropdown) => dropdown
            .addOptions({ price_range: "价格区间", single_price: "单一价格", market_after_trigger: "条件触发后市价", relative_to_level: "相对关键位置", pullback_zone: "回踩区间" })
            .setValue(this.data.entry_mode)
            .onChange((value) => { this.data.entry_mode = value; this.render(); }));
        if (["price_range", "pullback_zone"].includes(this.data.entry_mode)) {
            this.numberSetting(container, "入场下限", this.data.entry_low, (value) => this.data.entry_low = value);
            this.numberSetting(container, "入场上限", this.data.entry_high, (value) => this.data.entry_high = value);
        }
        else if (this.data.entry_mode === "single_price") {
            this.numberSetting(container, "入场价格", this.data.entry_price, (value) => this.data.entry_price = value);
        }
        else if (this.data.entry_mode === "relative_to_level") {
            this.numberSetting(container, "参考关键位置", this.data.reference_level, (value) => this.data.reference_level = value);
        }
    }
    renderConditionRow(container, condition, index) {
        const row = container.createDiv({ cls: "ob-condition-row" });
        const timeframe = row.createEl("select");
        for (const option of constants_1.TIMEFRAME_OPTIONS) {
            const element = timeframe.createEl("option", { text: option.label });
            element.value = option.value;
        }
        timeframe.value = condition.timeframe;
        timeframe.onchange = () => condition.timeframe = timeframe.value;
        const metric = row.createEl("select");
        for (const option of constants_1.CONDITION_METRICS) {
            const element = metric.createEl("option", { text: option.label });
            element.value = option.value;
        }
        metric.value = condition.metric;
        metric.onchange = () => condition.metric = metric.value;
        const operator = row.createEl("select");
        for (const option of constants_1.OPERATOR_OPTIONS) {
            const element = operator.createEl("option", { text: option.label });
            element.value = option.value;
        }
        operator.value = condition.operator;
        operator.onchange = () => condition.operator = operator.value;
        const value = row.createEl("input");
        value.type = "text";
        value.value = String(condition.value ?? "");
        value.placeholder = "目标值";
        value.oninput = () => condition.value = value.value;
        const remove = row.createEl("button", { text: "删除", cls: "mod-warning" });
        remove.onclick = () => {
            this.data.trigger_groups[0]?.conditions.splice(index, 1);
            this.render();
        };
    }
    renderRiskExit(container) {
        new obsidian_1.Setting(container).setName("止损或风险退出模式").addDropdown((dropdown) => dropdown
            .addOptions({ fixed_price: "固定价格止损", fixed_percentage: "固定比例止损", atr: "ATR 止损", technical_invalidation: "技术结构失效", thesis_invalidation: "观点失效", time_stop: "时间止损", combined: "组合风险模型", custom: "自定义" })
            .setValue(this.data.stop_mode)
            .onChange((value) => { this.data.stop_mode = value; this.render(); }));
        if (["fixed_price", "fixed_percentage", "atr", "time_stop"].includes(this.data.stop_mode)) {
            this.numberSetting(container, "止损参数", this.data.stop_value, (value) => this.data.stop_value = value);
        }
        new obsidian_1.Setting(container).setName("风险退出说明").addTextArea((area) => {
            area.inputEl.rows = 3;
            area.setValue(this.data.stop_description).onChange((value) => this.data.stop_description = value);
        });
        container.createEl("h3", { text: "取消条件" });
        const cancellationOptions = {
            expired_without_trigger: "到期仍未触发",
            source_thesis_invalidated: "来源观点失效",
            market_turns_bearish: "大盘转为看空",
            sector_turns_bearish: "板块转为看空",
            opposite_multi_timeframe_resonance: "出现反向多周期共振",
            risk_reward_below_minimum: "风险收益比低于最低要求",
            price_gaps_beyond_reasonable_entry: "价格越过合理入场区",
            expected_catalyst_invalidated: "预期催化剂被证伪"
        };
        for (const [value, label] of Object.entries(cancellationOptions)) {
            new obsidian_1.Setting(container).setName(label).addToggle((toggle) => toggle
                .setValue(this.data.cancellation_conditions.includes(value))
                .onChange((checked) => {
                this.data.cancellation_conditions = checked
                    ? Array.from(new Set([...this.data.cancellation_conditions, value]))
                    : this.data.cancellation_conditions.filter((item) => item !== value);
            }));
        }
        this.numberSetting(container, "第一目标价", this.data.target_1, (value) => this.data.target_1 = value);
        this.numberSetting(container, "第二目标价（可放弃）", this.data.target_2, (value) => this.data.target_2 = value);
        container.createEl("h3", { text: "有效期" });
        new obsidian_1.Setting(container).setName("有效期模式").addDropdown((dropdown) => dropdown
            .addOptions({ trading_days: "N 个交易日", fixed_date: "指定截止日期", until_event: "直到指定事件", manual: "手工结束" })
            .setValue(this.data.validity_mode)
            .onChange((value) => { this.data.validity_mode = value; this.render(); }));
        new obsidian_1.Setting(container).setName("开始时间").addText((text) => text.setValue(this.data.valid_from).onChange((value) => this.data.valid_from = value));
        if (this.data.validity_mode === "trading_days") {
            this.numberSetting(container, "有效交易日数", this.data.validity_trading_days, (value) => this.data.validity_trading_days = value, true);
        }
        else if (this.data.validity_mode === "fixed_date") {
            new obsidian_1.Setting(container).setName("截止日期").addText((text) => text.setValue(this.data.valid_until ?? "").onChange((value) => this.data.valid_until = value));
        }
        container.createEl("h3", { text: "风险额度与仓位" });
        new obsidian_1.Setting(container).setName("风险控制模式").addDropdown((dropdown) => dropdown
            .addOptions({ account_risk_pct: "账户风险比例", fixed_amount: "固定风险金额", position_cap_pct: "最大仓位比例", risk_pct_and_position_cap: "风险比例 + 仓位上限" })
            .setValue(this.data.risk_control_mode)
            .onChange((value) => this.data.risk_control_mode = value));
        this.numberSetting(container, "账户风险比例（%）", this.data.risk_budget_pct, (value) => this.data.risk_budget_pct = value);
        this.numberSetting(container, "固定风险金额", this.data.risk_budget_amount, (value) => this.data.risk_budget_amount = value);
        this.numberSetting(container, "最大仓位比例（%）", this.data.position_cap_pct, (value) => this.data.position_cap_pct = value);
    }
    renderSources(container) {
        new obsidian_1.Setting(container).setName("核心交易假设").addTextArea((area) => {
            area.inputEl.rows = 6;
            area.setValue(this.data.primary_hypothesis).onChange((value) => this.data.primary_hypothesis = value);
        });
        new obsidian_1.Setting(container).setName("观点/交易失效条件").addTextArea((area) => {
            area.inputEl.rows = 4;
            area.setValue(this.data.invalidation_condition).onChange((value) => this.data.invalidation_condition = value);
        });
        new obsidian_1.Setting(container).setName("预期催化剂").setDesc("逗号或换行分隔").addTextArea((area) => {
            area.inputEl.rows = 4;
            area.setValue(this.data.expected_catalysts.join("\n")).onChange((value) => this.data.expected_catalysts = (0, utils_1.splitList)(value));
        });
        const primary = this.repository.findByLink(this.data.primary_analysis);
        if (primary) {
            const fm = this.repository.getRecord(primary).frontmatter;
            container.createDiv({ cls: "ob-context-card", text: `主分析：${fm.headline ?? primary.basename}｜${fm.stance ?? ""}｜${fm.horizon_bucket ?? ""}` });
        }
        container.createEl("p", { cls: "setting-item-description", text: "市场分析、板块分析、逐分析师对照和 signal snapshot 可由 AI 生成命令自动补入；V1 表单优先保证主分析与核心假设可回溯。" });
    }
    renderAdvanced(container) {
        new obsidian_1.Setting(container).setName("执行模型").addDropdown((dropdown) => dropdown
            .addOptions({ single_entry: "一次入场", staged_entry: "分批入场", limit_order: "限价", market_after_trigger: "触发后市价", vwap: "VWAP", custom: "自定义" })
            .setValue(this.advanced.execution_model)
            .onChange((value) => this.advanced.execution_model = value));
        new obsidian_1.Setting(container).setName("退出模型").addDropdown((dropdown) => dropdown
            .addOptions({ fixed_target: "固定目标价", staged_targets: "分批目标", trailing_stop: "移动止损", technical_exit: "技术条件退出", time_exit: "时间退出", thesis_exit: "观点失效退出", custom: "自定义" })
            .setValue(this.advanced.exit_model)
            .onChange((value) => this.advanced.exit_model = value));
        new obsidian_1.Setting(container).setName("Benchmark").addText((text) => text.setValue(this.advanced.benchmark ?? "").onChange((value) => this.advanced.benchmark = value));
        new obsidian_1.Setting(container).setName("Evaluation Policy").addText((text) => text.setValue(this.advanced.evaluation_policy ?? "").onChange((value) => this.advanced.evaluation_policy = value));
        this.numberSetting(container, "Expected MFE", this.advanced.expected_mfe, (value) => this.advanced.expected_mfe = value);
        this.numberSetting(container, "Expected MAE", this.advanced.expected_mae, (value) => this.advanced.expected_mae = value);
        const disposable = ["expected_volatility", "expected_mfe", "expected_mae", "benchmark", "evaluation_policy", "target_2"];
        container.createEl("h3", { text: "高级字段处置" });
        for (const field of disposable) {
            const row = new obsidian_1.Setting(container).setName(field);
            row.addDropdown((dropdown) => {
                const current = this.data.deferred_fields.includes(field) ? "deferred" : this.data.waived_fields.includes(field) ? "waived" : this.data.not_applicable_fields.includes(field) ? "not_applicable" : "fill";
                dropdown.addOptions({ fill: "填写/已填写", deferred: "稍后补充", waived: "主动不填", not_applicable: "不适用" }).setValue(current).onChange((value) => {
                    this.data.deferred_fields = this.data.deferred_fields.filter((item) => item !== field);
                    this.data.waived_fields = this.data.waived_fields.filter((item) => item !== field);
                    this.data.not_applicable_fields = this.data.not_applicable_fields.filter((item) => item !== field);
                    if (value === "deferred")
                        this.data.deferred_fields.push(field);
                    if (value === "waived")
                        this.data.waived_fields.push(field);
                    if (value === "not_applicable")
                        this.data.not_applicable_fields.push(field);
                });
            });
        }
        const validation = (0, trade_plan_validation_1.validateTradePlan)(this.data);
        const status = container.createDiv({ cls: `ob-validation ${validation.valid ? "is-valid" : "is-invalid"}` });
        status.createEl("strong", { text: validation.valid ? "最低可执行字段已完整" : "当前仍为待补全" });
        if (validation.missing.length)
            status.createEl("p", { text: `缺少：${validation.missing.join("、")}` });
        if (validation.warnings.length)
            status.createEl("p", { text: `提示：${validation.warnings.join("、")}` });
    }
    numberSetting(container, label, value, setter, integer = false) {
        new obsidian_1.Setting(container).setName(label).addText((text) => {
            text.inputEl.type = "number";
            if (integer)
                text.inputEl.step = "1";
            text.setValue(value == null ? "" : String(value)).onChange((next) => setter(next.trim() ? Number(next) : undefined));
        });
    }
    renderFooter() {
        const footer = this.contentEl.createDiv({ cls: "ob-modal-footer ob-wizard-footer" });
        const previous = footer.createEl("button", { text: "上一步" });
        previous.disabled = this.step === 0;
        previous.onclick = () => { if (this.step > 0) {
            this.step -= 1;
            this.render();
        } };
        footer.createEl("button", { text: "保存草稿" }).onclick = () => void this.save(false);
        if (this.step < STEP_LABELS.length - 1) {
            footer.createEl("button", { text: "下一步", cls: "mod-cta" }).onclick = () => { this.step += 1; this.render(); };
        }
        else {
            footer.createEl("button", { text: "校验并保存", cls: "mod-cta" }).onclick = () => void this.save(true);
        }
    }
    async save(validate = false) {
        const result = (0, trade_plan_validation_1.validateTradePlan)(this.data);
        if (validate && !result.valid) {
            new obsidian_1.Notice(`仍缺少：${result.missing.join("、")}`);
            return;
        }
        const stop = { mode: this.data.stop_mode, description: this.data.stop_description };
        if (this.data.stop_mode === "fixed_price")
            stop.stop_price = this.data.stop_value;
        if (this.data.stop_mode === "fixed_percentage")
            stop.stop_pct = this.data.stop_value;
        if (this.data.stop_mode === "atr")
            stop.atr_multiple = this.data.stop_value;
        if (this.data.stop_mode === "time_stop")
            stop.trading_days = this.data.stop_value;
        const record = {
            schema_version: 1,
            type: "trade.plan.snapshot",
            uid: (0, utils_1.uid)("plan"),
            trade_case: null,
            stock: this.data.stock,
            review_date: this.data.review_date,
            as_of: (0, utils_1.nowIso)(),
            plan_status: result.valid ? "planned" : "incomplete",
            priority: this.data.priority,
            direction: this.data.direction,
            holding_style: this.data.holding_style,
            strategy_family: this.data.strategy_family,
            setup: this.data.setup,
            trigger_method: "structured_condition_builder",
            trigger_groups: this.data.trigger_groups,
            entry_mode: this.data.entry_mode,
            entry_low: this.data.entry_low,
            entry_high: this.data.entry_high,
            entry_price: this.data.entry_price,
            reference_level: this.data.reference_level,
            stop_conditions: [stop],
            cancellation_conditions: this.data.cancellation_conditions,
            target_1: this.data.target_1,
            target_2: this.data.target_2,
            valid_from: this.data.valid_from,
            validity_mode: this.data.validity_mode,
            validity_trading_days: this.data.validity_trading_days,
            valid_until: this.data.valid_until,
            risk_control_mode: this.data.risk_control_mode,
            risk_budget_pct: this.data.risk_budget_pct,
            risk_budget_amount: this.data.risk_budget_amount,
            position_cap_pct: this.data.position_cap_pct,
            primary_analysis: this.data.primary_analysis,
            supporting_analyses: [], market_analyses: [], sector_analyses: [], comparison_refs: [], signal_snapshots: [],
            primary_hypothesis: this.data.primary_hypothesis,
            supporting_evidence: [],
            invalidation_condition: this.data.invalidation_condition,
            expected_catalysts: this.data.expected_catalysts,
            execution_model: this.advanced.execution_model,
            risk_model: this.data.stop_mode,
            exit_model: this.advanced.exit_model,
            method_version: this.advanced.method_version,
            signal_rule_set_version: this.advanced.signal_rule_set_version,
            expected_holding_period: this.advanced.expected_holding_period || null,
            expected_volatility: this.advanced.expected_volatility,
            expected_mfe: this.advanced.expected_mfe,
            expected_mae: this.advanced.expected_mae,
            benchmark: this.advanced.benchmark || null,
            evaluation_policy: this.advanced.evaluation_policy || null,
            evaluation_horizons: this.advanced.evaluation_horizons,
            evaluation_status: "not_scheduled",
            next_evaluation_at: null,
            deferred_fields: this.data.deferred_fields,
            waived_fields: this.data.waived_fields,
            not_applicable_fields: this.data.not_applicable_fields,
            next_completion_at: this.advanced.next_completion_at || null,
            completion_status: result.valid ? "minimum_complete" : "incomplete",
            review_status: "unreviewed",
            reviewed_at: null,
            ai_generated: this.generationMeta.ai_generated,
            generated_at: this.generationMeta.generated_at,
            model: this.generationMeta.model,
            prompt_version: this.generationMeta.prompt_version,
            input_hash: this.generationMeta.input_hash
        };
        await this.repository.writeTradePlan(record);
        this.close();
    }
}
exports.TradePlanWizardModal = TradePlanWizardModal;

},
"src/scaffold": function(module, exports, require) {
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.SCAFFOLD_FILES = void 0;
exports.SCAFFOLD_FILES = {
    "README.md": "# 0-交易复盘\n\nOB 股票复盘系统的全部业务数据都保存在本目录。插件只扫描、查询和修改本目录，不会读取或修改 Vault 中的其他业务文件夹。\n\nObsidian 插件运行文件仍按 Obsidian 规范安装在 Vault 根目录的 `.obsidian/plugins/` 中；该目录不属于业务数据。\n",
    "00-System/Bases/Analyst.base": "# 嵌入分析师实体页面时，this.file 表示当前分析师。\nfilters:\n  and:\n    - 'is_template != true'\n    - 'file.inFolder(\"0-交易复盘\")'\nviews:\n  - type: table\n    name: 今日观点\n    filters:\n      and:\n        - 'type == \"analysis.record\"'\n        - 'author_role == \"analyst\"'\n        - 'authors.contains(this.file)'\n        - 'review_date == today()'\n    order: [decision_at, scope, subject, stance, horizon_bucket, change_type, file.name]\n\n  - type: table\n    name: 全部历史观点\n    filters:\n      and:\n        - 'type == \"analysis.record\"'\n        - 'author_role == \"analyst\"'\n        - 'authors.contains(this.file)'\n    order: [decision_at, scope, subject, stance, horizon_bucket, change_type, source_item, file.name]\n\n  - type: table\n    name: 个股观点\n    filters:\n      and:\n        - 'type == \"analysis.record\"'\n        - 'authors.contains(this.file)'\n        - 'scope == \"stock\"'\n    groupBy: {property: subject, direction: ASC}\n    order: [decision_at, stance, horizon_bucket, change_type, file.name]\n\n  - type: table\n    name: 板块观点\n    filters:\n      and:\n        - 'type == \"analysis.record\"'\n        - 'authors.contains(this.file)'\n        - 'scope == \"sector\"'\n    groupBy: {property: subject, direction: ASC}\n    order: [decision_at, stance, horizon_bucket, file.name]\n\n  - type: table\n    name: 与我的观点对照\n    filters:\n      and:\n        - 'type == \"analysis.comparison\"'\n        - 'analyst == this.file'\n    order: [comparison_as_of, self_analysis, agreement_level, comparison_status, file.name]\n",
    "00-System/Bases/DailyReview.base": "# Obsidian Bases 视图蓝图；请在目标 Obsidian 版本中校验并由 UI 保存一次。\nfilters:\n  and:\n    - 'is_template != true'\n    - 'file.inFolder(\"0-交易复盘\")'\nproperties:\n  published_at: {displayName: 原始发布时间}\n  primary_author: {displayName: 分析师}\n  institution: {displayName: 机构}\n  scope: {displayName: 范围}\n  subject: {displayName: 对象}\n  stance: {displayName: 方向}\n  horizon_bucket: {displayName: 周期}\n  change_type: {displayName: 变化}\n  headline: {displayName: 一句话结论}\n  source_item: {displayName: 原始来源}\n  review_status: {displayName: 审核}\n  market: {displayName: 市场}\n  benchmark: {displayName: 指数}\n  index_return: {displayName: 涨跌幅}\n  turnover: {displayName: 成交额}\n  trend_regime: {displayName: 趋势}\n  risk_regime: {displayName: 风险状态}\n  sector: {displayName: 板块}\n  daily_return: {displayName: 当日表现}\n  rank: {displayName: 排名}\n  relative_strength: {displayName: 相对强度}\n  rotation_stage: {displayName: 轮动阶段}\n  stock: {displayName: 股票}\n  tracking_status: {displayName: 跟踪状态}\n  timeframe_1h_bias: {displayName: 小时线}\n  timeframe_1d_bias: {displayName: 日线}\n  timeframe_1w_bias: {displayName: 周线}\n  multi_timeframe_resonance: {displayName: 多周期共振}\n  next_action: {displayName: 下一步动作}\n  plan_status: {displayName: 计划状态}\n  direction: {displayName: 交易方向}\n  entry_low: {displayName: 入场下限}\n  entry_high: {displayName: 入场上限}\n  stop_price: {displayName: 止损价}\n  target_1: {displayName: 第一目标}\n  planned_r_multiple: {displayName: 计划R}\n  completion_status: {displayName: 完成度}\n\nviews:\n  - type: table\n    name: \"01-当日分析师观点\"\n    filters:\n      and:\n        - 'type == \"analysis.record\"'\n        - 'author_role == \"analyst\"'\n        - 'review_date == this.date'\n        - or:\n            - 'review_status == \"human_approved\"'\n            - 'review_status == \"human_corrected\"'\n    groupBy:\n      property: primary_author\n      direction: ASC\n    order:\n      - published_at\n      - primary_author\n      - institution\n      - scope\n      - subject\n      - stance\n      - horizon_bucket\n      - change_type\n      - headline\n      - source_item\n      - file.name\n\n  - type: table\n    name: \"01-重要观点变化\"\n    filters:\n      and:\n        - 'type == \"analysis.record\"'\n        - 'author_role == \"analyst\"'\n        - 'review_date == this.date'\n        - or:\n            - 'change_type == \"upgraded\"'\n            - 'change_type == \"downgraded\"'\n            - 'change_type == \"reversed\"'\n            - 'change_type == \"withdrawn\"'\n        - or:\n            - 'review_status == \"human_approved\"'\n            - 'review_status == \"human_corrected\"'\n    order:\n      - primary_author\n      - subject\n      - change_type\n      - stance\n      - horizon_bucket\n      - headline\n      - file.name\n\n  - type: table\n    name: \"02-大盘快照\"\n    filters:\n      and:\n        - 'type == \"market.snapshot\"'\n        - 'review_date == this.date'\n    order:\n      - market\n      - benchmark\n      - index_return\n      - turnover\n      - trend_regime\n      - risk_regime\n      - multi_timeframe_resonance\n      - headline\n      - file.name\n\n  - type: table\n    name: \"02-大盘观点\"\n    filters:\n      and:\n        - 'type == \"analysis.record\"'\n        - 'scope == \"market\"'\n        - 'review_date == this.date'\n        - or:\n            - 'review_status == \"human_approved\"'\n            - 'review_status == \"human_corrected\"'\n    order:\n      - author_role\n      - primary_author\n      - subject\n      - stance\n      - horizon_bucket\n      - headline\n      - file.name\n\n  - type: table\n    name: \"03-重点板块\"\n    filters:\n      and:\n        - 'type == \"sector.snapshot\"'\n        - 'review_date == this.date'\n        - 'tracking_status != \"inactive\"'\n    order:\n      - priority\n      - sector\n      - daily_return\n      - rank\n      - relative_strength\n      - rotation_stage\n      - multi_timeframe_resonance\n      - headline\n      - file.name\n\n  - type: table\n    name: \"04-个股跟踪\"\n    filters:\n      and:\n        - 'type == \"stock.tracking\"'\n        - 'review_date == this.date'\n        - 'tracking_status == \"active\"'\n    order:\n      - manual_order\n      - stock\n      - unique_analyst_count\n      - timeframe_1h_bias\n      - timeframe_1d_bias\n      - timeframe_1w_bias\n      - multi_timeframe_resonance\n      - latest_self_analysis\n      - active_analyst_views\n      - latest_comparisons\n      - next_action\n      - file.name\n\n  - type: table\n    name: \"05-我的交易计划\"\n    filters:\n      and:\n        - 'type == \"trade.plan.snapshot\"'\n        - 'review_date == this.date'\n    order:\n      - priority\n      - stock\n      - direction\n      - plan_status\n      - completion_status\n      - entry_low\n      - entry_high\n      - stop_price\n      - target_1\n      - planned_r_multiple\n      - primary_analysis\n      - review_status\n      - file.name\n\n  - type: table\n    name: \"06-待验证与待处理\"\n    filters:\n      or:\n        - and:\n            - 'review_status == \"unreviewed\"'\n        - and:\n            - 'type == \"analysis.comparison\"'\n            - 'comparison_status == \"stale\"'\n        - and:\n            - 'type == \"trade.plan.snapshot\"'\n            - 'completion_status == \"incomplete\"'\n        - and:\n            - 'type == \"evaluation.record\"'\n            - 'thesis_verdict == \"unresolved\"'\n    order:\n      - review_date\n      - type\n      - file.name\n",
    "00-System/Bases/ReviewQueue.base": "filters:\n  and:\n    - 'is_template != true'\n    - 'file.inFolder(\"0-交易复盘\")'\nviews:\n  - type: table\n    name: AI 已审待人工处理\n    filters:\n      and:\n        - 'review_status == \"ai_reviewed\"'\n    order: [type, review_date, created_at, file.name]\n\n  - type: table\n    name: 新概念待批准\n    filters:\n      and:\n        - 'type == \"classification.candidate\"'\n        - 'review_status != \"human_approved\"'\n        - 'review_status != \"human_corrected\"'\n        - 'review_status != \"human_rejected\"'\n    order: [candidate_name, suggested_type, ai_confidence, source_analysis, file.name]\n\n  - type: table\n    name: 对照已过期\n    filters:\n      and:\n        - 'type == \"analysis.comparison\"'\n        - 'comparison_status == \"stale\"'\n    order: [comparison_as_of, analyst, self_analysis, file.name]\n\n  - type: table\n    name: 交易计划待补全\n    filters:\n      and:\n        - 'type == \"trade.plan.snapshot\"'\n        - 'completion_status == \"incomplete\"'\n    order: [next_completion_at, review_date, stock, plan_status, deferred_fields, file.name]\n\n  - type: table\n    name: 到期评估\n    filters:\n      and:\n        - 'type == \"trade.plan.snapshot\"'\n        - 'next_evaluation_at <= now()'\n        - 'evaluation_status != \"completed\"'\n    order: [next_evaluation_at, stock, evaluation_policy, file.name]\n",
    "00-System/Bases/Stock.base": "# 嵌入股票实体页面时，this.file 表示当前股票。\nfilters:\n  and:\n    - 'is_template != true'\n    - 'file.inFolder(\"0-交易复盘\")'\nviews:\n  - type: table\n    name: 当前有效观点\n    filters:\n      and:\n        - 'type == \"analysis.record\"'\n        - 'subject == this.file'\n        - 'is_current == true'\n    order: [author_role, primary_author, stance, horizon_bucket, decision_at, file.name]\n\n  - type: table\n    name: 历史分析师观点\n    filters:\n      and:\n        - 'type == \"analysis.record\"'\n        - 'author_role == \"analyst\"'\n        - 'subject == this.file'\n    order: [decision_at, primary_author, institution, stance, horizon_bucket, change_type, source_item, file.name]\n\n  - type: table\n    name: 我的历史观点\n    filters:\n      and:\n        - 'type == \"analysis.record\"'\n        - 'author_role == \"self\"'\n        - 'subject == this.file'\n    order: [decision_at, stance, horizon_bucket, change_type, supersedes, latest_viewpoint, file.name]\n\n  - type: table\n    name: 每日跟踪\n    filters:\n      and:\n        - 'type == \"stock.tracking\"'\n        - 'stock == this.file'\n    order: [review_date, timeframe_1h_bias, timeframe_1d_bias, timeframe_1w_bias, multi_timeframe_resonance, next_action, file.name]\n\n  - type: table\n    name: 信号历史\n    filters:\n      and:\n        - 'type == \"signal.snapshot\"'\n        - 'subject == this.file'\n    order: [as_of, timeframe, timeframe_bias, timeframe_score, rsi14_value, file.name]\n\n  - type: table\n    name: 观点对照\n    filters:\n      and:\n        - 'type == \"analysis.comparison\"'\n        - 'self_analysis.asFile().properties.subject == this.file'\n    order: [comparison_as_of, analyst, agreement_level, comparison_status, file.name]\n\n  - type: table\n    name: 交易计划\n    filters:\n      and:\n        - 'type == \"trade.plan.snapshot\"'\n        - 'stock == this.file'\n    order: [review_date, direction, plan_status, completion_status, planned_r_multiple, file.name]\n",
    "00-System/Templates/T-交易计划.md": "---\nis_template: true\ntype: trade.plan.snapshot\nuid: \"{{uid}}\"\nschema_version: \"1.0.0\"\ntrade_case: \"{{trade_case}}\"\nstock: \"{{stock}}\"\nreview_date: \"{{review_date}}\"\nas_of: \"{{as_of}}\"\nplan_status: draft\ncompletion_status: incomplete\npriority:\ndirection: \"{{direction}}\"\nprimary_analysis: \"{{primary_analysis}}\"\nsupporting_analyses: []\nmarket_analyses: []\nsector_analyses: []\ncomparison_refs: []\nsignal_snapshots: []\nprimary_hypothesis: \"\"\nsupporting_evidence: []\ninvalidation_condition: \"\"\nexpected_catalysts: []\nholding_style:\nstrategy_family:\nsetup:\ntrigger_method:\nexecution_model:\nrisk_model:\nexit_model:\nmethod_version:\nsignal_rule_set_version: technical-signals-v1\nentry_mode:\nentry_low:\nentry_high:\nentry_price:\nreference_level:\nentry_offset_pct_low:\nentry_offset_pct_high:\nstop_price:\nstop_pct:\nstop_atr_multiple:\ntime_stop_trading_days:\ntarget_1:\ntarget_2:\nvalid_from: \"{{now}}\"\nvalidity_mode:\nvalidity_trading_days:\nvalid_until:\nvalidity_event:\nrisk_control_mode:\nrisk_budget_pct:\nrisk_budget_amount:\nposition_cap_pct:\nposition_size:\nplanned_r_multiple:\nexpected_holding_period:\nexpected_volatility:\nexpected_mfe:\nexpected_mae:\nbenchmark:\nevaluation_policy:\nevaluation_horizons:\n  - 1d\n  - 5d\n  - 20d\n  - 60d\nevaluation_status: not_scheduled\nnext_evaluation_at:\ndeferred_fields: []\nwaived_fields: []\nnot_applicable_fields: []\nnext_completion_at:\nai_generated: false\nreview_status: unreviewed\nreviewed_at:\n---\n\n# {{stock}}｜{{review_date}} 交易计划\n\n## 核心交易假设\n\n\n## 触发条件\n\n```trade-conditions\n{\n  \"logic\": \"all\",\n  \"groups\": []\n}\n```\n\n## 入场计划\n\n- 入场方式：\n- 入场区域：\n\n## 止损或风险退出\n\n```trade-stop-conditions\n{\n  \"logic\": \"all\",\n  \"groups\": []\n}\n```\n\n## 取消条件\n\n```trade-cancellation-conditions\n{\n  \"logic\": \"any\",\n  \"groups\": []\n}\n```\n\n## 目标与退出\n\n- 第一目标：\n- 第二目标：\n- 退出模型：\n\n## 风险与仓位\n\n- 风险额度：\n- 仓位上限：\n- 计划 R：\n\n## 来源与证据\n\n- 主来源分析：\n- 大盘分析：\n- 板块分析：\n- 逐分析师对照：\n- 信号快照：\n\n## 待补全字段\n\n- 稍后补充：\n- 主动不填：\n- 不适用：\n",
    "00-System/Templates/T-每日复盘.md": "---\nis_template: true\ntype: review.daily\ndate: \"{{date}}\"\nmarket: \"[[0-交易复盘/10-Entities/Markets/A股|A股]]\"\nreview_status: open\nopened_at: \"{{now}}\"\nlast_refreshed_at:\nclosed_at:\nai_synthesis_status: not_generated\nai_synthesis_input_hash:\nai_synthesis_version:\nai_synthesis_generated_at:\nai_synthesis_approved_at:\npending_revision_draft: false\n---\n\n# {{date}} 每日复盘\n\n## 〇、今日总览\n\n### AI 摘要草稿\n\n> 只读取已经通过人工审核的观点、市场/板块/个股快照、对照和交易计划。\n\n### 市场主线\n\n- 待补充\n\n### 主要风险\n\n- 待补充\n\n### 关键观点分歧\n\n- 待补充\n\n### 今日行动重点\n\n- 待补充\n\n## 一、当日各个分析师的观点\n\n![[0-交易复盘/00-System/Bases/DailyReview.base#01-当日分析师观点]]\n\n### 重要观点变化\n\n![[0-交易复盘/00-System/Bases/DailyReview.base#01-重要观点变化]]\n\n## 二、大盘情况\n\n![[0-交易复盘/00-System/Bases/DailyReview.base#02-大盘快照]]\n\n![[0-交易复盘/00-System/Bases/DailyReview.base#02-大盘观点]]\n\n## 三、板块情况\n\n![[0-交易复盘/00-System/Bases/DailyReview.base#03-重点板块]]\n\n## 四、个股跟踪\n\n![[0-交易复盘/00-System/Bases/DailyReview.base#04-个股跟踪]]\n\n### 日线 RSI 双栏图\n\n> 由个股跟踪模块按选中股票展开，或跳转到个股详情页查看小时、日、周三周期图。\n\n## 五、我的交易计划\n\n![[0-交易复盘/00-System/Bases/DailyReview.base#05-我的交易计划]]\n\n## 六、待验证与待处理\n\n![[0-交易复盘/00-System/Bases/DailyReview.base#06-待验证与待处理]]\n\n## 七、我的复盘结论\n\n### 今天判断正确的部分\n\n- 待补充\n\n### 判断存疑或需要修正的部分\n\n- 待补充\n\n### 计划与执行偏差\n\n- 待补充\n\n### 明日重点\n\n- 待补充\n",
    "00-System/README.md": "# OB 股票复盘系统\n\n本系统的全部业务文件固定存放在 Vault 的 `0-交易复盘/` 下。插件只扫描、查询和修改该目录，不会操作 Vault 中的其他文件夹。\n\n- `Bases/`：每日、个股、分析师与审核队列视图。\n- `Templates/`：每日复盘和交易计划模板。\n- 业务记录位于同一根目录下的 `10-Entities`、`20-Sources`、`30-Analysis`、`40-Market`、`50-Trading` 与 `60-ReviewQueue`。\n",
};

},
"src/service-client": function(module, exports, require) {
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.StockReviewServiceClient = void 0;
const obsidian_1 = require("obsidian");
class StockReviewServiceClient {
    settings;
    constructor(settings) {
        this.settings = settings;
    }
    async request(path, method, payload) {
        const settings = this.settings();
        const base = settings.serviceUrl.replace(/\/$/, "");
        const headers = { "Content-Type": "application/json" };
        if (settings.apiToken)
            headers.Authorization = `Bearer ${settings.apiToken}`;
        const response = await (0, obsidian_1.requestUrl)({
            url: `${base}${path}`,
            method,
            headers,
            body: payload === undefined ? undefined : JSON.stringify(payload),
            throw: false
        });
        if (response.status < 200 || response.status >= 300) {
            const detail = typeof response.json === "object" ? JSON.stringify(response.json) : response.text;
            throw new Error(`Service request failed (${response.status}): ${detail}`);
        }
        return response.json;
    }
    health() {
        return this.request("/health", "GET");
    }
    splitViewpoints(payload) {
        return this.request("/v1/viewpoints/split", "POST", payload);
    }
    reviewViewpoint(payload) {
        return this.request("/v1/viewpoints/review", "POST", payload);
    }
    compareAnalyses(payload) {
        return this.request("/v1/analyses/compare", "POST", payload);
    }
    generateTradePlan(payload) {
        return this.request("/v1/trades/generate", "POST", payload);
    }
    synthesizeDaily(payload) {
        return this.request("/v1/daily/synthesize", "POST", payload);
    }
    calculateSignal(payload) {
        return this.request("/v1/signals/calculate", "POST", payload);
    }
    calculateResonance(payload) {
        return this.request("/v1/signals/resonance", "POST", payload);
    }
    calculateSignalsFromCsv(payload) {
        return this.request("/v1/signals/calculate-from-csv", "POST", payload);
    }
    logFeedback(payload) {
        return this.request("/v1/feedback", "POST", payload);
    }
}
exports.StockReviewServiceClient = StockReviewServiceClient;

},
"src/settings": function(module, exports, require) {
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.OBStockReviewSettingTab = void 0;
const obsidian_1 = require("obsidian");
const constants_1 = require("./constants");
class OBStockReviewSettingTab extends obsidian_1.PluginSettingTab {
    plugin;
    constructor(app, plugin) {
        super(app, plugin);
        this.plugin = plugin;
    }
    display() {
        const { containerEl } = this;
        containerEl.empty();
        containerEl.createEl("h2", { text: "OB Stock Review 设置" });
        new obsidian_1.Setting(containerEl)
            .setName("固定数据根目录")
            .setDesc(`插件生成、查询和修改的全部业务文件都限制在 ${constants_1.MANAGED_ROOT_FOLDER}/；不会扫描或修改 Vault 中的其他文件夹。`)
            .addText((text) => {
            text.setValue(constants_1.MANAGED_ROOT_FOLDER);
            text.setDisabled(true);
        });
        new obsidian_1.Setting(containerEl)
            .setName("外部服务地址")
            .setDesc("本地 FastAPI 服务，默认 http://127.0.0.1:8765")
            .addText((text) => text
            .setPlaceholder("http://127.0.0.1:8765")
            .setValue(this.plugin.settings.serviceUrl)
            .onChange(async (value) => {
            this.plugin.settings.serviceUrl = value.trim();
            await this.plugin.saveSettings();
        }));
        new obsidian_1.Setting(containerEl)
            .setName("API Token")
            .setDesc("服务启用 OBSR_API_TOKEN 后填写；插件本地数据中会保存该值。")
            .addText((text) => {
            text.inputEl.type = "password";
            text.setValue(this.plugin.settings.apiToken).onChange(async (value) => {
                this.plugin.settings.apiToken = value;
                await this.plugin.saveSettings();
            });
        });
        new obsidian_1.Setting(containerEl)
            .setName("测试服务连接")
            .addButton((button) => button.setButtonText("连接测试").onClick(async () => {
            button.setDisabled(true);
            try {
                const result = await this.plugin.service.health();
                button.setButtonText(`已连接：${result.ai_provider} / ${result.version}`);
            }
            catch (error) {
                button.setButtonText(`失败：${error instanceof Error ? error.message : String(error)}`);
            }
            finally {
                window.setTimeout(() => button.setDisabled(false), 800);
            }
        }));
        new obsidian_1.Setting(containerEl)
            .setName("默认市场")
            .addText((text) => text.setValue(this.plugin.settings.defaultMarket).onChange(async (value) => {
            this.plugin.settings.defaultMarket = value.trim();
            await this.plugin.saveSettings();
        }));
        containerEl.createEl("h3", { text: "交易风险默认值" });
        new obsidian_1.Setting(containerEl)
            .setName("默认风险控制模式")
            .addDropdown((dropdown) => dropdown
            .addOptions({
            account_risk_pct: "账户风险比例",
            fixed_amount: "固定风险金额",
            position_cap_pct: "最大仓位比例",
            risk_pct_and_position_cap: "风险比例 + 仓位上限"
        })
            .setValue(this.plugin.settings.defaultRiskControlMode)
            .onChange(async (value) => {
            this.plugin.settings.defaultRiskControlMode = value;
            await this.plugin.saveSettings();
        }));
        new obsidian_1.Setting(containerEl)
            .setName("默认账户风险比例（%）")
            .addText((text) => text
            .setPlaceholder("例如 0.5")
            .setValue(this.plugin.settings.defaultRiskBudgetPct?.toString() ?? "")
            .onChange(async (value) => {
            this.plugin.settings.defaultRiskBudgetPct = value.trim() ? Number(value) : null;
            await this.plugin.saveSettings();
        }));
        new obsidian_1.Setting(containerEl)
            .setName("默认最大仓位（%）")
            .addText((text) => text
            .setPlaceholder("例如 10")
            .setValue(this.plugin.settings.defaultPositionCapPct?.toString() ?? "")
            .onChange(async (value) => {
            this.plugin.settings.defaultPositionCapPct = value.trim() ? Number(value) : null;
            await this.plugin.saveSettings();
        }));
        containerEl.createEl("h3", { text: "行情 CSV" });
        new obsidian_1.Setting(containerEl)
            .setName("CSV 路径模板")
            .setDesc("供信号计算表单预填；可使用 {symbol} 和 {timeframe}，例如 /data/{symbol}-{timeframe}.csv")
            .addText((text) => text
            .setPlaceholder("/data/{symbol}-{timeframe}.csv")
            .setValue(this.plugin.settings.marketCsvTemplate)
            .onChange(async (value) => {
            this.plugin.settings.marketCsvTemplate = value.trim();
            await this.plugin.saveSettings();
        }));
        containerEl.createEl("h3", { text: "文件夹" });
        for (const [key, value] of Object.entries(this.plugin.settings.folders)) {
            new obsidian_1.Setting(containerEl)
                .setName(key)
                .setDesc(`相对于 ${constants_1.MANAGED_ROOT_FOLDER}/ 的子目录；不允许使用绝对路径或 ..。`)
                .addText((text) => text.setValue(value).onChange(async (next) => {
                const normalized = next.trim().replaceAll("\\", "/").replace(/^\/+|\/+$/g, "");
                if (!normalized || normalized.split("/").includes("..")) {
                    new obsidian_1.Notice(`无效路径：必须位于 ${constants_1.MANAGED_ROOT_FOLDER}/ 内`);
                    text.setValue(value);
                    return;
                }
                this.plugin.settings.folders[key] = normalized.startsWith(`${constants_1.MANAGED_ROOT_FOLDER}/`)
                    ? normalized.slice(constants_1.MANAGED_ROOT_FOLDER.length + 1)
                    : normalized;
                await this.plugin.saveSettings();
            }));
        }
    }
}
exports.OBStockReviewSettingTab = OBStockReviewSettingTab;

},
"src/types": function(module, exports, require) {
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });

},
"src/vault-repository": function(module, exports, require) {
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.VaultRepository = void 0;
const obsidian_1 = require("obsidian");
const constants_1 = require("./constants");
const utils_1 = require("./lib/utils");
function clean(value) {
    if (value === undefined)
        return null;
    if (Array.isArray(value))
        return value.map(clean);
    if (value && typeof value === "object") {
        return Object.fromEntries(Object.entries(value).filter(([, item]) => item !== undefined).map(([key, item]) => [key, clean(item)]));
    }
    return value;
}
class VaultRepository {
    app;
    settings;
    constructor(app, settings) {
        this.app = app;
        this.settings = settings;
    }
    getRootFolder() {
        return constants_1.MANAGED_ROOT_FOLDER;
    }
    cleanRelativePath(path) {
        const raw = path.replaceAll("\\", "/").trim().replace(/^\/+|\/+$/g, "");
        const parts = raw.split("/").filter((part) => part && part !== ".");
        if (parts.includes(".."))
            throw new Error(`路径不能离开 ${constants_1.MANAGED_ROOT_FOLDER}`);
        if (parts[0] === constants_1.MANAGED_ROOT_FOLDER)
            parts.shift();
        return parts.join("/");
    }
    managedPath(path = "") {
        const relative = this.cleanRelativePath(path);
        return (0, obsidian_1.normalizePath)(relative ? `${constants_1.MANAGED_ROOT_FOLDER}/${relative}` : constants_1.MANAGED_ROOT_FOLDER);
    }
    isManagedPath(path) {
        const normalized = (0, obsidian_1.normalizePath)(path);
        return normalized === constants_1.MANAGED_ROOT_FOLDER || normalized.startsWith(`${constants_1.MANAGED_ROOT_FOLDER}/`);
    }
    isManagedFile(file) {
        return this.isManagedPath(file.path);
    }
    managedMarkdownFiles() {
        return this.app.vault.getMarkdownFiles().filter((file) => this.isManagedFile(file));
    }
    linkForFile(file, alias = file.basename) {
        if (!this.isManagedFile(file))
            throw new Error(`拒绝链接 ${constants_1.MANAGED_ROOT_FOLDER} 之外的文件`);
        const target = file.path.replace(/\.md$/, "");
        return `[[${target}|${alias}]]`;
    }
    linkForManagedPath(path, alias) {
        const target = this.managedPath(path).replace(/\.md$/, "");
        const display = alias ?? target.split("/").at(-1) ?? target;
        return `[[${target}|${display}]]`;
    }
    findByBasename(basename, type) {
        return this.managedMarkdownFiles().find((file) => {
            if (file.basename !== basename)
                return false;
            if (!type)
                return true;
            return this.getRecord(file).frontmatter.type === type;
        }) ?? null;
    }
    getAbsoluteVaultPath() {
        const adapter = this.app.vault.adapter;
        return adapter instanceof obsidian_1.FileSystemAdapter ? adapter.getBasePath() : null;
    }
    getAbsoluteManagedRootPath() {
        const vault = this.getAbsoluteVaultPath();
        return vault ? (0, obsidian_1.normalizePath)(`${vault}/${constants_1.MANAGED_ROOT_FOLDER}`) : null;
    }
    getAbsoluteManagedPath(path) {
        const vault = this.getAbsoluteVaultPath();
        return vault ? (0, obsidian_1.normalizePath)(`${vault}/${this.managedPath(path)}`) : null;
    }
    async ensureFolder(path) {
        const normalized = this.managedPath(path);
        const existing = this.app.vault.getAbstractFileByPath(normalized);
        if (existing instanceof obsidian_1.TFolder)
            return;
        const parts = normalized.split("/");
        let current = "";
        for (const part of parts) {
            current = current ? `${current}/${part}` : part;
            if (!this.app.vault.getAbstractFileByPath(current)) {
                await this.app.vault.createFolder(current);
            }
        }
    }
    frontmatterText(frontmatter) {
        const data = clean(frontmatter);
        return Object.entries(data).map(([key, value]) => `${key}: ${this.yamlScalar(value)}`).join("\n");
    }
    yamlScalar(value) {
        if (value === null || value === undefined)
            return "null";
        if (typeof value === "number" || typeof value === "boolean")
            return String(value);
        // JSON flow collections and JSON strings are valid YAML 1.2. Quoting all
        // strings prevents dates, stock codes and enum values from being coerced.
        return JSON.stringify(value);
    }
    async createNote(folder, filename, frontmatter, body, open = true) {
        await this.ensureFolder(folder);
        const base = (0, utils_1.sanitizeFilename)(filename);
        let path = this.managedPath(`${folder}/${base}.md`);
        let index = 2;
        while (this.app.vault.getAbstractFileByPath(path)) {
            path = this.managedPath(`${folder}/${base}-${index}.md`);
            index += 1;
        }
        const content = `---\n${this.frontmatterText(frontmatter)}\n---\n\n${body.trim()}\n`;
        const file = await this.app.vault.create(path, content);
        if (open)
            await this.app.workspace.getLeaf(false).openFile(file);
        return file;
    }
    async ensureTextFile(path, content) {
        const normalized = this.managedPath(path);
        const existing = this.app.vault.getAbstractFileByPath(normalized);
        if (existing instanceof obsidian_1.TFile)
            return existing;
        const slash = normalized.lastIndexOf("/");
        if (slash > 0)
            await this.ensureFolder(normalized.slice(0, slash));
        return this.app.vault.create(normalized, content.endsWith("\n") ? content : `${content}\n`);
    }
    async updateFrontmatter(file, updates) {
        if (!this.isManagedFile(file))
            throw new Error(`拒绝修改 ${constants_1.MANAGED_ROOT_FOLDER} 之外的文件`);
        await this.app.fileManager.processFrontMatter(file, (frontmatter) => {
            for (const [key, value] of Object.entries(updates)) {
                if (value === undefined)
                    delete frontmatter[key];
                else
                    frontmatter[key] = clean(value);
            }
        });
    }
    getRecord(file) {
        if (!this.isManagedFile(file))
            throw new Error(`拒绝读取 ${constants_1.MANAGED_ROOT_FOLDER} 之外的文件`);
        return {
            file,
            frontmatter: { ...(this.app.metadataCache.getFileCache(file)?.frontmatter ?? {}) }
        };
    }
    listByType(type) {
        return this.managedMarkdownFiles()
            .filter((file) => !file.path.startsWith(`${constants_1.MANAGED_ROOT_FOLDER}/00-System/Templates/`))
            .map((file) => this.getRecord(file))
            .filter((record) => record.frontmatter.is_template !== true && record.frontmatter.type === type);
    }
    listByDate(type, reviewDate) {
        return this.listByType(type).filter((record) => String(record.frontmatter.review_date ?? record.frontmatter.date ?? "") === reviewDate);
    }
    findByUid(value) {
        return this.managedMarkdownFiles()
            .map((file) => this.getRecord(file))
            .find((record) => record.frontmatter.uid === value) ?? null;
    }
    findByLink(value) {
        const target = (0, obsidian_1.normalizePath)((0, utils_1.linkTarget)(value).replace(/\.md$/, ""));
        if (!target)
            return null;
        if (target.includes("/") && !this.isManagedPath(target))
            return null;
        if (this.isManagedPath(target)) {
            const direct = this.app.vault.getAbstractFileByPath((0, obsidian_1.normalizePath)(`${target}.md`));
            if (direct instanceof obsidian_1.TFile && this.isManagedFile(direct))
                return direct;
        }
        // Bare links are resolved only by basename inside the managed root. We do
        // not ask Obsidian to resolve them globally because another Vault project
        // may contain a note with the same name.
        const basename = (0, utils_1.linkBasename)(value);
        return this.managedMarkdownFiles().find((file) => file.basename === basename) ?? null;
    }
    async openRecord(record) {
        await this.app.workspace.getLeaf(false).openFile(record.file);
    }
    async createDailyReview(reviewDate = (0, utils_1.today)()) {
        const existing = this.listByType("review.daily").find((record) => String(record.frontmatter.date) === reviewDate);
        if (existing) {
            await this.openRecord(existing);
            return existing.file;
        }
        const marketName = this.settings().defaultMarket || "A股";
        const marketFile = this.findByBasename(marketName, "entity.market");
        const frontmatter = {
            schema_version: 1,
            type: "review.daily",
            date: reviewDate,
            market: marketFile
                ? this.linkForFile(marketFile, marketName)
                : this.linkForManagedPath(`${this.settings().folders.markets}/${(0, utils_1.sanitizeFilename)(marketName)}.md`, marketName),
            review_status: "open",
            opened_at: (0, utils_1.nowIso)(),
            ai_synthesis_status: "not_generated",
            ai_synthesis_input_hash: null,
            ai_synthesis_generated_at: null,
            ai_synthesis_approved_at: null,
            closed_at: null
        };
        const body = `# ${reviewDate} 每日复盘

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
`;
        return this.createNote(this.settings().folders.daily, reviewDate, frontmatter, body);
    }
    async replaceAiSummary(file, markdown, metadata) {
        if (!this.isManagedFile(file))
            throw new Error(`拒绝修改 ${constants_1.MANAGED_ROOT_FOLDER} 之外的文件`);
        const content = await this.app.vault.read(file);
        const start = "<!-- OB-AI-SUMMARY:START -->";
        const end = "<!-- OB-AI-SUMMARY:END -->";
        const startIndex = content.indexOf(start);
        const endIndex = content.indexOf(end);
        const block = `${start}\n${markdown.trim()}\n${end}`;
        let updated = content;
        if (startIndex >= 0 && endIndex > startIndex) {
            updated = content.slice(0, startIndex) + block + content.slice(endIndex + end.length);
        }
        else {
            updated = `${block}\n\n${content}`;
        }
        await this.app.vault.modify(file, updated);
        await this.updateFrontmatter(file, metadata);
    }
    async ensureEntity(folder, filename, frontmatter) {
        await this.ensureFolder(folder);
        const path = this.managedPath(`${folder}/${(0, utils_1.sanitizeFilename)(filename)}.md`);
        const existing = this.app.vault.getAbstractFileByPath(path);
        if (existing instanceof obsidian_1.TFile)
            return existing;
        return this.createNote(folder, filename, frontmatter, `# ${filename}`, false);
    }
    async createSelfAnalysis(data, body) {
        const recordUid = data.uid ?? (0, utils_1.uid)("ana");
        const chain = data.viewpoint_chain_id ?? (0, utils_1.uid)("chain");
        const reviewDate = data.review_date ?? (0, utils_1.today)();
        const selfFile = await this.ensureEntity(this.settings().folders.analysts, "我", {
            type: "entity.analyst", analyst_name: "我", author_role: "self", created_at: (0, utils_1.nowIso)(), updated_at: (0, utils_1.nowIso)()
        });
        const subjectFile = this.findByLink(String(data.subject ?? ""));
        if (!subjectFile)
            throw new Error(`分析对象必须选择 ${constants_1.MANAGED_ROOT_FOLDER}/ 内已经存在的实体`);
        const classificationLinks = (data.classifications ?? []).flatMap((value) => {
            const file = this.findByLink(value) ?? this.findByBasename((0, utils_1.linkBasename)(value), "classification.entity");
            return file ? [this.linkForFile(file)] : [];
        });
        const frontmatter = {
            schema_version: 1,
            type: "analysis.record",
            uid: recordUid,
            viewpoint_chain_id: chain,
            author_role: "self",
            primary_author: this.linkForFile(selfFile, "我"),
            authors: [this.linkForFile(selfFile, "我")],
            institution: null,
            scope: data.scope ?? "stock",
            subject: this.linkForFile(subjectFile),
            classifications: classificationLinks,
            source_item: null,
            source_message_ids: [],
            published_at: null,
            decision_at: data.decision_at ?? (0, utils_1.nowIso)(),
            as_of: data.as_of ?? (0, utils_1.nowIso)(),
            ingested_at: (0, utils_1.nowIso)(),
            review_date: reviewDate,
            stance: data.stance ?? "unclear",
            horizon_bucket: data.horizon_bucket ?? "unclear",
            change_type: data.change_type ?? "new",
            confidence: data.confidence ?? 3,
            headline: data.headline,
            analysis_domains: data.analysis_domains ?? [],
            technical_lenses: data.technical_lenses ?? [],
            supersedes: data.supersedes ?? null,
            superseded_by: null,
            latest_viewpoint: null,
            is_current: true,
            benchmark: data.benchmark ?? null,
            evaluation_policy: data.evaluation_policy ?? null,
            evaluation_horizons: data.evaluation_horizons ?? ["1d", "5d", "20d", "60d"],
            review_status: data.review_status ?? "human_approved",
            reviewed_at: data.reviewed_at ?? (0, utils_1.nowIso)(),
            created_at: (0, utils_1.nowIso)(),
            updated_at: (0, utils_1.nowIso)()
        };
        const filename = `${reviewDate} ${(0, utils_1.linkBasename)(frontmatter.subject)} ${data.headline}`;
        const file = await this.createNote(this.settings().folders.selfAnalysis, filename, frontmatter, body);
        await this.updateFrontmatter(file, { latest_viewpoint: this.linkForFile(file) });
        return file;
    }
    async approveCandidate(candidateFile, corrected = {}) {
        const candidate = { ...this.getRecord(candidateFile).frontmatter, ...corrected };
        const authorName = String(candidate.author_name ?? "未知分析师");
        const analystFilename = `分析师-${authorName}`;
        const analystFile = await this.ensureEntity(this.settings().folders.analysts, analystFilename, {
            type: "entity.analyst",
            analyst_name: authorName,
            created_at: (0, utils_1.nowIso)(),
            updated_at: (0, utils_1.nowIso)()
        });
        const resolution = (0, utils_1.resolveSubjectCandidates)(candidate.subjects ?? [candidate.subject], String(candidate.scope ?? "stock"));
        let subjectLink = this.linkForManagedPath(`${this.settings().folders.classifications}/${(0, utils_1.sanitizeFilename)(resolution.filename)}.md`, resolution.displayName);
        if (String(candidate.scope ?? "stock") === "stock") {
            const stockFile = await this.ensureEntity(this.settings().folders.stocks, resolution.filename, {
                type: "entity.stock",
                uid: (0, utils_1.uid)("stock"),
                stock_name: resolution.displayName,
                stock_code: resolution.stockCode ?? null,
                tracking_status: "inactive",
                unique_analyst_count: 0,
                created_at: (0, utils_1.nowIso)(),
                updated_at: (0, utils_1.nowIso)()
            });
            subjectLink = this.linkForFile(stockFile, resolution.displayName);
        }
        else if (String(candidate.scope ?? "stock") === "market") {
            const marketFile = await this.ensureEntity(this.settings().folders.markets, resolution.filename, {
                type: "entity.market", market_name: resolution.displayName, created_at: (0, utils_1.nowIso)(), updated_at: (0, utils_1.nowIso)()
            });
            subjectLink = this.linkForFile(marketFile, resolution.displayName);
        }
        else {
            const classificationFile = this.findByBasename(resolution.filename, "classification.entity");
            if (classificationFile)
                subjectLink = this.linkForFile(classificationFile, resolution.displayName);
        }
        const subjectName = resolution.displayName;
        const source = this.findByUid(String(candidate.source_item_id ?? ""));
        const recordUid = (0, utils_1.uid)("ana");
        const reviewDate = String(candidate.review_date ?? (0, utils_1.today)());
        const classifications = [];
        for (const item of Array.isArray(candidate.classifications) ? candidate.classifications : []) {
            const name = String(item?.display_name ?? item?.raw_text ?? item);
            if (!name)
                continue;
            const existing = this.findByBasename(name, "classification.entity");
            if (existing)
                classifications.push(this.linkForFile(existing, name));
            else {
                await this.createClassificationCandidate(name, candidateFile, item);
            }
        }
        let institutionLink = null;
        if (candidate.institution) {
            const name = String(candidate.institution);
            const institutionFile = await this.ensureEntity(this.settings().folders.institutions, name, {
                type: "entity.institution", institution_name: name, created_at: (0, utils_1.nowIso)(), updated_at: (0, utils_1.nowIso)()
            });
            institutionLink = this.linkForFile(institutionFile, name);
        }
        const frontmatter = {
            schema_version: 1,
            type: "analysis.record",
            uid: recordUid,
            viewpoint_chain_id: (0, utils_1.uid)("chain"),
            author_role: "analyst",
            primary_author: this.linkForFile(analystFile, authorName),
            authors: [this.linkForFile(analystFile, authorName)],
            institution: institutionLink,
            scope: candidate.scope ?? "stock",
            subject: subjectLink,
            classifications,
            source_item: source ? this.linkForFile(source.file) : null,
            source_message_ids: candidate.evidence_message_ids ?? [],
            published_at: candidate.published_at ?? null,
            decision_at: candidate.decision_at ?? candidate.generated_at ?? (0, utils_1.nowIso)(),
            as_of: candidate.as_of ?? candidate.generated_at ?? (0, utils_1.nowIso)(),
            ingested_at: candidate.generated_at ?? (0, utils_1.nowIso)(),
            review_date: reviewDate,
            stance: candidate.stance ?? "unclear",
            horizon_bucket: candidate.horizon_bucket ?? "unclear",
            change_type: candidate.change_type ?? "new",
            confidence: Math.max(1, Math.min(5, Math.round(Number(candidate.confidence ?? 0.6) * 5))),
            headline: candidate.headline,
            analysis_domains: candidate.analysis_domains ?? [],
            technical_lenses: candidate.technical_lenses ?? [],
            supersedes: null,
            superseded_by: null,
            latest_viewpoint: null,
            is_current: true,
            benchmark: null,
            evaluation_policy: null,
            evaluation_horizons: ["1d", "5d", "20d", "60d"],
            review_status: Object.keys(corrected).length ? "human_corrected" : "human_approved",
            reviewed_at: (0, utils_1.nowIso)(),
            created_at: (0, utils_1.nowIso)(),
            updated_at: (0, utils_1.nowIso)()
        };
        const claims = Array.isArray(candidate.claims) ? candidate.claims : [];
        const body = `# ${candidate.headline}

## 观点摘要

${candidate.headline}

## 核心论点

${claims.length ? claims.map((claim) => `- ${claim.summary ?? claim}`).join("\n") : "- 待补充"}

## 催化剂

${(candidate.catalysts ?? []).map((item) => `- ${item}`).join("\n") || "- 无明确提取"}

## 风险

${(candidate.risks ?? []).map((item) => `- ${item}`).join("\n") || "- 无明确提取"}

## 失效条件

${(candidate.invalidation_conditions ?? []).map((item) => `- ${item}`).join("\n") || "- 无明确提取"}

## 原始证据

${(candidate.evidence_message_ids ?? []).map((item) => `- ${item}`).join("\n")}
`;
        const file = await this.createNote(this.settings().folders.analystAnalysis, `${reviewDate} ${authorName} ${subjectName} ${candidate.headline}`, frontmatter, body);
        await this.updateFrontmatter(file, { latest_viewpoint: this.linkForFile(file) });
        await this.updateFrontmatter(candidateFile, {
            review_status: frontmatter.review_status,
            reviewed_at: frontmatter.reviewed_at,
            formal_analysis: this.linkForFile(file)
        });
        return file;
    }
    async createClassificationCandidate(name, sourceFile, raw) {
        const existing = this.listByType("classification.candidate").find((record) => record.frontmatter.candidate_name === name && record.frontmatter.review_status !== "human_rejected");
        if (existing)
            return existing.file;
        return this.createNote("60-ReviewQueue/Classifications", `分类候选-${name}`, {
            type: "classification.candidate",
            uid: (0, utils_1.uid)("clscand"),
            candidate_name: name,
            suggested_type: "concept",
            source_analysis_candidate: this.linkForFile(sourceFile),
            raw_candidate: raw,
            review_status: "unreviewed",
            reviewed_at: null,
            created_at: (0, utils_1.nowIso)()
        }, `# 分类候选：${name}\n\n请确认创建、合并、作为别名或拒绝。`, false);
    }
    async approveClassificationCandidate(file, action, target, classificationType = "concept") {
        const candidate = this.getRecord(file).frontmatter;
        const name = String(candidate.candidate_name);
        if (action === "create") {
            await this.ensureEntity(this.settings().folders.classifications, name, {
                type: "classification.entity",
                uid: (0, utils_1.uid)("cls"),
                name,
                classification_type: classificationType,
                parent_classification: null,
                aliases: [],
                status: "active",
                review_status: "human_approved",
                reviewed_at: (0, utils_1.nowIso)(),
                created_at: (0, utils_1.nowIso)(),
                updated_at: (0, utils_1.nowIso)()
            });
        }
        else if ((action === "merge" || action === "alias") && target) {
            const targetFile = this.findByLink(target);
            if (targetFile) {
                const aliases = this.getRecord(targetFile).frontmatter.aliases ?? [];
                await this.updateFrontmatter(targetFile, { aliases: Array.from(new Set([...aliases, name])), updated_at: (0, utils_1.nowIso)() });
            }
        }
        const resolutionFile = target ? this.findByLink(target) : null;
        await this.updateFrontmatter(file, {
            review_status: action === "reject" ? "human_rejected" : "human_approved",
            reviewed_at: (0, utils_1.nowIso)(),
            resolution_action: action,
            resolution_target: resolutionFile ? this.linkForFile(resolutionFile) : null
        });
    }
    async createRevision(file, changeType) {
        if (!this.isManagedFile(file))
            throw new Error(`只能修订 ${constants_1.MANAGED_ROOT_FOLDER}/ 内的观点`);
        const current = this.getRecord(file).frontmatter;
        if (current.type !== "analysis.record")
            throw new Error("当前笔记不是分析观点记录");
        const newUid = (0, utils_1.uid)("ana");
        const chain = current.viewpoint_chain_id ?? (0, utils_1.uid)("chain");
        const newFrontmatter = {
            ...current,
            uid: newUid,
            viewpoint_chain_id: chain,
            supersedes: this.linkForFile(file),
            superseded_by: null,
            latest_viewpoint: null,
            is_current: true,
            change_type: changeType,
            decision_at: (0, utils_1.nowIso)(),
            as_of: (0, utils_1.nowIso)(),
            review_date: (0, utils_1.today)(),
            review_status: "unreviewed",
            reviewed_at: null,
            created_at: (0, utils_1.nowIso)(),
            updated_at: (0, utils_1.nowIso)()
        };
        delete newFrontmatter.position;
        const originalBody = (await this.app.vault.read(file)).replace(/^---[\s\S]*?---\n*/m, "");
        const newFile = await this.createNote(current.author_role === "self" ? this.settings().folders.selfAnalysis : this.settings().folders.analystAnalysis, `${(0, utils_1.today)()} 修正 ${current.headline ?? file.basename}`, newFrontmatter, `> [!info] 基于 ${this.linkForFile(file)} 创建的新观点。\n\n${originalBody}`);
        const newLink = this.linkForFile(newFile);
        await this.updateFrontmatter(newFile, { latest_viewpoint: newLink, updated_at: (0, utils_1.nowIso)() });
        await this.updateFrontmatter(file, { superseded_by: newLink, latest_viewpoint: newLink, is_current: false, updated_at: (0, utils_1.nowIso)() });
        for (const record of this.listByType("analysis.record").filter((item) => item.frontmatter.viewpoint_chain_id === chain && item.file.path !== newFile.path)) {
            await this.updateFrontmatter(record.file, { latest_viewpoint: newLink, is_current: false });
        }
        await this.app.vault.append(file, `\n\n> [!warning] 观点已更新\n> 后续观点：${newLink}\n> 当前最新观点：${newLink}\n`);
        return newFile;
    }
    async writeComparison(data) {
        const analyst = String(data.analyst ?? "未知分析师");
        const analystBasename = (0, utils_1.linkBasename)(analyst) || analyst;
        const analystFile = this.findByLink(analyst)
            ?? this.findByBasename(analystBasename, "entity.analyst")
            ?? this.findByBasename(`分析师-${analystBasename}`, "entity.analyst");
        const selfRecord = this.findByUid(String(data.self_analysis_uid));
        const frontmatter = {
            schema_version: 1,
            type: "analysis.comparison",
            ...data,
            self_analysis: selfRecord ? this.linkForFile(selfRecord.file) : data.self_analysis_uid,
            analyst: analystFile ? this.linkForFile(analystFile, analystFile.basename.replace(/^分析师-/, "")) : null,
            review_status: "ai_reviewed",
            reviewed_at: data.generated_at ?? (0, utils_1.nowIso)()
        };
        const sections = ["# 逐分析师观点对照", "", "## 整体结论", "", data.overall_conclusion ?? ""];
        const optional = [
            ["主要共同点", data.agreements],
            ["主要差异", data.differences],
            ["信息缺口", data.missing_information],
            ["周期差异", data.timeframe_differences],
            ["证据差异", data.evidence_differences],
            ["对交易计划的影响", data.trading_implications]
        ];
        for (const [heading, values] of optional) {
            if (Array.isArray(values) && values.length)
                sections.push("", `## ${heading}`, "", ...values.map((item) => `- ${item}`));
        }
        return this.createNote(this.settings().folders.comparisons, `${(0, utils_1.today)()} 我的观点与${analystFile?.basename.replace(/^分析师-/, "") ?? analystBasename}对照`, frontmatter, sections.join("\n"), false);
    }
    async writeTradePlan(data, open = true) {
        const normalizeRelation = (value, label) => {
            const raw = String(value ?? "").trim();
            if (!raw)
                return null;
            const file = this.findByLink(raw);
            if (!file)
                throw new Error(`${label}必须选择 ${constants_1.MANAGED_ROOT_FOLDER}/ 内的笔记`);
            return this.linkForFile(file);
        };
        const normalizeRelations = (values, label) => (Array.isArray(values) ? values : []).map((value) => normalizeRelation(value, label)).filter((value) => Boolean(value));
        const stock = normalizeRelation(data.stock, "股票");
        const primaryAnalysis = normalizeRelation(data.primary_analysis, "主来源分析");
        const frontmatter = {
            ...data,
            stock,
            primary_analysis: primaryAnalysis,
            supporting_analyses: normalizeRelations(data.supporting_analyses, "支持分析"),
            market_analyses: normalizeRelations(data.market_analyses, "大盘分析"),
            sector_analyses: normalizeRelations(data.sector_analyses, "板块分析"),
            comparison_refs: normalizeRelations(data.comparison_refs, "观点对照"),
            signal_snapshots: normalizeRelations(data.signal_snapshots, "信号快照"),
            review_status: data.review_status ?? "unreviewed",
            reviewed_at: data.reviewed_at ?? null
        };
        const conditions = JSON.stringify({ logic: "all", groups: data.trigger_groups ?? [] }, null, 2);
        const body = `# ${(0, utils_1.linkBasename)(String(frontmatter.stock ?? data.stock))} 交易计划

## 核心假设

${data.primary_hypothesis ?? "待补充"}

## 触发条件

\`\`\`trade-conditions
${conditions}
\`\`\`

## 风险与失效

${data.invalidation_condition ?? "待补充"}

## 补全清单

${(data.deferred_fields ?? []).map((item) => `- [ ] ${item}`).join("\n") || "- 无"}
`;
        return this.createNote(this.settings().folders.tradePlans, `${data.review_date ?? (0, utils_1.today)()} ${(0, utils_1.linkBasename)(String(frontmatter.stock ?? data.stock))} 交易计划`, frontmatter, body, open);
    }
    async writeSignal(data) {
        const body = `# ${data.subject} ${data.timeframe} 技术信号

| 指标 | 状态 |
|---|---|
| 周期偏向 | ${data.timeframe_bias} |
| MACD 柱 | ${data.macd_histogram_sign} / ${data.macd_histogram_momentum} |
| DIF 零轴 | ${data.macd_fast_zero_position} |
| 均线排列 | ${data.ma_alignment} |
| KDJ | ${data.kdj_cross} / ${data.kdj_zone} |
| RSI14 | ${Number(data.rsi14_value).toFixed(2)} / ${data.rsi14_trend} |

${data.chart_path ? `![[${data.chart_path}]]` : ""}
`;
        return this.createNote(this.settings().folders.signals, `${data.symbol} ${data.as_of} ${data.timeframe} signal`, data, body, false);
    }
    async manualAddTracking(stock) {
        const existing = this.findByLink(stock);
        const name = (0, utils_1.linkBasename)(stock) || stock;
        const entity = existing ?? await this.ensureEntity(this.settings().folders.stocks, name, {
            type: "entity.stock",
            stock_name: name,
            tracking_status: "active",
            tracking_source: "manual",
            manual_order: this.nextTrackingOrder(),
            created_at: (0, utils_1.nowIso)(),
            updated_at: (0, utils_1.nowIso)()
        });
        await this.updateFrontmatter(entity, { tracking_status: "active", tracking_source: "manual", removed_at: null, updated_at: (0, utils_1.nowIso)() });
        return entity;
    }
    async manualRemoveTracking(file) {
        await this.updateFrontmatter(file, { tracking_status: "removed", removed_at: (0, utils_1.nowIso)(), updated_at: (0, utils_1.nowIso)() });
    }
    async writeStockTracking(data) {
        const stockTarget = (0, utils_1.linkTarget)(String(data.stock ?? ""));
        const stockName = (0, utils_1.linkBasename)(String(data.stock ?? "")) || String(data.stock ?? "未识别股票");
        const existing = this.listByDate("stock.tracking", String(data.review_date ?? (0, utils_1.today)()))
            .find((record) => (0, utils_1.linkTarget)(String(record.frontmatter.stock ?? "")) === stockTarget);
        if (existing) {
            await this.updateFrontmatter(existing.file, { ...data, updated_at: (0, utils_1.nowIso)() });
            return existing.file;
        }
        const body = `# ${stockName}｜${data.review_date ?? (0, utils_1.today)()} 跟踪\n\n## 当前状态\n\n- 小时线：${data.timeframe_1h_bias ?? "—"}\n- 日线：${data.timeframe_1d_bias ?? "—"}\n- 周线：${data.timeframe_1w_bias ?? "—"}\n- 多周期共振：${data.multi_timeframe_resonance ?? "—"}\n\n## 下一步动作\n\n${data.next_action ?? "待人工判断"}\n`;
        return this.createNote(this.settings().folders.tracking, `${data.review_date ?? (0, utils_1.today)()} ${stockName} 跟踪`, data, body, false);
    }
    async refreshTrackingRules() {
        const analystRecords = this.listByType("analysis.record")
            .filter((record) => record.frontmatter.author_role === "analyst" && ["human_approved", "human_corrected"].includes(String(record.frontmatter.review_status)));
        const byStock = new Map();
        for (const record of analystRecords) {
            if (String(record.frontmatter.scope) !== "stock")
                continue;
            const stock = (0, utils_1.linkTarget)(record.frontmatter.subject);
            if (!stock)
                continue;
            byStock.set(stock, [...(byStock.get(stock) ?? []), record]);
        }
        let changed = 0;
        for (const [stock, records] of byStock) {
            const analysts = new Set(records.map((record) => (0, utils_1.linkTarget)(record.frontmatter.primary_author) || String(record.frontmatter.primary_author ?? "")));
            const times = records.map((record) => Date.parse(String(record.frontmatter.decision_at ?? record.frontmatter.published_at ?? record.frontmatter.created_at ?? ""))).filter(Number.isFinite);
            const latest = times.length ? new Date(Math.max(...times)).toISOString() : null;
            const stockFile = this.findByLink(stock);
            const stockName = stockFile?.basename ?? (0, utils_1.linkBasename)(stock);
            const entity = stockFile ?? await this.ensureEntity(this.settings().folders.stocks, stockName, {
                type: "entity.stock", stock_name: stockName, tracking_status: "inactive",
                unique_analyst_count: analysts.size, first_analyst_mention_at: null, last_analyst_mention_at: latest,
                created_at: (0, utils_1.nowIso)(), updated_at: (0, utils_1.nowIso)()
            });
            const fm = this.getRecord(entity).frontmatter;
            const removedAt = fm.removed_at ? Date.parse(String(fm.removed_at)) : null;
            const latestAt = latest ? Date.parse(latest) : null;
            let activate = false;
            let source = String(fm.tracking_source ?? "analyst_threshold");
            if (String(fm.tracking_status) !== "active" && analysts.size >= 2 && !removedAt) {
                activate = true;
                source = "analyst_threshold";
            }
            if (String(fm.tracking_status) === "removed" && removedAt && latestAt && latestAt > removedAt) {
                activate = true;
                source = "analyst_remention";
            }
            const updates = {
                unique_analyst_count: analysts.size, last_analyst_mention_at: latest, updated_at: (0, utils_1.nowIso)()
            };
            if (activate)
                Object.assign(updates, {
                    tracking_status: "active", tracking_source: source, reactivated_at: source === "analyst_remention" ? (0, utils_1.nowIso)() : null,
                    removed_at: null, manual_order: this.nextTrackingOrder()
                });
            await this.updateFrontmatter(entity, updates);
            changed += 1;
        }
        return changed;
    }
    nextTrackingOrder() {
        const orders = this.listByType("entity.stock").map((record) => Number(record.frontmatter.manual_order ?? 0));
        return Math.max(0, ...orders) + 1;
    }
}
exports.VaultRepository = VaultRepository;

},
"src/views/dashboard-view": function(module, exports, require) {
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.DashboardView = void 0;
const obsidian_1 = require("obsidian");
const constants_1 = require("../constants");
const utils_1 = require("../lib/utils");
class DashboardView extends obsidian_1.ItemView {
    plugin;
    reviewDate = (0, utils_1.today)();
    constructor(leaf, plugin) {
        super(leaf);
        this.plugin = plugin;
    }
    getViewType() { return constants_1.VIEW_DASHBOARD; }
    getDisplayText() { return "OB 股票复盘"; }
    getIcon() { return "chart-candlestick"; }
    async onOpen() {
        await this.render();
        this.registerEvent(this.app.metadataCache.on("changed", (file) => {
            if (this.plugin.settings.autoRefreshDashboard && this.plugin.repository.isManagedFile(file))
                void this.render();
        }));
    }
    async render() {
        const container = this.containerEl.children[1];
        container.empty();
        container.addClass("ob-dashboard");
        const header = container.createDiv({ cls: "ob-dashboard-header" });
        const title = header.createDiv();
        title.createEl("h2", { text: "OB 股票每日复盘" });
        title.createEl("p", { text: "分析师观点 → 大盘 → 板块 → 个股 → 交易计划" });
        const actions = header.createDiv({ cls: "ob-dashboard-actions" });
        const dateInput = actions.createEl("input");
        dateInput.type = "date";
        dateInput.value = this.reviewDate;
        dateInput.onchange = () => { this.reviewDate = dateInput.value || (0, utils_1.today)(); void this.render(); };
        actions.createEl("button", { text: "创建/打开每日笔记" }).onclick = () => void this.plugin.repository.createDailyReview(this.reviewDate);
        actions.createEl("button", { text: "生成 AI 摘要", cls: "mod-cta" }).onclick = () => void this.plugin.generateDailySummary(this.reviewDate);
        actions.createEl("button", { text: "刷新" }).onclick = () => void this.render();
        const summaryRecord = this.plugin.repository.listByType("review.daily").find((record) => String(record.frontmatter.date) === this.reviewDate);
        const statusBar = container.createDiv({ cls: "ob-dashboard-status" });
        statusBar.createSpan({ text: summaryRecord ? `每日页：${summaryRecord.file.basename}` : "每日页尚未创建" });
        statusBar.createSpan({ text: `摘要：${String(summaryRecord?.frontmatter.ai_synthesis_status ?? "not_generated")}` });
        this.renderSection(container, "一、当日各个分析师的观点", this.plugin.repository.listByDate("analysis.record", this.reviewDate).filter((r) => r.frontmatter.author_role === "analyst" && ["human_approved", "human_corrected"].includes(String(r.frontmatter.review_status))), [
            ["分析师", "primary_author"], ["机构", "institution"], ["对象", "subject"], ["方向", "stance"], ["周期", "horizon_bucket"], ["变化", "change_type"], ["结论", "headline"]
        ]);
        this.renderSection(container, "二、大盘情况", [
            ...this.plugin.repository.listByDate("market.snapshot", this.reviewDate),
            ...this.plugin.repository.listByDate("analysis.record", this.reviewDate).filter((r) => r.frontmatter.scope === "market" && ["human_approved", "human_corrected"].includes(String(r.frontmatter.review_status)))
        ], [["市场/对象", "subject"], ["趋势", "trend_regime"], ["风险状态", "risk_regime"], ["方向", "stance"], ["结论", "headline"]]);
        this.renderSection(container, "三、板块情况", [
            ...this.plugin.repository.listByDate("sector.snapshot", this.reviewDate),
            ...this.plugin.repository.listByDate("analysis.record", this.reviewDate).filter((r) => r.frontmatter.scope === "sector" && ["human_approved", "human_corrected"].includes(String(r.frontmatter.review_status)))
        ], [["板块", "sector"], ["对象", "subject"], ["排名", "rank"], ["相对强弱", "relative_strength"], ["方向", "stance"], ["结论", "headline"]]);
        this.renderSection(container, "四、个股跟踪", this.plugin.repository.listByDate("stock.tracking", this.reviewDate), [
            ["股票", "stock"], ["状态", "tracking_status"], ["优先级", "priority"], ["小时", "timeframe_1h_bias"], ["日线", "timeframe_1d_bias"], ["周线", "timeframe_1w_bias"], ["共振", "multi_timeframe_resonance"], ["下一步", "next_action"]
        ]);
        this.renderSection(container, "五、我的交易计划", this.plugin.repository.listByDate("trade.plan.snapshot", this.reviewDate), [
            ["股票", "stock"], ["方向", "direction"], ["状态", "plan_status"], ["策略", "strategy_family"], ["入场", "entry_mode"], ["有效期", "valid_until"], ["完整度", "completion_status"], ["审核", "review_status"]
        ]);
        const pending = [
            ...this.plugin.repository.listByType("analysis.candidate").filter((r) => ["unreviewed", "ai_reviewed"].includes(String(r.frontmatter.review_status))),
            ...this.plugin.repository.listByType("classification.candidate").filter((r) => ["unreviewed", "ai_reviewed"].includes(String(r.frontmatter.review_status))),
            ...this.plugin.repository.listByType("trade.plan.snapshot").filter((r) => r.frontmatter.completion_status === "incomplete")
        ];
        this.renderSection(container, "六、待验证与待处理", pending, [["类型", "type"], ["对象", "subject"], ["结论/名称", "headline"], ["状态", "review_status"]]);
    }
    renderSection(container, title, records, columns) {
        const section = container.createDiv({ cls: "ob-dashboard-section" });
        const heading = section.createDiv({ cls: "ob-section-heading" });
        heading.createEl("h3", { text: title });
        heading.createSpan({ text: `${records.length} 条`, cls: "ob-count" });
        if (!records.length) {
            section.createEl("p", { text: "暂无记录", cls: "ob-empty" });
            return;
        }
        const wrapper = section.createDiv({ cls: "ob-table-wrapper" });
        const table = wrapper.createEl("table", { cls: "ob-data-table" });
        const head = table.createEl("thead").createEl("tr");
        for (const [label] of columns)
            head.createEl("th", { text: label });
        head.createEl("th", { text: "文件" });
        const body = table.createEl("tbody");
        for (const record of records) {
            const row = body.createEl("tr");
            row.onclick = () => void this.plugin.repository.openRecord(record);
            for (const [, key] of columns) {
                const value = key === "review_status" ? constants_1.REVIEW_STATUS_LABELS[String(record.frontmatter[key])] ?? record.frontmatter[key] : record.frontmatter[key];
                row.createEl("td", { text: (0, utils_1.formatValue)(value) || "—" });
            }
            row.createEl("td", { text: record.file.basename, cls: "ob-file-cell" });
        }
    }
}
exports.DashboardView = DashboardView;

},
"src/views/review-queue-view": function(module, exports, require) {
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ReviewQueueView = void 0;
const obsidian_1 = require("obsidian");
const constants_1 = require("../constants");
const candidate_review_modal_1 = require("../modals/candidate-review-modal");
const classification_approval_modal_1 = require("../modals/classification-approval-modal");
class ReviewQueueView extends obsidian_1.ItemView {
    plugin;
    constructor(leaf, plugin) {
        super(leaf);
        this.plugin = plugin;
    }
    getViewType() { return constants_1.VIEW_REVIEW_QUEUE; }
    getDisplayText() { return "OB 审核队列"; }
    getIcon() { return "list-checks"; }
    async onOpen() { await this.render(); }
    async render() {
        const container = this.containerEl.children[1];
        container.empty();
        container.addClass("ob-review-queue");
        const header = container.createDiv({ cls: "ob-dashboard-header" });
        header.createEl("h2", { text: "审核与待补全队列" });
        header.createEl("button", { text: "刷新" }).onclick = () => void this.render();
        this.renderCandidates(container);
        this.renderClassifications(container);
        this.renderIncompletePlans(container);
    }
    renderCandidates(container) {
        const records = this.plugin.repository.listByType("analysis.candidate")
            .filter((record) => ["unreviewed", "ai_reviewed"].includes(String(record.frontmatter.review_status)));
        const section = container.createDiv({ cls: "ob-queue-section" });
        section.createEl("h3", { text: `观点候选（${records.length}）` });
        if (!records.length)
            section.createEl("p", { text: "暂无待审核观点候选", cls: "ob-empty" });
        for (const record of records) {
            const card = section.createDiv({ cls: "ob-review-card" });
            const main = card.createDiv({ cls: "ob-review-card-main" });
            main.createEl("strong", { text: String(record.frontmatter.headline ?? record.file.basename) });
            main.createEl("p", { text: `${record.frontmatter.author_name ?? ""}｜${record.frontmatter.stance ?? ""}｜${record.frontmatter.horizon_bucket ?? ""}` });
            main.createEl("small", { text: constants_1.REVIEW_STATUS_LABELS[String(record.frontmatter.review_status)] ?? String(record.frontmatter.review_status) });
            const issues = record.frontmatter.ai_review_issues;
            if (Array.isArray(issues) && issues.length)
                main.createEl("p", { text: `AI 问题：${issues.map((issue) => issue.reason).join("；")}`, cls: "ob-warning-text" });
            const actions = card.createDiv({ cls: "ob-review-card-actions" });
            actions.createEl("button", { text: "打开" }).onclick = () => void this.plugin.repository.openRecord(record);
            actions.createEl("button", { text: "AI 审核" }).onclick = () => void this.aiReview(record);
            actions.createEl("button", { text: "人工审核", cls: "mod-cta" }).onclick = () => new candidate_review_modal_1.CandidateReviewModal(this.app, this.plugin.repository, record.file, this.plugin.service).open();
        }
    }
    async aiReview(record) {
        try {
            const source = this.plugin.repository.findByUid(String(record.frontmatter.source_item_id ?? ""));
            const result = await this.plugin.service.reviewViewpoint({
                candidate: this.plugin.candidatePayload(record),
                source_item: source ? source.frontmatter : { uid: record.frontmatter.source_item_id, text: "" }
            });
            await this.plugin.repository.updateFrontmatter(record.file, {
                review_status: "ai_reviewed",
                reviewed_at: result.reviewed_at,
                ai_review_verdict: result.verdict,
                ai_review_issues: result.issues,
                reviewer_version: result.reviewer_version
            });
            new obsidian_1.Notice(`AI 审核完成：${result.verdict}`);
            await this.render();
        }
        catch (error) {
            new obsidian_1.Notice(error instanceof Error ? error.message : String(error));
        }
    }
    renderClassifications(container) {
        const records = this.plugin.repository.listByType("classification.candidate")
            .filter((record) => ["unreviewed", "ai_reviewed"].includes(String(record.frontmatter.review_status)));
        const section = container.createDiv({ cls: "ob-queue-section" });
        section.createEl("h3", { text: `分类候选（${records.length}）` });
        for (const record of records) {
            const card = section.createDiv({ cls: "ob-review-card" });
            card.createEl("strong", { text: String(record.frontmatter.candidate_name ?? record.file.basename) });
            card.createEl("button", { text: "处理", cls: "mod-cta" }).onclick = () => new classification_approval_modal_1.ClassificationApprovalModal(this.app, this.plugin.repository, record.file).open();
        }
    }
    renderIncompletePlans(container) {
        const records = this.plugin.repository.listByType("trade.plan.snapshot")
            .filter((record) => record.frontmatter.completion_status === "incomplete");
        const section = container.createDiv({ cls: "ob-queue-section" });
        section.createEl("h3", { text: `待补全交易计划（${records.length}）` });
        for (const record of records) {
            const card = section.createDiv({ cls: "ob-review-card" });
            card.createEl("strong", { text: record.file.basename });
            card.createEl("p", { text: `延期字段：${(record.frontmatter.deferred_fields ?? []).join("、") || "无"}` });
            card.createEl("button", { text: "打开补全" }).onclick = () => void this.plugin.repository.openRecord(record);
        }
    }
}
exports.ReviewQueueView = ReviewQueueView;

}
  };
  const __cache = Object.create(null);
  function __resolve(request, parent) {
    if (!request.startsWith('.')) return request;
    const base = parent ? parent.slice(0, parent.lastIndexOf('/') + 1) : '';
    const parts = (base + request).split('/');
    const clean = [];
    for (const part of parts) {
      if (!part || part === '.') continue;
      if (part === '..') clean.pop(); else clean.push(part);
    }
    return clean.join('/').replace(/\.js$/, '');
  }
  function __require(request, parent = '') {
    const id = __resolve(request, parent);
    if (!request.startsWith('.')) return __nativeRequire(request);
    if (__cache[id]) return __cache[id].exports;
    const factory = __modules[id];
    if (!factory) throw new Error('OB Stock Review bundle cannot resolve ' + request + ' from ' + parent + ' (' + id + ')');
    const module = { exports: {} };
    __cache[id] = module;
    factory(module, module.exports, (child) => __require(child, id));
    return module.exports;
  }
  module.exports = __require('./src/main', 'entry').default;
})();
