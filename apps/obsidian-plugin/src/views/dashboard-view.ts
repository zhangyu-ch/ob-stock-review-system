import { ItemView, WorkspaceLeaf } from "obsidian";
import type OBStockReviewPlugin from "../main";
import { REVIEW_STATUS_LABELS, VIEW_DASHBOARD } from "../constants";
import { formatValue, today } from "../lib/utils";
import type { VaultRecord } from "../types";

export class DashboardView extends ItemView {
  private reviewDate = today();

  constructor(leaf: WorkspaceLeaf, private readonly plugin: OBStockReviewPlugin) {
    super(leaf);
  }

  getViewType(): string { return VIEW_DASHBOARD; }
  getDisplayText(): string { return "OB 股票复盘"; }
  getIcon(): string { return "chart-candlestick"; }

  async onOpen(): Promise<void> {
    await this.render();
    this.registerEvent(this.app.metadataCache.on("changed", (file) => {
      if (this.plugin.settings.autoRefreshDashboard && this.plugin.repository.isManagedFile(file)) void this.render();
    }));
  }

  async render(): Promise<void> {
    const container = this.containerEl.children[1] as HTMLElement;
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
    dateInput.onchange = () => { this.reviewDate = dateInput.value || today(); void this.render(); };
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

  private renderSection(container: HTMLElement, title: string, records: VaultRecord[], columns: Array<[string, string]>): void {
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
    for (const [label] of columns) head.createEl("th", { text: label });
    head.createEl("th", { text: "文件" });
    const body = table.createEl("tbody");
    for (const record of records) {
      const row = body.createEl("tr");
      row.onclick = () => void this.plugin.repository.openRecord(record);
      for (const [, key] of columns) {
        const value = key === "review_status" ? REVIEW_STATUS_LABELS[String(record.frontmatter[key])] ?? record.frontmatter[key] : record.frontmatter[key];
        row.createEl("td", { text: formatValue(value) || "—" });
      }
      row.createEl("td", { text: record.file.basename, cls: "ob-file-cell" });
    }
  }
}
