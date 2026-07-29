# 开发、测试与发布

## 插件

```bash
node apps/obsidian-plugin/scripts/build.mjs
node apps/obsidian-plugin/scripts/test.mjs
node apps/obsidian-plugin/scripts/package.mjs
```

构建器把 TypeScript 模块打包成一个 CommonJS `main.js`，仅把 `obsidian` 保留为运行时外部模块。安装包位于：

```text
apps/obsidian-plugin/release/ob-stock-review/
```

安装完整 npm 开发依赖后，还可使用：

```bash
npm install
npm run typecheck --workspace apps/obsidian-plugin
npm run build:esbuild --workspace apps/obsidian-plugin
npm run test:vitest --workspace apps/obsidian-plugin
```

## 外部服务

```bash
cd services/stock-review-service
uv sync --extra dev
uv run pytest
uv run stock-review serve
```

## 示例 Vault 与隔离验收

```bash
make demo
PYTHONPATH=services/stock-review-service/src python scripts/validate_example_vault.py
```

验收脚本检查业务文件只生成在 `0-交易复盘/`、外部诱饵记录不会进入扫描、Bases 带目录过滤、内部 Wiki Link 使用完整管理路径，以及示例插件版本与仓库版本一致。

## Schema 变更纪律

任何业务字段或枚举变更，需要检查：

1. `contracts/`；
2. Pydantic models；
3. Obsidian 表单与固定选项；
4. AI Skill；
5. 示例和测试；
6. 文档；
7. OpenAPI。

## 版本

- 插件版本：`manifest.json`、`versions.json`、插件 package version；
- 服务版本：`pyproject.toml` 和 `stock_review_service.__version__`；
- Skill 版本：各自 `skill.yaml`；
- 信号规则：`technical-signals-v1`；
- 方法版本：`trade-method-v1`。

## GitHub Actions

CI 在 Linux 上执行：插件 bundle/test/package、Python compile/test、演示 Vault 重建、`0-交易复盘/` 隔离验收，以及敏感文件扫描。
