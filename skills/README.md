# AI Skills

该目录是 AI 行为的版本化维护源，而不是把全部规则堆进单一 Prompt。每个 Skill 均包含：

- `skill.yaml`：名称、版本和提示词入口；
- `SKILL.md`：系统约束与领域规则；
- `prompt.md`：具体任务提示；
- `examples/`：人工筛选的示例与回归样本入口。

当前 Skill：

| Skill | 用途 |
|---|---|
| `viewpoint-generator` | 从聊天 Source Item 拆分观点候选并标注对象、方向、周期、证据 |
| `viewpoint-reviewer` | 独立检查候选的证据、实体、方向和周期 |
| `viewpoint-comparison` | 将我的观点与每名分析师逐个比较，默认简洁输出 |
| `trade-plan-generator` | 按方案 D 生成结构化交易计划草稿，不替代人工风险决策 |
| `daily-summary` | 只基于已审核数据生成每日摘要草稿 |
| `image-evidence` | 从保留的原图生成 OCR/图像说明；不覆盖原图，不确定内容要求人工复核 |

生产版本由各 Skill 的 `skill.yaml` 管理。人工反馈写入 `data/audit/human-feedback.jsonl`，经筛选后再进入示例或回归集。详见 `docs/ai-maintenance.md`。
