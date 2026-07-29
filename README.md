# OB Stock Review System

面向股票研究与每日复盘的 Obsidian 系统。第一版把飞书聊天记录、AI 观点拆分与审核、分析师/个人观点、小时/日/周技术信号、重点个股跟踪、结构化交易计划和每日复盘页面连接成一条可运行链路。

> 当前版本：`0.1.1`。默认以本地 `mock` AI 运行，配置 OpenAI API 后可切换到结构化模型输出。系统只辅助研究记录与复盘，不构成投资建议，也不会自动下单。

![设计总览](docs/assets/design-overview.png)

## 已落地能力

- **Obsidian 插件**：每日仪表盘、审核队列、固定选项观点表单、观点版本链、逐分析师对照、五步交易计划、历史补录、CSV 多周期信号、重点跟踪规则。
- **外部服务**：FastAPI + CLI，负责飞书聊天标准化、观点候选生成与 AI 审核、AI 对照、交易计划草拟、每日摘要、技术指标、RSI 图、后验评估接口。
- **AI Skills**：观点生成、观点审核、逐分析师对照、交易计划、每日摘要、图像证据六个版本化技能包；人工反馈写入审计日志，可筛选为下一版示例和回归样本。
- **数据合同**：字段字典、JSON Schema、表单规格、Bases 蓝图、OpenAPI 预留合同和完整设计文档。
- **Vault 隔离**：全部业务笔记、Bases、模板、图表和审核队列固定在 `0-交易复盘/`；插件和外部服务不会扫描或修改同一 Vault 的其他文件夹。
- **可回溯性**：正式观点保留消息级证据；旧观点不覆盖，新观点通过 `supersedes / superseded_by / latest_viewpoint` 形成链。
- **日期主线**：`published_at`、`decision_at`、`as_of`、`ingested_at`、`reviewed_at`、`review_date` 分开保存。

## 架构

```mermaid
flowchart LR
    A[飞书聊天记录\n文字 / 图片 / 回复] --> B[只读采集与标准化\nmanifest + NDJSON + assets]
    B --> C[Source Item 分段]
    C --> D[AI 观点候选]
    D --> E[AI 审核]
    E --> F[人工审核]
    F --> G[正式 Analysis Record]
    G --> H[逐分析师 AI 对照]
    G --> I[结构化交易计划]
    J[行情 CSV / 可选行情源] --> K[1h / 1d / 1w 信号]
    K --> I
    K --> L[个股跟踪]
    G --> L
    G --> M[每日复盘页]
    H --> M
    I --> M
    L --> M
```

## 仓库结构

```text
apps/obsidian-plugin/                 Obsidian 插件源码与安装包
services/stock-review-service/        FastAPI、CLI、AI 编排、信号与评估
skills/                               版本化 AI 技能包
contracts/                            Schema、字段、表单、Base、OpenAPI 合同
design/                               正式设计 V1 原始包与 HTML 总览
docs/                                 使用、开发、信号、AI 维护文档
examples/                             飞书与行情示例数据
example-vault/                        可直接打开查看的数据示例 Vault；业务数据位于 0-交易复盘/
scripts/                              安装、演示和服务启动脚本
```

## Obsidian Vault 存放边界

在任意已有 Obsidian Vault 中，本系统只管理一个固定目录：

```text
<Vault>/
├─ 0-交易复盘/                 本系统全部业务数据
│  ├─ 00-System/              Bases、模板和系统配置
│  ├─ 01-Daily/               每日复盘
│  ├─ 10-Entities/            股票、分析师、机构、市场、分类实体
│  ├─ 20-Sources/             飞书聊天快照和 Source Item
│  ├─ 30-Analysis/            候选、分析师观点、我的观点和逐人对照
│  ├─ 40-Market/              大盘、板块、信号和个股跟踪
│  ├─ 50-Trading/             交易案例、计划和评估
│  ├─ 60-ReviewQueue/         分类候选和摘要修订草稿
│  └─ Assets/Signals/         RSI 等生成图表
├─ 其他已有文件夹/             不扫描、不查询、不修改
└─ .obsidian/plugins/
   └─ ob-stock-review/         Obsidian 要求的插件运行文件；唯一技术性例外
```

