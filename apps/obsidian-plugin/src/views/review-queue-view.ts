import { ItemView, Notice, TFile, WorkspaceLeaf } from "obsidian";
import type OBStockReviewPlugin from "../main";
import { REVIEW_STATUS_LABELS, VIEW_REVIEW_QUEUE } from "../constants";
import { CandidateReviewModal } from "../modals/candidate-review-modal";
import { ClassificationApprovalModal } from "../modals/classification-approval-modal";
import type { VaultRecord } from "../types";

export class ReviewQueueView extends ItemView {
  constructor(leaf: WorkspaceLeaf, private readonly plugin: OBStockReviewPlugin) { super(leaf); }
  getViewType(): string { return VIEW_REVIEW_QUEUE; }
  getDisplayText(): string { return "OB 审核队列"; }
  getIcon(): string { return "list-checks"; }

  async onOpen(): Promise<void> { await this.render(); }

  async render(): Promise<void> {
    const container = this.containerEl.children[1] as HTMLElement;
    container.empty();
    container.addClass("ob-review-queue");
    const header = container.createDiv({ cls: "ob-dashboard-header" });
    header.createEl("h2", { text: "审核与待补全队列" });
    header.createEl("button", { text: "刷新" }).onclick = () => void this.render();
    this.renderCandidates(container);
    this.renderClassifications(container);
    this.renderIncompletePlans(container);
  }

  private renderCandidates(container: HTMLElement): void {
    const records = this.plugin.repository.listByType("analysis.candidate")
      .filter((record) => ["unreviewed", "ai_reviewed"].includes(String(record.frontmatter.review_status)));
    const section = container.createDiv({ cls: "ob-queue-section" });
    section.createEl("h3", { text: `观点候选（${records.length}）` });
    if (!records.length) section.createEl("p", { text: "暂无待审核观点候选", cls: "ob-empty" });
    for (const record of records) {
      const card = section.createDiv({ cls: "ob-review-card" });
      const main = card.createDiv({ cls: "ob-review-card-main" });
      main.createEl("strong", { text: String(record.frontmatter.headline ?? record.file.basename) });
      main.createEl("p", { text: `${record.frontmatter.author_name ?? ""}｜${record.frontmatter.stance ?? ""}｜${record.frontmatter.horizon_bucket ?? ""}` });
      main.createEl("small", { text: REVIEW_STATUS_LABELS[String(record.frontmatter.review_status)] ?? String(record.frontmatter.review_status) });
      const issues = record.frontmatter.ai_review_issues;
      if (Array.isArray(issues) && issues.length) main.createEl("p", { text: `AI 问题：${issues.map((issue: any) => issue.reason).join("；")}`, cls: "ob-warning-text" });
      const actions = card.createDiv({ cls: "ob-review-card-actions" });
      actions.createEl("button", { text: "打开" }).onclick = () => void this.plugin.repository.openRecord(record);
      actions.createEl("button", { text: "AI 审核" }).onclick = () => void this.aiReview(record);
      actions.createEl("button", { text: "人工审核", cls: "mod-cta" }).onclick = () => new CandidateReviewModal(this.app, this.plugin.repository, record.file, this.plugin.service).open();
    }
  }

  private async aiReview(record: VaultRecord): Promise<void> {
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
      new Notice(`AI 审核完成：${result.verdict}`);
      await this.render();
    } catch (error) {
      new Notice(error instanceof Error ? error.message : String(error));
    }
  }

  private renderClassifications(container: HTMLElement): void {
    const records = this.plugin.repository.listByType("classification.candidate")
      .filter((record) => ["unreviewed", "ai_reviewed"].includes(String(record.frontmatter.review_status)));
    const section = container.createDiv({ cls: "ob-queue-section" });
    section.createEl("h3", { text: `分类候选（${records.length}）` });
    for (const record of records) {
      const card = section.createDiv({ cls: "ob-review-card" });
      card.createEl("strong", { text: String(record.frontmatter.candidate_name ?? record.file.basename) });
      card.createEl("button", { text: "处理", cls: "mod-cta" }).onclick = () => new ClassificationApprovalModal(this.app, this.plugin.repository, record.file).open();
    }
  }

  private renderIncompletePlans(container: HTMLElement): void {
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
