import {
  App,
  FileSystemAdapter,
  normalizePath,
  TFile,
  TFolder
} from "obsidian";
import type { OBStockReviewSettings, VaultRecord } from "./types";
import { MANAGED_ROOT_FOLDER } from "./constants";
import { linkBasename, linkTarget, nowIso, resolveSubjectCandidates, sanitizeFilename, today, uid } from "./lib/utils";

function clean(value: unknown): unknown {
  if (value === undefined) return null;
  if (Array.isArray(value)) return value.map(clean);
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.entries(value as Record<string, unknown>).filter(([, item]) => item !== undefined).map(([key, item]) => [key, clean(item)]));
  }
  return value;
}

export class VaultRepository {
  constructor(
    private readonly app: App,
    private readonly settings: () => OBStockReviewSettings
  ) {}

  getRootFolder(): string {
    return MANAGED_ROOT_FOLDER;
  }

  private cleanRelativePath(path: string): string {
    const raw = path.replaceAll("\\", "/").trim().replace(/^\/+|\/+$/g, "");
    const parts = raw.split("/").filter((part) => part && part !== ".");
    if (parts.includes("..")) throw new Error(`路径不能离开 ${MANAGED_ROOT_FOLDER}`);
    if (parts[0] === MANAGED_ROOT_FOLDER) parts.shift();
    return parts.join("/");
  }

  managedPath(path = ""): string {
    const relative = this.cleanRelativePath(path);
    return normalizePath(relative ? `${MANAGED_ROOT_FOLDER}/${relative}` : MANAGED_ROOT_FOLDER);
  }

  isManagedPath(path: string): boolean {
    const normalized = normalizePath(path);
    return normalized === MANAGED_ROOT_FOLDER || normalized.startsWith(`${MANAGED_ROOT_FOLDER}/`);
  }

  isManagedFile(file: TFile): boolean {
    return this.isManagedPath(file.path);
  }

  private managedMarkdownFiles(): TFile[] {
    return this.app.vault.getMarkdownFiles().filter((file) => this.isManagedFile(file));
  }

  linkForFile(file: TFile, alias = file.basename): string {
    if (!this.isManagedFile(file)) throw new Error(`拒绝链接 ${MANAGED_ROOT_FOLDER} 之外的文件`);
    const target = file.path.replace(/\.md$/, "");
    return `[[${target}|${alias}]]`;
  }

  linkForManagedPath(path: string, alias?: string): string {
    const target = this.managedPath(path).replace(/\.md$/, "");
    const display = alias ?? target.split("/").at(-1) ?? target;
    return `[[${target}|${display}]]`;
  }

  findByBasename(basename: string, type?: string): TFile | null {
    return this.managedMarkdownFiles().find((file) => {
      if (file.basename !== basename) return false;
      if (!type) return true;
      return this.getRecord(file).frontmatter.type === type;
    }) ?? null;
  }

  getAbsoluteVaultPath(): string | null {
    const adapter = this.app.vault.adapter;
    return adapter instanceof FileSystemAdapter ? adapter.getBasePath() : null;
  }

  getAbsoluteManagedRootPath(): string | null {
    const vault = this.getAbsoluteVaultPath();
    return vault ? normalizePath(`${vault}/${MANAGED_ROOT_FOLDER}`) : null;
  }

  getAbsoluteManagedPath(path: string): string | null {
    const vault = this.getAbsoluteVaultPath();
    return vault ? normalizePath(`${vault}/${this.managedPath(path)}`) : null;
  }

  async ensureFolder(path: string): Promise<void> {
    const normalized = this.managedPath(path);
    const existing = this.app.vault.getAbstractFileByPath(normalized);
    if (existing instanceof TFolder) return;
    const parts = normalized.split("/");
    let current = "";
    for (const part of parts) {
      current = current ? `${current}/${part}` : part;
      if (!this.app.vault.getAbstractFileByPath(current)) {
        await this.app.vault.createFolder(current);
      }
    }
  }

