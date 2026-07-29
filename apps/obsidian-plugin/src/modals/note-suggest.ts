import { AbstractInputSuggest, App, TFile } from "obsidian";

export class NoteSuggest extends AbstractInputSuggest<TFile> {
  constructor(
    app: App,
    private readonly targetInputEl: HTMLInputElement,
    private readonly rootFolder: string,
    private readonly predicate?: (file: TFile) => boolean
  ) {
    super(app, targetInputEl);
  }

  getSuggestions(query: string): TFile[] {
    const normalized = query.toLowerCase();
    const prefix = `${this.rootFolder}/`;
    return this.app.vault.getMarkdownFiles()
      .filter((file) => file.path === this.rootFolder || file.path.startsWith(prefix))
      .filter((file) => !this.predicate || this.predicate(file))
      .filter((file) => file.basename.toLowerCase().includes(normalized))
      .slice(0, 50);
  }

  renderSuggestion(file: TFile, el: HTMLElement): void {
    el.createDiv({ text: file.basename });
    el.createEl("small", { text: file.path });
  }

  selectSuggestion(file: TFile): void {
    const target = file.path.replace(/\.md$/, "");
    this.targetInputEl.value = `[[${target}|${file.basename}]]`;
    this.targetInputEl.trigger("input");
    this.close();
  }
}
