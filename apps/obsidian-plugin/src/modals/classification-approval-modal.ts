import { App, Modal, Notice, Setting, TFile } from "obsidian";
import type { VaultRepository } from "../vault-repository";
import { NoteSuggest } from "./note-suggest";

export class ClassificationApprovalModal extends Modal {
  private action: "create" | "merge" | "alias" | "reject" = "create";
  private target = "";
  private type = "concept";

  constructor(app: App, private readonly repository: VaultRepository, private readonly file: TFile) {
    super(app);
  }

  onOpen(): void {
    const data = this.repository.getRecord(this.file).frontmatter;
    this.titleEl.setText(`审核分类候选：${data.candidate_name ?? this.file.basename}`);
    new Setting(this.contentEl).setName("处理方式").addDropdown((dropdown) => dropdown
      .addOptions({ create: "创建新实体", merge: "合并至已有实体", alias: "作为已有实体别名", reject: "拒绝" })
      .setValue(this.action)
      .onChange((value) => this.action = value as typeof this.action));
    new Setting(this.contentEl).setName("分类类型").addDropdown((dropdown) => dropdown
      .addOptions({ sw_l1: "申万一级行业", sw_l2: "申万二级行业", custom_theme: "自定义主题板块", concept: "概念" })
      .setValue(this.type)
      .onChange((value) => this.type = value));
    new Setting(this.contentEl).setName("合并/别名目标").addText((text) => {
      text.setValue(this.target).onChange((value) => this.target = value);
      new NoteSuggest(this.app, text.inputEl, this.repository.getRootFolder(), (file) => this.app.metadataCache.getFileCache(file)?.frontmatter?.type === "classification.entity");
    });
    const footer = this.contentEl.createDiv({ cls: "ob-modal-footer" });
    footer.createEl("button", { text: "取消" }).onclick = () => this.close();
    footer.createEl("button", { text: "确认", cls: "mod-cta" }).onclick = async () => {
      if ((this.action === "merge" || this.action === "alias") && !this.target) {
        new Notice("请选择目标分类实体");
        return;
      }
      await this.repository.approveClassificationCandidate(this.file, this.action, this.target, this.type);
      this.close();
    };
  }
}
