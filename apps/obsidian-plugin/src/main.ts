import {
  Notice,
  Plugin,
  TFile,
  WorkspaceLeaf,
  normalizePath
} from "obsidian";
import { DEFAULT_SETTINGS, MANAGED_ROOT_FOLDER, VIEW_DASHBOARD, VIEW_REVIEW_QUEUE } from "./constants";
import type { OBStockReviewSettings, VaultRecord } from "./types";
import { StockReviewServiceClient } from "./service-client";
import { VaultRepository } from "./vault-repository";
import { OBStockReviewSettingTab } from "./settings";
import { DashboardView } from "./views/dashboard-view";
import { ReviewQueueView } from "./views/review-queue-view";
import { AnalysisModal } from "./modals/analysis-modal";
import { TradePlanWizardModal } from "./modals/trade-plan-wizard";
import {
  BackfillModal,
  RevisionTypeModal,
  SignalCsvModal,
  TrackingAddModal
} from "./modals/simple-modals";
import { SCAFFOLD_FILES } from "./scaffold";
import { linkTarget, nowIso, today, uid } from "./lib/utils";

const APPROVED = new Set(["human_approved", "human_corrected"]);
const ANALYSIS_FIELDS = [
  "schema_version", "type", "uid", "viewpoint_chain_id", "author_role", "primary_author",
  "authors", "institution", "scope", "subject", "classifications", "source_item",
  "source_message_ids", "published_at", "decision_at", "as_of", "ingested_at",
  "review_date", "stance", "horizon_bucket", "change_type", "confidence", "headline",
  "analysis_domains", "technical_lenses", "supersedes", "superseded_by", "latest_viewpoint",
  "is_current", "benchmark", "evaluation_policy", "evaluation_horizons", "review_status",
  "reviewed_at", "created_at", "updated_at"
] as const;
const CANDIDATE_FIELDS = [
  "candidate_id", "source_item_id", "author_role", "author_name", "analyst_entity_id",
  "institution", "scope", "subjects", "classifications", "stance", "horizon_bucket",
  "primary_timeframe", "change_type", "headline", "claims", "catalysts", "risks",
  "invalidation_conditions", "analysis_domains", "technical_lenses", "confidence",
  "uncertain_fields", "evidence_message_ids", "generated_at", "generator_version",
  "input_hash", "review_status"
] as const;

function pick(source: Record<string, any>, fields: readonly string[]): Record<string, any> {
  return Object.fromEntries(fields.filter((key) => source[key] !== undefined).map((key) => [key, source[key]]));
}

export default class OBStockReviewPlugin extends Plugin {
  settings: OBStockReviewSettings = structuredClone(DEFAULT_SETTINGS);
  repository!: VaultRepository;
  service!: StockReviewServiceClient;

  async onload(): Promise<void> {
    await this.loadSettings();
    this.repository = new VaultRepository(this.app, () => this.settings);
    this.service = new StockReviewServiceClient(() => this.settings);

    this.registerView(VIEW_DASHBOARD, (leaf) => new DashboardView(leaf, this));
    this.registerView(VIEW_REVIEW_QUEUE, (leaf) => new ReviewQueueView(leaf, this));
    this.addSettingTab(new OBStockReviewSettingTab(this.app, this));

    this.addRibbonIcon("chart-candlestick", "打开 OB 股票复盘", () => void this.activateView(VIEW_DASHBOARD));
    this.addRibbonIcon("list-checks", "打开 OB 审核队列", () => void this.activateView(VIEW_REVIEW_QUEUE));

    this.registerCommands();
  }

  onunload(): void {
    this.app.workspace.detachLeavesOfType(VIEW_DASHBOARD);
    this.app.workspace.detachLeavesOfType(VIEW_REVIEW_QUEUE);
  }

