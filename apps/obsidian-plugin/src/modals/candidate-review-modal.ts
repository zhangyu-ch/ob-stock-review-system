import { App, Modal, Notice, Setting, TFile } from "obsidian";
import { HORIZON_OPTIONS, STANCE_OPTIONS } from "../constants";
import type { VaultRepository } from "../vault-repository";
import type { StockReviewServiceClient } from "../service-client";

export class CandidateReviewModal extends Modal {
  private corrected: Record<string, any>;

  constructor(
    app: App,
    private readonly repository: VaultRepository,
    private readonly file: TFile,
    private readonly service?: StockReviewServiceClient
  ) {
    super(app);
    this.corrected = { ...repository.getRecord(file).frontmatter };
  }

  onOpen(): void {
    this.modalEl.addClass("ob-stock-review-modal");
    this.titleEl.setText("人工审核观点候选");
    const content = this.contentEl;
    const source = content.createDiv({ cls: "ob-review-source" });
    source.createEl("h3", { text: "候选摘要" });
    source.createEl("p", { text: String(this.corrected.headline ?? "") });
    source.createEl("small", { text: `证据消息：${(this.corrected.evidence_message_ids ?? []).join(", ") || "无"}` });

    new Setting(content).setName("分析师").addText((text) => text.setValue(String(this.corrected.author_name ?? "")).onChange((value) => this.corrected.author_name = value));
    const subject = Array.isArray(this.corrected.subjects) ? this.corrected.subjects[0]?.display_name : this.corrected.subject;
    new Setting(content).setName("分析对象").addText((text) => text.setValue(String(subject ?? "")).onChange((value) => {
      this.corrected.subjects = [{ raw_text: value, display_name: value, entity_type: this.corrected.scope ?? "stock", confidence: 1 }];
    }));
    new Setting(content).setName("方向").addDropdown((dropdown) => {
      for (const option of STANCE_OPTIONS) dropdown.addOption(option.value, option.label);
      dropdown.setValue(String(this.corrected.stance ?? "unclear")).onChange((value) => this.corrected.stance = value);
    });
    new Setting(content).setName("周期").addDropdown((dropdown) => {
      for (const option of HORIZON_OPTIONS) dropdown.addOption(option.value, option.label);
      dropdown.setValue(String(this.corrected.horizon_bucket ?? "unclear")).onChange((value) => this.corrected.horizon_bucket = value);
    });
    new Setting(content).setName("一句话观点").addTextArea((area) => {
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
      } catch (error) {
        new Notice(error instanceof Error ? error.message : String(error));
      }
    };
    footer.createEl("button", { text: "修改后通过", cls: "mod-cta" }).onclick = async () => {
      try {
        const original = { ...this.repository.getRecord(this.file).frontmatter };
        await this.repository.approveCandidate(this.file, this.corrected);
        await this.logFeedback("corrected", original, this.corrected);
        this.close();
      } catch (error) {
        new Notice(error instanceof Error ? error.message : String(error));
      }
    };
  }

  private async logFeedback(action: string, original: Record<string, any>, final: Record<string, any>): Promise<void> {
    if (!this.service) return;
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
    } catch {
      // Feedback logging must not block the human review action.
    }
  }

}
