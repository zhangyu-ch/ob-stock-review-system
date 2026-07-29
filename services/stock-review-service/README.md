# OB Stock Review Service

`stock-review-service` 是 OB 股票复盘系统的外部处理层。所有 Vault 读写固定限定到 `<Vault>/0-交易复盘/`，不会扫描或修改同一 Vault 的其他目录。它提供 FastAPI 和 Typer CLI，负责：

- 飞书聊天 JSON/NDJSON 的只读标准化；
- 图片/文件资产落盘及可选视觉 AI 派生描述；
- 聊天分段、观点候选生成与 AI 审核；
- 逐分析师观点对照、交易计划草拟、每日摘要；
- MACD、MA10/20/60、KDJ、RSI14、多周期共振和 RSI 双栏图；
- 重点跟踪刷新；
- 观点、交易和信号评估接口。

## 安装

```bash
python -m venv .venv
source .venv/bin/activate
python -m pip install -e '.[dev]'
```

也可使用 `uv sync --extra dev`。

## 启动

```bash
stock-review serve
curl http://127.0.0.1:8765/health
```

默认使用确定性 `mock` AI；配置 `OBSR_OPENAI_API_KEY` 和 `OBSR_AI_PROVIDER=openai` 后启用结构化模型输出。所有密钥必须保存在环境变量或未提交的 `.env` 中。

## 常用 CLI

```bash
stock-review init-vault /path/to/vault  # 自动创建 /path/to/vault/0-交易复盘
stock-review normalize-feishu raw-chat.json data/conversation --conversation-name 股票研究群
stock-review analyze-chat-images data/conversation
stock-review process-chat data/conversation /path/to/vault --review-date 2026-07-27
stock-review signals-csv 600519.SS '[[600519-贵州茅台|贵州茅台]]' one_day bars.csv
stock-review validate-vault /path/to/vault
```

完整说明见仓库根目录的 `README.md` 与 `docs/`。


## Vault 路径约定

所有接受 Vault 路径的 CLI 参数默认传入 Vault 根目录。仓库层自动把业务路径限定到 `0-交易复盘/`；绝对子路径和 `..` 路径穿越会被拒绝。为了兼容脚本，也允许直接传入以 `0-交易复盘` 命名的管理目录。
