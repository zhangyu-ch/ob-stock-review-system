import { createRequire } from "node:module";
import { execFileSync } from "node:child_process";
import { readFile } from "node:fs/promises";
import path from "node:path";
import assert from "node:assert/strict";

const require = createRequire(import.meta.url);
let ts;
try { ts = require("typescript"); }
catch {
  const globalRoot = execFileSync("npm", ["root", "-g"], { encoding: "utf8" }).trim();
  ts = require(path.join(globalRoot, "typescript"));
}
const file = new URL("../src/lib/trade-plan-validation.ts", import.meta.url);
const source = await readFile(file, "utf8");
const js = ts.transpileModule(source, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS } }).outputText;
const module = { exports: {} };
new Function("module", "exports", "require", js)(module, module.exports, () => { throw new Error("unexpected require"); });
const { validateTradePlan } = module.exports;

function plan() {
  return {
    stock: "[[600519 贵州茅台]]", review_date: "2026-07-27", plan_status: "draft", priority: 3,
    direction: "long", holding_style: "swing", strategy_family: "trend_following", setup: "突破回踩",
    primary_analysis: "[[我的分析]]", trigger_groups: [{ id: "A", logic: "all", conditions: [{ id: "c1" }] }],
    entry_mode: "market_after_trigger", stop_mode: "thesis_invalidation", stop_description: "观点失效",
    cancellation_conditions: ["expired_without_trigger"], valid_from: "2026-07-27T15:00:00+08:00",
    validity_mode: "trading_days", validity_trading_days: 5, risk_control_mode: "position_cap_pct",
    position_cap_pct: 10, primary_hypothesis: "趋势延续", invalidation_condition: "跌破结构",
    expected_catalysts: [], deferred_fields: [], waived_fields: [], not_applicable_fields: []
  };
}
assert.equal(validateTradePlan(plan()).valid, true);
const missing = plan(); missing.trigger_groups[0].conditions = [];
assert.equal(validateTradePlan(missing).valid, false);
assert.ok(validateTradePlan(missing).missing.includes("触发条件"));
const inverted = plan(); inverted.entry_mode = "price_range"; inverted.entry_low = 101; inverted.entry_high = 99;
assert.ok(validateTradePlan(inverted).warnings.includes("入场下限大于上限"));

const utilsFile = new URL("../src/lib/utils.ts", import.meta.url);
const utilsSource = await readFile(utilsFile, "utf8");
const utilsJs = ts.transpileModule(utilsSource, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS } }).outputText;
const utilsModule = { exports: {} };
new Function("module", "exports", "require", utilsJs)(utilsModule, utilsModule.exports, () => { throw new Error("unexpected require"); });
const { today, nowIso, resolveSubjectCandidates, linkTarget, linkBasename } = utilsModule.exports;
assert.match(today(), /^\d{4}-\d{2}-\d{2}$/);
assert.match(nowIso(), /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}[+-]\d{2}:\d{2}$/);
assert.deepEqual(
  resolveSubjectCandidates([{ display_name: "600519" }, { display_name: "贵州茅台" }], "stock"),
  { filename: "600519-贵州茅台", displayName: "贵州茅台", stockCode: "600519" }
);
assert.deepEqual(resolveSubjectCandidates([{ display_name: "白酒" }], "sector"), { filename: "白酒", displayName: "白酒" });
assert.equal(linkTarget("[[0-交易复盘/10-Entities/Stocks/600519-贵州茅台|贵州茅台]]"), "0-交易复盘/10-Entities/Stocks/600519-贵州茅台");
assert.equal(linkTarget("[[0-交易复盘/20-Sources/Chat/记录#^msg-001|原文]]"), "0-交易复盘/20-Sources/Chat/记录");
assert.equal(linkBasename("[[0-交易复盘/10-Entities/Stocks/600519-贵州茅台|贵州茅台]]"), "600519-贵州茅台");

