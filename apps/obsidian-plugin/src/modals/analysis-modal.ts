import { App, Modal, Notice, Setting } from "obsidian";
import { CHANGE_TYPE_OPTIONS, HORIZON_OPTIONS, SCOPE_OPTIONS, STANCE_OPTIONS } from "../constants";
import { nowIso, splitList, today } from "../lib/utils";
import type { VaultRepository } from "../vault-repository";
import { NoteSuggest } from "./note-suggest";

export class AnalysisModal extends Modal {
  private data: Record<string, any> = {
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
    review_date: today(),
    decision_at: nowIso(),
    as_of: nowIso(),
    body: ""
  };

  constructor(app: App, private readonly repository: VaultRepository, initial: Record<string, any> = {}) {
    super(app);
    Object.assign(this.data, initial);
  }

  onOpen(): void {
    this.modalEl.addClass("ob-stock-review-modal", "ob-analysis-modal");
    this.titleEl.setText("创建我的观点");
    const content = this.contentEl;

    new Setting(content).setName("分析对象类型").addDropdown((dropdown) => {
      for (const option of SCOPE_OPTIONS) dropdown.addOption(option.value, option.label);
      dropdown.setValue(this.data.scope).onChange((value) => this.data.scope = value);
    });
    new Setting(content).setName("分析对象").setDesc("输入或选择个股、板块或市场实体").addText((text) => {
      text.setValue(this.data.subject).onChange((value) => this.data.subject = value);
      new NoteSuggest(this.app, text.inputEl, this.repository.getRootFolder(), (file) => {
        const type = this.app.metadataCache.getFileCache(file)?.frontmatter?.type;
        return ["entity.stock", "classification.entity", "entity.market"].includes(type);
      });
    });
    new Setting(content).setName("观点方向").addDropdown((dropdown) => {
      for (const option of STANCE_OPTIONS) dropdown.addOption(option.value, option.label);
      dropdown.setValue(this.data.stance).onChange((value) => this.data.stance = value);
    });
    new Setting(content).setName("主要周期").addDropdown((dropdown) => {
      for (const option of HORIZON_OPTIONS) dropdown.addOption(option.value, option.label);
      dropdown.setValue(this.data.horizon_bucket).onChange((value) => this.data.horizon_bucket = value);
    });
    new Setting(content).setName("变化类型").addDropdown((dropdown) => {
      for (const option of CHANGE_TYPE_OPTIONS) dropdown.addOption(option.value, option.label);
      dropdown.setValue(this.data.change_type).onChange((value) => this.data.change_type = value);
    });
    new Setting(content).setName("置信度").addSlider((slider) => slider
      .setLimits(1, 5, 1)
      .setValue(this.data.confidence)
      .setDynamicTooltip()
      .onChange((value) => this.data.confidence = value));
    new Setting(content).setName("复盘日期").addText((text) => text.setValue(this.data.review_date).onChange((value) => this.data.review_date = value));
    new Setting(content).setName("观点形成时间").addText((text) => text.setValue(this.data.decision_at).onChange((value) => this.data.decision_at = value));
    new Setting(content).setName("一句话结论").addText((text) => text.setValue(this.data.headline).onChange((value) => this.data.headline = value));
    new Setting(content).setName("分类实体").setDesc("用逗号分隔；正式分类应已通过人工批准").addText((text) => text
      .setValue((this.data.classifications ?? []).join(", "))
      .onChange((value) => this.data.classifications = splitList(value)));
    new Setting(content).setName("分析维度").setDesc("例如 fundamental, valuation, technical").addText((text) => text
      .setValue((this.data.analysis_domains ?? []).join(", "))
      .onChange((value) => this.data.analysis_domains = splitList(value)));
    new Setting(content).setName("技术视角").setDesc("例如 trend_structure, momentum").addText((text) => text
      .setValue((this.data.technical_lenses ?? []).join(", "))
      .onChange((value) => this.data.technical_lenses = splitList(value)));
    new Setting(content).setName("详细分析").addTextArea((area) => {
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
        new Notice("分析对象和一句话结论不能为空");
        return;
      }
      try {
        const body = `# ${this.data.headline}\n\n## 核心结论\n\n${this.data.body || this.data.headline}\n\n## 证据链\n\n- 待补充\n\n## 催化剂\n\n- 待补充\n\n## 风险与反证\n\n- 待补充\n\n## 失效条件\n\n- 待补充\n`;
        await this.repository.createSelfAnalysis(this.data, body);
        this.close();
      } catch (error) {
        new Notice(error instanceof Error ? error.message : String(error));
      }
    };
  }

  onClose(): void {
    this.contentEl.empty();
  }
}
