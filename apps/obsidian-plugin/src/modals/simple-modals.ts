import { App, Modal, Notice, Setting } from "obsidian";
import { CHANGE_TYPE_OPTIONS } from "../constants";
import type OBStockReviewPlugin from "../main";
import { today } from "../lib/utils";
import { NoteSuggest } from "./note-suggest";

export class RevisionTypeModal extends Modal {
  private changeType = "correction";
  constructor(app: App, private readonly onSubmit: (changeType: string) => Promise<void>) { super(app); }
  onOpen(): void {
    this.titleEl.setText("创建新观点版本");
    new Setting(this.contentEl).setName("变化类型").addDropdown((dropdown) => {
      for (const option of CHANGE_TYPE_OPTIONS) dropdown.addOption(option.value, option.label);
      dropdown.setValue(this.changeType).onChange((value) => this.changeType = value);
    });
    const footer = this.contentEl.createDiv({ cls: "ob-modal-footer" });
    footer.createEl("button", { text: "取消" }).onclick = () => this.close();
    footer.createEl("button", { text: "创建", cls: "mod-cta" }).onclick = async () => { await this.onSubmit(this.changeType); this.close(); };
  }
}

export class BackfillModal extends Modal {
  private reviewDate = today();
  private type = "analysis";
  constructor(app: App, private readonly onSubmit: (type: string, reviewDate: string) => void) { super(app); }
  onOpen(): void {
    this.titleEl.setText("历史补录");
    new Setting(this.contentEl).setName("历史复盘日期").addText((text) => {
      text.inputEl.type = "date";
      text.setValue(this.reviewDate).onChange((value) => this.reviewDate = value);
    });
    new Setting(this.contentEl).setName("补录对象").addDropdown((dropdown) => dropdown
      .addOptions({ analysis: "我的观点", daily: "每日复盘页", trade: "交易计划" })
      .setValue(this.type)
      .onChange((value) => this.type = value));
    this.contentEl.createEl("p", { text: "补录使用与正常录入相同的记录结构；created_at 仍保留实际录入时间。" });
    const footer = this.contentEl.createDiv({ cls: "ob-modal-footer" });
    footer.createEl("button", { text: "继续", cls: "mod-cta" }).onclick = () => { this.onSubmit(this.type, this.reviewDate); this.close(); };
  }
}

export class TrackingAddModal extends Modal {
  private stock = "";
  constructor(app: App, private readonly plugin: OBStockReviewPlugin) { super(app); }
  onOpen(): void {
    this.titleEl.setText("手工加入重点跟踪");
    new Setting(this.contentEl).setName("股票实体").addText((text) => {
      text.setValue(this.stock).onChange((value) => this.stock = value);
      new NoteSuggest(this.app, text.inputEl, this.plugin.repository.getRootFolder(), (file) => this.app.metadataCache.getFileCache(file)?.frontmatter?.type === "entity.stock");
    });
    this.contentEl.createEl("button", { text: "加入", cls: "mod-cta" }).onclick = async () => {
      if (!this.stock) { new Notice("请选择股票"); return; }
      await this.plugin.repository.manualAddTracking(this.stock);
      this.close();
    };
  }
}

export class SignalCsvModal extends Modal {
  private subject = "";
  private symbol = "";
  private oneHour = "";
  private oneDay = "";
  private oneWeek = "";
  constructor(app: App, private readonly plugin: OBStockReviewPlugin) { super(app); }
  onOpen(): void {
    this.titleEl.setText("从 CSV 计算多周期信号");
    new Setting(this.contentEl).setName("股票实体").addText((text) => { text.setValue(this.subject).onChange((value) => this.subject = value); new NoteSuggest(this.app, text.inputEl, this.plugin.repository.getRootFolder()); });
    new Setting(this.contentEl).setName("行情代码").setDesc("例如 600519.SS").addText((text) => text.setValue(this.symbol).onChange((value) => { this.symbol = value; this.fillTemplate(); }));
    new Setting(this.contentEl).setName("小时线 CSV").addText((text) => text.setValue(this.oneHour).onChange((value) => this.oneHour = value));
    new Setting(this.contentEl).setName("日线 CSV").addText((text) => text.setValue(this.oneDay).onChange((value) => this.oneDay = value));
    new Setting(this.contentEl).setName("周线 CSV").addText((text) => text.setValue(this.oneWeek).onChange((value) => this.oneWeek = value));
    const footer = this.contentEl.createDiv({ cls: "ob-modal-footer" });
    footer.createEl("button", { text: "计算并写入", cls: "mod-cta" }).onclick = async () => {
      try {
        await this.plugin.calculateSignalsFromCsv({ subject: this.subject, symbol: this.symbol, oneHour: this.oneHour, oneDay: this.oneDay, oneWeek: this.oneWeek });
        this.close();
      } catch (error) { new Notice(error instanceof Error ? error.message : String(error)); }
    };
  }
  private fillTemplate(): void {
    const template = this.plugin.settings.marketCsvTemplate;
    if (!template || !this.symbol) return;
    this.oneHour ||= template.replaceAll("{symbol}", this.symbol).replaceAll("{timeframe}", "one_hour");
    this.oneDay ||= template.replaceAll("{symbol}", this.symbol).replaceAll("{timeframe}", "one_day");
    this.oneWeek ||= template.replaceAll("{symbol}", this.symbol).replaceAll("{timeframe}", "one_week");
  }
}