const constantsSource = await readFile(new URL("../src/constants.ts", import.meta.url), "utf8");
const repositorySource = await readFile(new URL("../src/vault-repository.ts", import.meta.url), "utf8");
const scaffoldSource = await readFile(new URL("../src/scaffold.ts", import.meta.url), "utf8");
const suggestSource = await readFile(new URL("../src/modals/note-suggest.ts", import.meta.url), "utf8");
const transpileCommonJs = (sourceText, filename) => ts.transpileModule(sourceText, {
  fileName: filename,
  compilerOptions: {
    target: ts.ScriptTarget.ES2022,
    module: ts.ModuleKind.CommonJS,
    importsNotUsedAsValues: ts.ImportsNotAsValues?.Remove ?? ts.ImportsNotUsedAsValues.Remove
  }
}).outputText;
const constantsModule = { exports: {} };
new Function("module", "exports", "require", transpileCommonJs(constantsSource, "constants.ts"))(
  constantsModule,
  constantsModule.exports,
  () => { throw new Error("unexpected constants require"); }
);
class MockTFile {
  constructor(filePath) {
    this.path = filePath;
    this.name = filePath.split("/").at(-1);
    this.basename = this.name.replace(/\.md$/, "");
    this.extension = "md";
  }
}
class MockTFolder {}
class MockFileSystemAdapter {}
const mockNormalizePath = (value) => value.replaceAll("\\", "/").replace(/\/{2,}/g, "/").replace(/^\.\//, "").replace(/\/$/, "");
const insideFile = new MockTFile("0-交易复盘/30-Analysis/Self/同名观点.md");
const outsideFile = new MockTFile("其他项目/同名观点.md");
const fileMap = new Map([[insideFile.path, insideFile], [outsideFile.path, outsideFile]]);
const fakeApp = {
  vault: {
    getMarkdownFiles: () => [outsideFile, insideFile],
    getAbstractFileByPath: (filePath) => fileMap.get(mockNormalizePath(filePath)) ?? null
  },
  metadataCache: {
    getFileCache: (candidate) => ({ frontmatter: candidate === insideFile
      ? { type: "analysis.record", uid: "inside" }
      : { type: "analysis.record", uid: "outside" } })
  }
};
const repositoryModule = { exports: {} };
new Function("module", "exports", "require", transpileCommonJs(repositorySource, "vault-repository.ts"))(
  repositoryModule,
  repositoryModule.exports,
  (request) => {
    if (request === "obsidian") return {
      FileSystemAdapter: MockFileSystemAdapter,
      normalizePath: mockNormalizePath,
      TFile: MockTFile,
      TFolder: MockTFolder
    };
    if (request === "./constants") return constantsModule.exports;
    if (request === "./lib/utils") return utilsModule.exports;
    throw new Error(`unexpected repository require: ${request}`);
  }
);
const { VaultRepository } = repositoryModule.exports;
const repository = new VaultRepository(fakeApp, () => constantsModule.exports.DEFAULT_SETTINGS);
assert.equal(repository.managedPath("01-Daily"), "0-交易复盘/01-Daily");
assert.equal(repository.managedPath("0-交易复盘/01-Daily"), "0-交易复盘/01-Daily");
assert.throws(() => repository.managedPath("../其他项目"), /不能离开/);
assert.deepEqual(repository.listByType("analysis.record").map((record) => record.frontmatter.uid), ["inside"]);
assert.throws(() => repository.getRecord(outsideFile), /拒绝读取/);
assert.equal(repository.findByLink("[[同名观点]]"), insideFile);
assert.equal(repository.findByLink("[[0-交易复盘/30-Analysis/Self/同名观点|同名观点]]"), insideFile);
assert.equal(repository.findByLink("[[其他项目/同名观点|同名观点]]"), null);
assert.match(constantsSource, /MANAGED_ROOT_FOLDER = "0-交易复盘"/);
assert.match(repositorySource, /拒绝修改 .*之外的文件/);
assert.match(repositorySource, /拒绝读取 .*之外的文件/);
assert.match(repositorySource, /managedMarkdownFiles\(\)/);
assert.match(repositorySource, /parts\.includes\("\.\."\)/);
assert.equal(repositorySource.includes("getFirstLinkpathDest"), false);
assert.match(scaffoldSource, /file\.inFolder\(\\"0-交易复盘\\"\)/);
assert.match(suggestSource, /file\.path\.startsWith\(prefix\)/);
assert.match(suggestSource, /file\.path\.replace\(\/\\\.md\$\//);

console.log("Plugin validation tests passed");