  private frontmatterText(frontmatter: Record<string, unknown>): string {
    const data = clean(frontmatter) as Record<string, unknown>;
    return Object.entries(data).map(([key, value]) => `${key}: ${this.yamlScalar(value)}`).join("\n");
  }

  private yamlScalar(value: unknown): string {
    if (value === null || value === undefined) return "null";
    if (typeof value === "number" || typeof value === "boolean") return String(value);
    // JSON flow collections and JSON strings are valid YAML 1.2. Quoting all
    // strings prevents dates, stock codes and enum values from being coerced.
    return JSON.stringify(value);
  }

  async createNote(
    folder: string,
    filename: string,
    frontmatter: Record<string, unknown>,
    body: string,
    open = true
  ): Promise<TFile> {
    await this.ensureFolder(folder);
    const base = sanitizeFilename(filename);
    let path = this.managedPath(`${folder}/${base}.md`);
    let index = 2;
    while (this.app.vault.getAbstractFileByPath(path)) {
      path = this.managedPath(`${folder}/${base}-${index}.md`);
      index += 1;
    }
    const content = `---\n${this.frontmatterText(frontmatter)}\n---\n\n${body.trim()}\n`;
    const file = await this.app.vault.create(path, content);
    if (open) await this.app.workspace.getLeaf(false).openFile(file);
    return file;
  }

  async ensureTextFile(path: string, content: string): Promise<TFile> {
    const normalized = this.managedPath(path);
    const existing = this.app.vault.getAbstractFileByPath(normalized);
    if (existing instanceof TFile) return existing;
    const slash = normalized.lastIndexOf("/");
    if (slash > 0) await this.ensureFolder(normalized.slice(0, slash));
    return this.app.vault.create(normalized, content.endsWith("\n") ? content : `${content}\n`);
  }

  async updateFrontmatter(file: TFile, updates: Record<string, unknown>): Promise<void> {
    if (!this.isManagedFile(file)) throw new Error(`拒绝修改 ${MANAGED_ROOT_FOLDER} 之外的文件`);
    await this.app.fileManager.processFrontMatter(file, (frontmatter) => {
      for (const [key, value] of Object.entries(updates)) {
        if (value === undefined) delete frontmatter[key];
        else frontmatter[key] = clean(value);
      }
    });
  }

  getRecord(file: TFile): VaultRecord {
    if (!this.isManagedFile(file)) throw new Error(`拒绝读取 ${MANAGED_ROOT_FOLDER} 之外的文件`);
    return {
      file,
      frontmatter: { ...(this.app.metadataCache.getFileCache(file)?.frontmatter ?? {}) }
    };
  }

  listByType(type: string): VaultRecord[] {
    return this.managedMarkdownFiles()
      .filter((file) => !file.path.startsWith(`${MANAGED_ROOT_FOLDER}/00-System/Templates/`))
      .map((file) => this.getRecord(file))
      .filter((record) => record.frontmatter.is_template !== true && record.frontmatter.type === type);
  }

  listByDate(type: string, reviewDate: string): VaultRecord[] {
    return this.listByType(type).filter((record) => String(record.frontmatter.review_date ?? record.frontmatter.date ?? "") === reviewDate);
  }

  findByUid(value: string): VaultRecord | null {
    return this.managedMarkdownFiles()
      .map((file) => this.getRecord(file))
      .find((record) => record.frontmatter.uid === value) ?? null;
  }

  findByLink(value: string): TFile | null {
    const target = normalizePath(linkTarget(value).replace(/\.md$/, ""));
    if (!target) return null;
    if (target.includes("/") && !this.isManagedPath(target)) return null;
    if (this.isManagedPath(target)) {
      const direct = this.app.vault.getAbstractFileByPath(normalizePath(`${target}.md`));
      if (direct instanceof TFile && this.isManagedFile(direct)) return direct;
    }
    // Bare links are resolved only by basename inside the managed root. We do
    // not ask Obsidian to resolve them globally because another Vault project
    // may contain a note with the same name.
    const basename = linkBasename(value);
    return this.managedMarkdownFiles().find((file) => file.basename === basename) ?? null;
  }