  async loadSettings(): Promise<void> {
    const loaded = await this.loadData() as Partial<OBStockReviewSettings> | null;
    const loadedFolders = loaded?.folders ?? {};
    const safeFolders = Object.fromEntries(
      Object.entries({ ...DEFAULT_SETTINGS.folders, ...loadedFolders }).map(([key, raw]) => {
        const value = String(raw).replaceAll("\\", "/").replace(/^\/+|\/+$/g, "");
        const withoutRoot = value.startsWith(`${MANAGED_ROOT_FOLDER}/`)
          ? value.slice(MANAGED_ROOT_FOLDER.length + 1)
          : value;
        const fallback = (DEFAULT_SETTINGS.folders as unknown as Record<string, string>)[key];
        return [key, !withoutRoot || withoutRoot.split("/").includes("..") ? fallback : withoutRoot];
      })
    ) as unknown as OBStockReviewSettings["folders"];
    this.settings = {
      ...structuredClone(DEFAULT_SETTINGS),
      ...(loaded ?? {}),
      folders: safeFolders
    };
  }

  async saveSettings(): Promise<void> {
    await this.saveData(this.settings);
  }

  private registerCommands(): void {
    this.addCommand({
      id: "initialize-vault",
      name: "初始化 0-交易复盘 数据目录",
      callback: () => void this.initializeVault()
    });
    this.addCommand({
      id: "open-dashboard",
      name: "打开每日复盘仪表盘",
      callback: () => void this.activateView(VIEW_DASHBOARD)
    });
    this.addCommand({
      id: "open-review-queue",
      name: "打开 AI / 人工审核队列",
      callback: () => void this.activateView(VIEW_REVIEW_QUEUE)
    });
    this.addCommand({
      id: "create-daily-review",
      name: "创建或打开今日复盘",
      callback: () => void this.repository.createDailyReview()
    });
    this.addCommand({
      id: "create-self-analysis",
      name: "创建我的观点",
      callback: () => new AnalysisModal(this.app, this.repository).open()
    });
    this.addCommand({
      id: "create-analysis-revision",
      name: "基于当前观点创建新版本",
      checkCallback: (checking) => {
        const file = this.app.workspace.getActiveFile();
        const valid = file instanceof TFile && this.repository.isManagedFile(file) && this.repository.getRecord(file).frontmatter.type === "analysis.record";
        if (valid && !checking) {
          new RevisionTypeModal(this.app, async (changeType) => {
            await this.repository.createRevision(file!, changeType);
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
        const managed = file instanceof TFile && this.repository.isManagedFile(file);
        const fm = managed ? this.repository.getRecord(file).frontmatter : {};
        const valid = managed && fm.type === "analysis.record" && fm.author_role === "self";
        if (valid && !checking) void this.generateComparisons(file!);
        return valid;
      }
    });
    this.addCommand({
      id: "generate-trade-plan-current-analysis",
      name: "从当前分析生成交易计划草案",
      checkCallback: (checking) => {
        const file = this.app.workspace.getActiveFile();
        const managed = file instanceof TFile && this.repository.isManagedFile(file);
        const fm = managed ? this.repository.getRecord(file).frontmatter : {};
        const valid = managed && fm.type === "analysis.record" && fm.author_role === "self";
        if (valid && !checking) void this.generateTradePlan(file!);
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
      callback: () => void this.generateDailySummary(today())
    });
    this.addCommand({
      id: "approve-daily-summary",
      name: "批准当前每日页 AI 摘要",
      checkCallback: (checking) => {
        const file = this.app.workspace.getActiveFile();
        const valid = file instanceof TFile && this.repository.isManagedFile(file) && this.repository.getRecord(file).frontmatter.type === "review.daily";
        if (valid && !checking) void this.approveDailySummary(file!);
        return valid;
      }
    });
    this.addCommand({
      id: "close-daily-review",
      name: "关闭当前每日复盘",
      checkCallback: (checking) => {
        const file = this.app.workspace.getActiveFile();
        const valid = file instanceof TFile && this.repository.isManagedFile(file) && this.repository.getRecord(file).frontmatter.type === "review.daily";
        if (valid && !checking) void this.closeDailyReview(file!);
        return valid;
      }
    });
    this.addCommand({
      id: "history-backfill",
      name: "历史补录",
      callback: () => new BackfillModal(this.app, (type, reviewDate) => this.openBackfill(type, reviewDate)).open()
    });
    this.addCommand({
      id: "calculate-signals-csv",
      name: "从 CSV 计算小时 / 日 / 周信号与 RSI 图",
      callback: () => new SignalCsvModal(this.app, this).open()
    });
    this.addCommand({
      id: "add-manual-tracking",
      name: "手工加入重点股票",
      callback: () => new TrackingAddModal(this.app, this).open()
    });
    this.addCommand({
      id: "remove-current-stock-tracking",
      name: "将当前股票从重点跟踪移除",
      checkCallback: (checking) => {
        const file = this.app.workspace.getActiveFile();
        const valid = file instanceof TFile && this.repository.isManagedFile(file) && this.repository.getRecord(file).frontmatter.type === "entity.stock";
        if (valid && !checking) void this.repository.manualRemoveTracking(file!).then(() => new Notice("已移除；后续分析师再次提及时可自动重新加入。"));
        return valid;
      }
    });
    this.addCommand({
      id: "refresh-tracking-rules",
      name: "刷新重点跟踪规则",
      callback: () => void this.refreshTracking()
    });
  }

  async activateView(type: string): Promise<void> {
    let leaf: WorkspaceLeaf | null = this.app.workspace.getLeavesOfType(type)[0] ?? null;
    if (!leaf) {
      leaf = this.app.workspace.getLeaf("tab");
      await leaf.setViewState({ type, active: true });
    }
    this.app.workspace.revealLeaf(leaf);
  }

  async initializeVault(): Promise<void> {
    const folders = new Set<string>([
      ...Object.values(this.settings.folders),
      "00-System/Bases", "00-System/Templates", "60-ReviewQueue/Classifications",
      "60-ReviewQueue/Summaries", "20-Sources/Chat", "20-Sources/Items"
    ]);
    for (const folder of folders) await this.repository.ensureFolder(folder);
    for (const [path, content] of Object.entries(SCAFFOLD_FILES)) {
      await this.repository.ensureTextFile(path, content);
    }
    await this.repository.ensureTextFile(
      "00-System/ob-stock-review.json",
      JSON.stringify({
        schema_version: 1,
        managed_root: MANAGED_ROOT_FOLDER,
        plugin_version: this.manifest.version,
        initialized_at: nowIso()
      }, null, 2)
    );
    await this.repository.ensureEntity(this.settings.folders.analysts, "我", {
      type: "entity.analyst", analyst_name: "我", author_role: "self", created_at: nowIso(), updated_at: nowIso()
    });
    await this.repository.ensureEntity(this.settings.folders.markets, "A股", {
      type: "entity.market", market_name: "A股", created_at: nowIso(), updated_at: nowIso()
    });
    await this.repository.createDailyReview();
    new Notice(`OB 股票复盘已初始化到 ${this.repository.getRootFolder()}/，其他 Vault 文件夹不会被扫描或修改`);
  }

  candidatePayload(record: VaultRecord): Record<string, any> {
    return pick(record.frontmatter, CANDIDATE_FIELDS);
  }

  private async analysisPayload(record: VaultRecord): Promise<Record<string, any>> {
    const payload = pick(record.frontmatter, ANALYSIS_FIELDS);
    const raw = await this.app.vault.read(record.file);
    return { ...payload, body_markdown: raw.replace(/^---[\s\S]*?---\s*/m, "") };
  }

  async generateComparisons(file: TFile): Promise<void> {
    try {
      const selfRecord = this.repository.getRecord(file);
      const subject = String(selfRecord.frontmatter.subject ?? "");
      const cutoff = Date.parse(String(selfRecord.frontmatter.decision_at ?? nowIso()));
      const relevant = this.repository.listByType("analysis.record").filter((record) => {
        if (record.frontmatter.author_role !== "analyst") return false;
        if (String(record.frontmatter.subject) !== subject) return false;
        if (!APPROVED.has(String(record.frontmatter.review_status))) return false;
        const at = Date.parse(String(record.frontmatter.decision_at ?? record.frontmatter.published_at ?? 0));
        return Number.isNaN(cutoff) || Number.isNaN(at) || at <= cutoff;
      });
      const grouped = new Map<string, VaultRecord[]>();
      for (const record of relevant) {
        const analyst = String(record.frontmatter.primary_author ?? "未知分析师");
        grouped.set(analyst, [...(grouped.get(analyst) ?? []), record]);
      }
      if (!grouped.size) {
        new Notice("没有找到同一对象、且在观点形成时已经存在的已审核分析师观点");
        return;
      }
      let created = 0;
      const selfPayload = await this.analysisPayload(selfRecord);
      for (const [analyst, records] of grouped) {
        const response = await this.service.compareAnalyses({
          self_analysis: selfPayload,
          analyst: linkTarget(analyst) || analyst,
          analyst_analyses: await Promise.all(records.map((record) => this.analysisPayload(record))),
          depth: "brief",
          comparison_as_of: selfPayload.decision_at
        });
        await this.repository.writeComparison(response);
        created += 1;
      }
      new Notice(`已生成 ${created} 条逐分析师对照`);
    } catch (error) {
      new Notice(error instanceof Error ? error.message : String(error));
    }
  }

  async generateTradePlan(file: TFile): Promise<void> {
    try {
      const primary = this.repository.getRecord(file);
      const subject = String(primary.frontmatter.subject ?? "");
      const reviewDate = String(primary.frontmatter.review_date ?? today());
      const recordsForDate = (type: string) => this.repository.listByDate(type, reviewDate).map((record) => record.frontmatter);
      const comparisons = this.repository.listByType("analysis.comparison").filter((record) => {
        const selfLink = String(record.frontmatter.self_analysis ?? "");
        return linkTarget(selfLink) === file.path.replace(/\.md$/, "") || record.frontmatter.self_analysis_uid === primary.frontmatter.uid;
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
    } catch (error) {
      new Notice(error instanceof Error ? error.message : String(error));
    }
  }

  private openTradeWizard(initial: Record<string, any>): void {
    new TradePlanWizardModal(this.app, this.repository, {
      riskControlMode: this.settings.defaultRiskControlMode,
      riskBudgetPct: this.settings.defaultRiskBudgetPct,
      positionCapPct: this.settings.defaultPositionCapPct
    }, initial).open();
  }

  async generateDailySummary(reviewDate: string): Promise<void> {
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
          type: "daily.summary.revision", uid: uid("summary"), review_date: reviewDate,
          daily_review: this.repository.linkForFile(daily), input_hash: result.input_hash, model: result.model,
          prompt_version: result.prompt_version, review_status: "ai_reviewed", reviewed_at: result.generated_at
        }, `# ${reviewDate} AI 摘要修订草稿\n\n${result.markdown}`, false);
        await this.repository.updateFrontmatter(daily, {
          ai_synthesis_status: "stale", pending_revision_draft: true,
          ai_synthesis_revision_draft: this.repository.linkForFile(draft), last_refreshed_at: nowIso()
        });
        new Notice("原摘要已批准，已生成独立修订草稿，未覆盖人工批准版");
      } else {
        await this.repository.replaceAiSummary(daily, result.markdown, {
          ai_synthesis_status: "draft", ai_synthesis_input_hash: result.input_hash,
          ai_synthesis_version: result.prompt_version, ai_synthesis_generated_at: result.generated_at,
          pending_revision_draft: false, last_refreshed_at: nowIso()
        });
        new Notice("AI 每日摘要草稿已生成");
      }
    } catch (error) {
      new Notice(error instanceof Error ? error.message : String(error));
    }
  }

  async approveDailySummary(file: TFile): Promise<void> {
    await this.repository.updateFrontmatter(file, {
      ai_synthesis_status: "approved", ai_synthesis_approved_at: nowIso(), pending_revision_draft: false
    });
    new Notice("当前 AI 摘要已标记为人工批准");
  }

  async closeDailyReview(file: TFile): Promise<void> {
    const fm = this.repository.getRecord(file).frontmatter;
    if (["not_generated", "stale", "failed"].includes(String(fm.ai_synthesis_status))) {
      await this.generateDailySummary(String(fm.date ?? today()));
    }
    await this.repository.updateFrontmatter(file, { review_status: "closed", closed_at: nowIso() });
    new Notice("每日复盘已关闭；人工复盘结论不会被自动覆盖");
  }

  private openBackfill(type: string, reviewDate: string): void {
    if (type === "analysis") new AnalysisModal(this.app, this.repository, { review_date: reviewDate }).open();
    else if (type === "trade") this.openTradeWizard({ review_date: reviewDate });
    else void this.repository.createDailyReview(reviewDate);
  }

  async calculateSignalsFromCsv(input: { subject: string; symbol: string; oneHour: string; oneDay: string; oneWeek: string }): Promise<void> {
    const absoluteVault = this.repository.getAbsoluteVaultPath();
    const chartOutputDir = this.repository.getAbsoluteManagedPath(this.settings.folders.signalAssets);
    if (!absoluteVault || !chartOutputDir) throw new Error("只有桌面端文件系统 Vault 才支持从本地 CSV 生成图表");
    await this.repository.ensureFolder(this.settings.folders.signalAssets);
    const response = await this.service.calculateSignalsFromCsv({
      subject: input.subject, symbol: input.symbol,
      one_hour_path: input.oneHour, one_day_path: input.oneDay, one_week_path: input.oneWeek,
      chart_output_dir: chartOutputDir
    });
    const subjectFile = this.repository.findByLink(input.subject);
    if (!subjectFile) throw new Error(`股票必须选择 ${this.repository.getRootFolder()}/ 内的实体`);
    const subjectLink = this.repository.linkForFile(subjectFile);
    const written: Record<string, string> = {};
    for (const snapshot of response.snapshots as Array<Record<string, any>>) {
      if (snapshot.chart_path && String(snapshot.chart_path).startsWith(absoluteVault)) {
        snapshot.chart_path = normalizePath(String(snapshot.chart_path).slice(absoluteVault.length).replace(/^[/\\]+/, ""));
      }
      snapshot.subject = subjectLink;
      const file = await this.repository.writeSignal(snapshot);
      written[String(snapshot.timeframe)] = this.repository.linkForFile(file);
    }
    await this.repository.writeStockTracking({
      schema_version: 1, type: "stock.tracking", uid: uid("track"),
      stock: subjectLink, review_date: today(), as_of: nowIso(),
      tracking_status: "active", tracking_source: "signal_update", priority: 3,
      signal_snapshots: Object.values(written),
      timeframe_1h_bias: response.resonance.one_hour_bias,
      timeframe_1d_bias: response.resonance.one_day_bias,
      timeframe_1w_bias: response.resonance.one_week_bias,
      multi_timeframe_resonance: response.resonance.resonance,
      resonance_strength: response.resonance.resonance_strength,
      next_action: "结合最新观点与交易计划人工判断",
      created_at: nowIso(), updated_at: nowIso()
    });
    new Notice(`多周期信号已写入：${response.resonance.resonance}`);
  }

  async refreshTracking(): Promise<void> {
    const changed = await this.repository.refreshTrackingRules();
    new Notice(`重点跟踪规则已刷新，更新 ${changed} 个股票实体`);
  }
}
