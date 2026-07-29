import { createRequire } from "node:module";
import { execFileSync } from "node:child_process";
import { readdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import process from "node:process";

const require = createRequire(import.meta.url);
let ts;
try {
  ts = require("typescript");
} catch {
  const globalRoot = execFileSync("npm", ["root", "-g"], { encoding: "utf8" }).trim();
  ts = require(path.join(globalRoot, "typescript"));
}

const pluginRoot = path.resolve(new URL("..", import.meta.url).pathname);
const srcRoot = path.join(pluginRoot, "src");

async function walk(directory) {
  const output = [];
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const full = path.join(directory, entry.name);
    if (entry.isDirectory()) output.push(...await walk(full));
    else if (entry.name.endsWith(".ts") && !entry.name.endsWith(".d.ts")) output.push(full);
  }
  return output;
}

const modules = {};
const diagnostics = [];
for (const file of await walk(srcRoot)) {
  const source = await readFile(file, "utf8");
  const result = ts.transpileModule(source, {
    fileName: file,
    reportDiagnostics: true,
    compilerOptions: {
      target: ts.ScriptTarget.ES2022,
      module: ts.ModuleKind.CommonJS,
      moduleResolution: ts.ModuleResolutionKind.Node10,
      esModuleInterop: true,
      importsNotUsedAsValues: ts.ImportsNotUsedAsValues.Remove,
      sourceMap: false,
      inlineSourceMap: false,
      removeComments: false
    }
  });
  diagnostics.push(...(result.diagnostics ?? []));
  const id = path.relative(pluginRoot, file).replaceAll(path.sep, "/").replace(/\.ts$/, "");
  modules[id] = result.outputText;
}

const errors = diagnostics.filter((item) => item.category === ts.DiagnosticCategory.Error);
if (errors.length) {
  for (const error of errors) console.error(ts.flattenDiagnosticMessageText(error.messageText, "\n"));
  process.exit(1);
}

const entries = Object.entries(modules).map(([id, code]) => `${JSON.stringify(id)}: function(module, exports, require) {\n${code}\n}`).join(",\n");
const bundle = `/* OB Stock Review - self-contained plugin bundle */\n(function () {\n  const __nativeRequire = require;\n  const __modules = {\n${entries}\n  };\n  const __cache = Object.create(null);\n  function __resolve(request, parent) {\n    if (!request.startsWith('.')) return request;\n    const base = parent ? parent.slice(0, parent.lastIndexOf('/') + 1) : '';\n    const parts = (base + request).split('/');\n    const clean = [];\n    for (const part of parts) {\n      if (!part || part === '.') continue;\n      if (part === '..') clean.pop(); else clean.push(part);\n    }\n    return clean.join('/').replace(/\\.js$/, '');\n  }\n  function __require(request, parent = '') {\n    const id = __resolve(request, parent);\n    if (!request.startsWith('.')) return __nativeRequire(request);\n    if (__cache[id]) return __cache[id].exports;\n    const factory = __modules[id];\n    if (!factory) throw new Error('OB Stock Review bundle cannot resolve ' + request + ' from ' + parent + ' (' + id + ')');\n    const module = { exports: {} };\n    __cache[id] = module;\n    factory(module, module.exports, (child) => __require(child, id));\n    return module.exports;\n  }\n  module.exports = __require('./src/main', 'entry').default;\n})();\n`;
await writeFile(path.join(pluginRoot, "main.js"), bundle, "utf8");
console.log(`Built ${Object.keys(modules).length} modules -> ${path.join(pluginRoot, "main.js")}`);