  async openRecord(record: VaultRecord): Promise<void> {
    await this.app.workspace.getLeaf(false).openFile(record.file);
  }

  async createDailyReview(reviewDate = today()): Promise<TFile> {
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
        : this.linkForManagedPath(`${this.settings().folders.markets}/${sanitizeFilename(marketName)}.md`, marketName),
      review_status: "open",
      opened_at: nowIso(),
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

  async replaceAiSummary(file: TFile, markdown: string, metadata: Record<string, unknown>): Promise<void> {
    if (!this.isManagedFile(file)) throw new Error(`拒绝修改 ${MANAGED_ROOT_FOLDER} 之外的文件`);
    const content = await this.app.vault.read(file);
    const start = "<!-- OB-AI-SUMMARY:START -->";
    const end = "<!-- OB-AI-SUMMARY:END -->";
    const startIndex = content.indexOf(start);
    const endIndex = content.indexOf(end);
    const block = `${start}\n${markdown.trim()}\n${end}`;
    let updated = content;
    if (startIndex >= 0 && endIndex > startIndex) {
      updated = content.slice(0, startIndex) + block + content.slice(endIndex + end.length);
    } else {
      updated = `${block}\n\n${content}`;
    }
    await this.app.vault.modify(file, updated);
    await this.updateFrontmatter(file, metadata);
  }

  async ensureEntity(folder: string, filename: string, frontmatter: Record<string, unknown>): Promise<TFile> {
    await this.ensureFolder(folder);
    const path = this.managedPath(`${folder}/${sanitizeFilename(filename)}.md`);
    const existing = this.app.vault.getAbstractFileByPath(path);
    if (existing instanceof TFile) return existing;
    return this.createNote(folder, filename, frontmatter, `# ${filename}`, false);
  }

  async createSelfAnalysis(data: Record<string, any>, body: string): Promise<TFile> {
    const recordUid = data.uid ?? uid("ana");
    const chain = data.viewpoint_chain_id ?? uid("chain");
    const reviewDate = data.review_date ?? today();
    const selfFile = await this.ensureEntity(this.settings().folders.analysts, "我", {
      type: "entity.analyst", analyst_name: "我", author_role: "self", created_at: nowIso(), updated_at: nowIso()
    });
    const subjectFile = this.findByLink(String(data.subject ?? ""));
    if (!subjectFile) throw new Error(`分析对象必须选择 ${MANAGED_ROOT_FOLDER}/ 内已经存在的实体`);
    const classificationLinks = (data.classifications ?? []).flatMap((value: string) => {
      const file = this.findByLink(value) ?? this.findByBasename(linkBasename(value), "classification.entity");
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
      decision_at: data.decision_at ?? nowIso(),
      as_of: data.as_of ?? nowIso(),
      ingested_at: nowIso(),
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
      reviewed_at: data.reviewed_at ?? nowIso(),
      created_at: nowIso(),
      updated_at: nowIso()
    };
    const filename = `${reviewDate} ${linkBasename(frontmatter.subject)} ${data.headline}`;
    const file = await this.createNote(this.settings().folders.selfAnalysis, filename, frontmatter, body);
    await this.updateFrontmatter(file, { latest_viewpoint: this.linkForFile(file) });
    return file;
  }

  async approveCandidate(candidateFile: TFile, corrected: Record<string, any> = {}): Promise<TFile> {
    const candidate = { ...this.getRecord(candidateFile).frontmatter, ...corrected };
    const authorName = String(candidate.author_name ?? "未知分析师");
    const analystFilename = `分析师-${authorName}`;
    const analystFile = await this.ensureEntity(this.settings().folders.analysts, analystFilename, {
      type: "entity.analyst",
      analyst_name: authorName,
      created_at: nowIso(),
      updated_at: nowIso()
    });
    const resolution = resolveSubjectCandidates(candidate.subjects ?? [candidate.subject], String(candidate.scope ?? "stock"));
    let subjectLink = this.linkForManagedPath(`${this.settings().folders.classifications}/${sanitizeFilename(resolution.filename)}.md`, resolution.displayName);
    if (String(candidate.scope ?? "stock") === "stock") {
      const stockFile = await this.ensureEntity(this.settings().folders.stocks, resolution.filename, {
        type: "entity.stock",
        uid: uid("stock"),
        stock_name: resolution.displayName,
        stock_code: resolution.stockCode ?? null,
        tracking_status: "inactive",
        unique_analyst_count: 0,
        created_at: nowIso(),
        updated_at: nowIso()
      });
      subjectLink = this.linkForFile(stockFile, resolution.displayName);
    } else if (String(candidate.scope ?? "stock") === "market") {
      const marketFile = await this.ensureEntity(this.settings().folders.markets, resolution.filename, {
        type: "entity.market", market_name: resolution.displayName, created_at: nowIso(), updated_at: nowIso()
      });
      subjectLink = this.linkForFile(marketFile, resolution.displayName);
    } else {
      const classificationFile = this.findByBasename(resolution.filename, "classification.entity");
      if (classificationFile) subjectLink = this.linkForFile(classificationFile, resolution.displayName);
    }
    const subjectName = resolution.displayName;
    const source = this.findByUid(String(candidate.source_item_id ?? ""));
    const recordUid = uid("ana");
    const reviewDate = String(candidate.review_date ?? today());
    const classifications: string[] = [];
    for (const item of Array.isArray(candidate.classifications) ? candidate.classifications : []) {
      const name = String(item?.display_name ?? item?.raw_text ?? item);
      if (!name) continue;
      const existing = this.findByBasename(name, "classification.entity");
      if (existing) classifications.push(this.linkForFile(existing, name));
      else {
        await this.createClassificationCandidate(name, candidateFile, item);
      }
    }
    let institutionLink: string | null = null;
    if (candidate.institution) {
      const name = String(candidate.institution);
      const institutionFile = await this.ensureEntity(this.settings().folders.institutions, name, {
        type: "entity.institution", institution_name: name, created_at: nowIso(), updated_at: nowIso()
      });
      institutionLink = this.linkForFile(institutionFile, name);
    }
    const frontmatter = {
      schema_version: 1,
      type: "analysis.record",
      uid: recordUid,
      viewpoint_chain_id: uid("chain"),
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
      decision_at: candidate.decision_at ?? candidate.generated_at ?? nowIso(),
      as_of: candidate.as_of ?? candidate.generated_at ?? nowIso(),
      ingested_at: candidate.generated_at ?? nowIso(),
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
      reviewed_at: nowIso(),
      created_at: nowIso(),
      updated_at: nowIso()
    };
    const claims = Array.isArray(candidate.claims) ? candidate.claims : [];
    const body = `# ${candidate.headline}

## 观点摘要

${candidate.headline}

## 核心论点

${claims.length ? claims.map((claim: any) => `- ${claim.summary ?? claim}`).join("\n") : "- 待补充"}

## 催化剂

${(candidate.catalysts ?? []).map((item: string) => `- ${item}`).join("\n") || "- 无明确提取"}

## 风险

${(candidate.risks ?? []).map((item: string) => `- ${item}`).join("\n") || "- 无明确提取"}

## 失效条件

${(candidate.invalidation_conditions ?? []).map((item: string) => `- ${item}`).join("\n") || "- 无明确提取"}

## 原始证据

${(candidate.evidence_message_ids ?? []).map((item: string) => `- ${item}`).join("\n")}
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

  async createClassificationCandidate(name: string, sourceFile: TFile, raw: unknown): Promise<TFile> {
    const existing = this.listByType("classification.candidate").find((record) => record.frontmatter.candidate_name === name && record.frontmatter.review_status !== "human_rejected");
    if (existing) return existing.file;
    return this.createNote("60-ReviewQueue/Classifications", `分类候选-${name}`, {
      type: "classification.candidate",
      uid: uid("clscand"),
      candidate_name: name,
      suggested_type: "concept",
      source_analysis_candidate: this.linkForFile(sourceFile),
      raw_candidate: raw,
      review_status: "unreviewed",
      reviewed_at: null,
      created_at: nowIso()
    }, `# 分类候选：${name}\n\n请确认创建、合并、作为别名或拒绝。`, false);
  }

  async approveClassificationCandidate(file: TFile, action: "create" | "merge" | "alias" | "reject", target?: string, classificationType = "concept"): Promise<void> {
    const candidate = this.getRecord(file).frontmatter;
    const name = String(candidate.candidate_name);
    if (action === "create") {
      await this.ensureEntity(this.settings().folders.classifications, name, {
        type: "classification.entity",
        uid: uid("cls"),
        name,
        classification_type: classificationType,
        parent_classification: null,
        aliases: [],
        status: "active",
        review_status: "human_approved",
        reviewed_at: nowIso(),
        created_at: nowIso(),
        updated_at: nowIso()
      });
    } else if ((action === "merge" || action === "alias") && target) {
      const targetFile = this.findByLink(target);
      if (targetFile) {
        const aliases = this.getRecord(targetFile).frontmatter.aliases ?? [];
        await this.updateFrontmatter(targetFile, { aliases: Array.from(new Set([...aliases, name])), updated_at: nowIso() });
      }
    }
    const resolutionFile = target ? this.findByLink(target) : null;
    await this.updateFrontmatter(file, {
      review_status: action === "reject" ? "human_rejected" : "human_approved",
      reviewed_at: nowIso(),
      resolution_action: action,
      resolution_target: resolutionFile ? this.linkForFile(resolutionFile) : null
    });
  }

  async createRevision(file: TFile, changeType: string): Promise<TFile> {
    if (!this.isManagedFile(file)) throw new Error(`只能修订 ${MANAGED_ROOT_FOLDER}/ 内的观点`);
    const current = this.getRecord(file).frontmatter;
    if (current.type !== "analysis.record") throw new Error("当前笔记不是分析观点记录");
    const newUid = uid("ana");
    const chain = current.viewpoint_chain_id ?? uid("chain");
    const newFrontmatter: Record<string, any> = {
      ...current,
      uid: newUid,
      viewpoint_chain_id: chain,
      supersedes: this.linkForFile(file),
      superseded_by: null,
      latest_viewpoint: null,
      is_current: true,
      change_type: changeType,
      decision_at: nowIso(),
      as_of: nowIso(),
      review_date: today(),
      review_status: "unreviewed",
      reviewed_at: null,
      created_at: nowIso(),
      updated_at: nowIso()
    };
    delete newFrontmatter.position;
    const originalBody = (await this.app.vault.read(file)).replace(/^---[\s\S]*?---\n*/m, "");
    const newFile = await this.createNote(
      current.author_role === "self" ? this.settings().folders.selfAnalysis : this.settings().folders.analystAnalysis,
      `${today()} 修正 ${current.headline ?? file.basename}`,
      newFrontmatter,
      `> [!info] 基于 ${this.linkForFile(file)} 创建的新观点。\n\n${originalBody}`
    );
    const newLink = this.linkForFile(newFile);
    await this.updateFrontmatter(newFile, { latest_viewpoint: newLink, updated_at: nowIso() });
    await this.updateFrontmatter(file, { superseded_by: newLink, latest_viewpoint: newLink, is_current: false, updated_at: nowIso() });
    for (const record of this.listByType("analysis.record").filter((item) => item.frontmatter.viewpoint_chain_id === chain && item.file.path !== newFile.path)) {
      await this.updateFrontmatter(record.file, { latest_viewpoint: newLink, is_current: false });
    }
    await this.app.vault.append(file, `\n\n> [!warning] 观点已更新\n> 后续观点：${newLink}\n> 当前最新观点：${newLink}\n`);
    return newFile;
  }

  async writeComparison(data: Record<string, any>): Promise<TFile> {
    const analyst = String(data.analyst ?? "未知分析师");
    const analystBasename = linkBasename(analyst) || analyst;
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
      reviewed_at: data.generated_at ?? nowIso()
    };
    const sections: string[] = ["# 逐分析师观点对照", "", "## 整体结论", "", data.overall_conclusion ?? ""];
    const optional: Array<[string, unknown]> = [
      ["主要共同点", data.agreements],
      ["主要差异", data.differences],
      ["信息缺口", data.missing_information],
      ["周期差异", data.timeframe_differences],
      ["证据差异", data.evidence_differences],
      ["对交易计划的影响", data.trading_implications]
    ];
    for (const [heading, values] of optional) {
      if (Array.isArray(values) && values.length) sections.push("", `## ${heading}`, "", ...values.map((item) => `- ${item}`));
    }
    return this.createNote(this.settings().folders.comparisons, `${today()} 我的观点与${analystFile?.basename.replace(/^分析师-/, "") ?? analystBasename}对照`, frontmatter, sections.join("\n"), false);
  }

  async writeTradePlan(data: Record<string, any>, open = true): Promise<TFile> {
    const normalizeRelation = (value: unknown, label: string): string | null => {
      const raw = String(value ?? "").trim();
      if (!raw) return null;
      const file = this.findByLink(raw);
      if (!file) throw new Error(`${label}必须选择 ${MANAGED_ROOT_FOLDER}/ 内的笔记`);
      return this.linkForFile(file);
    };
    const normalizeRelations = (values: unknown, label: string): string[] =>
      (Array.isArray(values) ? values : []).map((value) => normalizeRelation(value, label)).filter((value): value is string => Boolean(value));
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
    const body = `# ${linkBasename(String(frontmatter.stock ?? data.stock))} 交易计划

## 核心假设

${data.primary_hypothesis ?? "待补充"}

## 触发条件

\`\`\`trade-conditions
${conditions}
\`\`\`

## 风险与失效

${data.invalidation_condition ?? "待补充"}

## 补全清单

${(data.deferred_fields ?? []).map((item: string) => `- [ ] ${item}`).join("\n") || "- 无"}
`;
    return this.createNote(this.settings().folders.tradePlans, `${data.review_date ?? today()} ${linkBasename(String(frontmatter.stock ?? data.stock))} 交易计划`, frontmatter, body, open);
  }

  async writeSignal(data: Record<string, any>): Promise<TFile> {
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

  async manualAddTracking(stock: string): Promise<TFile> {
    const existing = this.findByLink(stock);
    const name = linkBasename(stock) || stock;
    const entity = existing ?? await this.ensureEntity(this.settings().folders.stocks, name, {
      type: "entity.stock",
      stock_name: name,
      tracking_status: "active",
      tracking_source: "manual",
      manual_order: this.nextTrackingOrder(),
      created_at: nowIso(),
      updated_at: nowIso()
    });
    await this.updateFrontmatter(entity, { tracking_status: "active", tracking_source: "manual", removed_at: null, updated_at: nowIso() });
    return entity;
  }

  async manualRemoveTracking(file: TFile): Promise<void> {
    await this.updateFrontmatter(file, { tracking_status: "removed", removed_at: nowIso(), updated_at: nowIso() });
  }

  async writeStockTracking(data: Record<string, any>): Promise<TFile> {
    const stockTarget = linkTarget(String(data.stock ?? ""));
    const stockName = linkBasename(String(data.stock ?? "")) || String(data.stock ?? "未识别股票");
    const existing = this.listByDate("stock.tracking", String(data.review_date ?? today()))
      .find((record) => linkTarget(String(record.frontmatter.stock ?? "")) === stockTarget);
    if (existing) {
      await this.updateFrontmatter(existing.file, { ...data, updated_at: nowIso() });
      return existing.file;
    }
    const body = `# ${stockName}｜${data.review_date ?? today()} 跟踪\n\n## 当前状态\n\n- 小时线：${data.timeframe_1h_bias ?? "—"}\n- 日线：${data.timeframe_1d_bias ?? "—"}\n- 周线：${data.timeframe_1w_bias ?? "—"}\n- 多周期共振：${data.multi_timeframe_resonance ?? "—"}\n\n## 下一步动作\n\n${data.next_action ?? "待人工判断"}\n`;
    return this.createNote(this.settings().folders.tracking, `${data.review_date ?? today()} ${stockName} 跟踪`, data, body, false);
  }

  async refreshTrackingRules(): Promise<number> {
    const analystRecords = this.listByType("analysis.record")
      .filter((record) => record.frontmatter.author_role === "analyst" && ["human_approved", "human_corrected"].includes(String(record.frontmatter.review_status)));
    const byStock = new Map<string, VaultRecord[]>();
    for (const record of analystRecords) {
      if (String(record.frontmatter.scope) !== "stock") continue;
      const stock = linkTarget(record.frontmatter.subject);
      if (!stock) continue;
      byStock.set(stock, [...(byStock.get(stock) ?? []), record]);
    }
    let changed = 0;
    for (const [stock, records] of byStock) {
      const analysts = new Set(records.map((record) => linkTarget(record.frontmatter.primary_author) || String(record.frontmatter.primary_author ?? "")));
      const times = records.map((record) => Date.parse(String(record.frontmatter.decision_at ?? record.frontmatter.published_at ?? record.frontmatter.created_at ?? ""))).filter(Number.isFinite);
      const latest = times.length ? new Date(Math.max(...times)).toISOString() : null;
      const stockFile = this.findByLink(stock);
      const stockName = stockFile?.basename ?? linkBasename(stock);
      const entity = stockFile ?? await this.ensureEntity(this.settings().folders.stocks, stockName, {
        type: "entity.stock", stock_name: stockName, tracking_status: "inactive",
        unique_analyst_count: analysts.size, first_analyst_mention_at: null, last_analyst_mention_at: latest,
        created_at: nowIso(), updated_at: nowIso()
      });
      const fm = this.getRecord(entity).frontmatter;
      const removedAt = fm.removed_at ? Date.parse(String(fm.removed_at)) : null;
      const latestAt = latest ? Date.parse(latest) : null;
      let activate = false;
      let source = String(fm.tracking_source ?? "analyst_threshold");
      if (String(fm.tracking_status) !== "active" && analysts.size >= 2 && !removedAt) {
        activate = true; source = "analyst_threshold";
      }
      if (String(fm.tracking_status) === "removed" && removedAt && latestAt && latestAt > removedAt) {
        activate = true; source = "analyst_remention";
      }
      const updates: Record<string, unknown> = {
        unique_analyst_count: analysts.size, last_analyst_mention_at: latest, updated_at: nowIso()
      };
      if (activate) Object.assign(updates, {
        tracking_status: "active", tracking_source: source, reactivated_at: source === "analyst_remention" ? nowIso() : null,
        removed_at: null, manual_order: this.nextTrackingOrder()
      });
      await this.updateFrontmatter(entity, updates);
      changed += 1;
    }
    return changed;
  }

  nextTrackingOrder(): number {
    const orders = this.listByType("entity.stock").map((record) => Number(record.frontmatter.manual_order ?? 0));
    return Math.max(0, ...orders) + 1;
  }
}
