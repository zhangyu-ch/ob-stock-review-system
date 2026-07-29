# 系统架构

## 1. 目标

系统的首要产物是按日期组织的每日复盘页，包含：

1. 当日各分析师观点；
2. 大盘情况；
3. 板块情况；
4. 个股跟踪；
5. 我的交易计划；
6. 待验证和待处理事项；
7. 人工复盘结论。

每日页是聚合视图，不是唯一数据容器。每条来源、观点、信号和计划都是可独立查询的记录。

## 2. Vault 物理边界

所有业务对象固定存放在 `<Vault>/0-交易复盘/`。插件、外部服务和 Bases 都以这个目录作为查询与写入边界；同一个 Vault 中的其他知识库、项目目录和同名笔记不会进入本系统。系统生成的 Wiki Link 使用完整管理路径。详见 [Vault 目录与隔离规范](vault-layout.md)。

Obsidian 插件运行文件仍按平台要求位于 `<Vault>/.obsidian/plugins/ob-stock-review/`，但该目录不保存业务记录。

## 3. 分层

### 数据源层

- 飞书聊天：V1 唯一正式研究导入源。
- 行情 K 线：CSV 为稳定基础接口，可选 Yahoo provider。
- 人工输入：我的观点、计划补全、复盘结论。

### 标准化和 AI 层

- ChatMessage：固定 `时间 + 说话人 + content[]`。
- SourceItem：把连续消息和回复关系组成一个研究来源单元。
- 观点生成器：输出 `analysis.candidate`，不直接形成正式观点。
- AI 审核器：独立检查作者、对象、方向、周期和证据。
- 人工审核：最终确认正式 `analysis.record`。

### 知识对象层

| 对象 | 作用 |
|---|---|
| `classification.entity` | 申万一级/二级、自定义主题、概念统一实体 |
| `source.item` | 独立聊天研究来源 |
| `analysis.record` | 分析师或我的原子观点 |
| `analysis.comparison` | 我与单个分析师的简洁对照 |
| `signal.snapshot` | 单标的、单周期、单时点确定性信号 |
| `stock.tracking` | 某天的重点个股状态 |
| `market.snapshot` / `sector.snapshot` | 大盘和板块状态 |
| `trade.case` | 交易机会长期生命周期 |
| `trade.plan.snapshot` | 某天可回放的交易计划状态 |
| `evaluation.record` | 观点、计划和信号的后验评估 |
| `review.daily` | 每日聚合与最终复盘页 |

### 展示层

- 原生插件仪表盘：可操作、无需依赖 Bases 表达式。
- Obsidian Bases：每日、个股、板块、分析师、来源和审核历史视图。
- Markdown 实体页：所有数据仍是本地 Markdown/YAML。

## 4. 日期模型

| 字段 | 语义 |
|---|---|
| `published_at` | 原始资料发布时间 |
| `decision_at` | 观点真正形成时间，是防止补录前视偏差的关键字段 |
| `as_of` | 观点或状态针对的市场时点 |
| `ingested_at` | 资料进入本地系统的时间 |
| `reviewed_at` | AI 或人工审核完成时间 |
| `review_date` | 记录进入哪一天每日复盘页 |
| `created_at` | 本地文件创建时间 |
| `valid_from / valid_until` | 观点或计划有效区间 |

## 5. AI 边界

- AI 生成候选、审核意见、对照、计划草案和每日摘要。
- 确定性程序计算行情指标和信号。
- 用户负责正式观点、概念批准、计划审核、风险与仓位、最终复盘结论。
- 每个 AI 输出保留模型、Skill 版本和输入 Hash。

## 6. 不可变与版本链

观点始终新建，不覆盖旧观点：

```text
观点 A → 观点 B（修正）→ 观点 C（反转）
```

通过字段维护：

```yaml
viewpoint_chain_id:
supersedes:
superseded_by:
latest_viewpoint:
is_current:
```

插件命令负责双向维护，避免手工链接遗漏。

## 7. V1 之后的接口

以下合同已经保留，但不要求 V1 完成完整调度或持久化统计：

- 观点 1/5/20/60 日收益与超额收益；
- 交易计划理论结果和实际执行评估；
- 信号规则批量回测；
- 分析师、策略和信号统计；
- 券商成交导入；
- DuckDB/Parquet 大规模行情与评估层。