隔离规则：

- 插件只创建、查询和修改 `0-交易复盘/` 内的业务文件；
- 外部 CLI 接收的是 Vault 根目录，写入时自动限定到 `0-交易复盘/`；
- 所有随附 Base 都带 `file.inFolder("0-交易复盘")` 全局过滤；
- 内部关系使用 `[[0-交易复盘/...|显示名]]` 完整路径，避免和其他文件夹中的同名笔记混淆；
- 子目录可以在插件设置中调整，但不能使用绝对路径或 `..` 离开固定根目录；
- V1 不会自动搬动 Vault 根目录中的旧文件，避免误迁移无关目录。

完整约定见 [Vault 目录与隔离规范](docs/vault-layout.md)。

## 快速开始

### 1. 准备环境

- Node.js 20+
- Python 3.11+
- 推荐安装 [uv](https://docs.astral.sh/uv/)
- Obsidian 桌面版
- 飞书/Lark CLI（只有在读取真实聊天时需要）

```bash
git clone https://github.com/zhangyu-ch/ob-stock-review-system.git
cd ob-stock-review-system
cp .env.example .env
```

### 2. 启动外部服务

推荐：

```bash
cd services/stock-review-service
uv sync --extra dev
uv run stock-review serve
```

也可以使用当前 Python 环境：

```bash
./scripts/run-service.sh
```

检查：

```bash
curl http://127.0.0.1:8765/health
```

默认 `OBSR_AI_PROVIDER=mock`，不需要 API Key。使用 OpenAI：

```dotenv
OBSR_AI_PROVIDER=openai
OBSR_OPENAI_API_KEY=...
OBSR_OPENAI_MODEL=gpt-5
```

密钥只放在 `.env` 或系统环境变量中；`.gitignore` 已排除所有 `.env` 文件。

### 3. 构建并安装 Obsidian 插件

```bash
make plugin-package
make install-plugin VAULT=/absolute/path/to/your/vault
```

或手工复制以下四个文件到：

```text
<Vault>/.obsidian/plugins/ob-stock-review/
```

文件位于：

```text
apps/obsidian-plugin/release/ob-stock-review/
  main.js
  manifest.json
  styles.css
  versions.json
```

在 Obsidian 中启用社区插件 **OB Stock Review**，然后执行命令：

```text
OB Stock Review: 初始化 0-交易复盘 数据目录
```

### 4. 跑通演示

```bash
make demo
```

然后用 Obsidian 打开 `example-vault/`。示例将全部业务文件放在 `0-交易复盘/`，并额外提供一个不会被系统读取的 `99-其他资料/` 用于验证隔离；示例包含聊天来源、两名分析师观点、我的观点、多周期信号、RSI 双栏图、个股跟踪、交易计划和每日页。

## 飞书聊天接入

V1 只接聊天记录。标准包格式：

```text
conversation/
  manifest.json
  messages.ndjson
  assets/
```

把现有飞书 CLI 输出转换为标准格式：

```bash
cd services/stock-review-service
uv run stock-review normalize-feishu \
  ../../examples/feishu/raw-chat.json \
  ../../data/conversations/demo \
  --conversation-name "股票研究群"
```

直接运行只读 CLI 命令并标准化：

```bash
uv run stock-review fetch-feishu \
  --command '<你的只读 lark/feishu CLI JSON 命令>' \
  --output-dir ../../data/conversations/latest \
  --conversation-name "股票研究群"
```

`fetch-feishu` 会拒绝包含常见写入语义的命令。真实 CLI 参数取决于你当前使用的 CLI 版本，系统不在源码中硬编码账号、令牌或具体聊天 ID。

生成 Source Item 和观点候选：

```bash
uv run stock-review process-chat \
  ../../data/conversations/latest \
  /absolute/path/to/vault \
  --review-date 2026-07-27
```

`/absolute/path/to/vault` 必须是 Vault 根目录；程序会自动写入其下的 `0-交易复盘/`，不会写入其他兄弟目录。

随后在 Obsidian 中打开 **OB 审核队列**，先 AI 审核，再人工通过、修改或拒绝。

## 多周期信号

正式周期：

- `one_hour`：最近完成的 60 分钟 K 线
- `one_day`：最近完成的日线
- `one_week`：只使用已经完成的周线，不使用当前未完成周线

V1 指标：

- MACD(12,26,9)：红/绿柱、柱体扩张/收缩、DIF 零轴位置
- MA10/20/60：排列、方向、价格位置、交叉事件
- KDJ(9,3,3)：金叉/死叉与超买/超卖区
- Wilder RSI14：数值、区间与趋势；生成上方股价、下方 RSI 的双栏图
- 单周期评分与 2/3、3/3 多周期共振

CSV 至少包含：

```text
timestamp,open,high,low,close,volume,completed
```

至少需要 65 根已完成 K 线。插件命令：

```text
OB Stock Review: 从 CSV 计算小时 / 日 / 周信号与 RSI 图
```

## 重点股票规则

股票满足任一条件进入重点跟踪：

1. 用户手工加入；
2. 历史上至少两名不同分析师提到过。

手工删除后不会因旧的“两名分析师”历史立即恢复；删除时间之后任意分析师再次提及，股票会重新加入并排到列表末尾。

## AI 与人工审核

正式笔记只保留：

```yaml
review_status: unreviewed | ai_reviewed | human_approved | human_corrected | human_rejected
reviewed_at: 2026-07-27T15:30:00+08:00
```

字段级差异、模型/提示词版本、AI 审核意见和人工最终结果写入本地审计日志：

```text
data/audit/human-feedback.jsonl
```

该目录默认不会提交到 Git。经人工筛选后可运行：

```bash
stock-review promote-feedback skills/<skill>/examples --skill-name viewpoint-generator
```

详见 [AI 维护手册](docs/ai-maintenance.md)。

## 开发与验证

```bash
make test
make plugin-build
make plugin-package
```

当前验证覆盖：

- 飞书消息标准化和会话打包
- 消息分段与观点候选
- AI mock 审核/对照/交易计划/每日摘要
- MACD、均线、KDJ、RSI 与双栏图
- 多周期共振
- 手工删除后的分析师重新提及恢复
- 交易计划最低可执行字段
- FastAPI health 与预留接口
- Obsidian 插件条件校验及 bundle 生成
- `0-交易复盘/` 路径穿越、外部同名文件、读写边界、Base 过滤和完整路径链接

## 安全与数据边界

- 飞书 CLI 只作为只读采集入口；不让 AI 直接回写飞书原始聊天。
- 原始图片和消息 ID 保留，OCR/图片描述是派生信息，不能替代原始资产。
- API Key、聊天导出、行情原始数据和人工反馈日志均被 `.gitignore` 排除。
- 外部服务默认只监听 `127.0.0.1`；如绑定外网地址，必须设置 `OBSR_API_TOKEN` 并自行配置 TLS/防火墙。
- 交易计划永远需要人工审核；系统不含券商下单功能。

## GitHub 首次发布

仓库默认建议使用私有可见性。完成 `gh auth login` 后，可在仓库根目录执行：

```bash
./scripts/publish-github.sh
```

脚本会创建 `ob-stock-review-system`、添加 `origin` 并推送 `main`。详见 [GitHub 首次发布说明](docs/github-publish.md)。

## 文档

- [系统架构](docs/architecture.md)
- [Vault 目录与隔离规范](docs/vault-layout.md)
- [日常使用手册](docs/user-manual.md)
- [插件安装与命令](docs/plugin.md)
- [飞书聊天标准格式](docs/feishu-chat-format.md)
- [技术信号规则](docs/signal-rules.md)
- [交易计划与字段补全](docs/trade-plan.md)
- [AI Skill 与反馈维护](docs/ai-maintenance.md)
- [开发与发布](docs/development.md)
- [正式设计 HTML](design/formal_design_v1.html)

## 版本状态

V1 已完成本地可运行实现。券商成交导入、全量行情仓库、定时评估调度、分析师/策略统计持久化等接口已预留，但不在 `0.1.1` 默认启用范围内。
