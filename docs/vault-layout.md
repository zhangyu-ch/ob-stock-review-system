# Vault 目录与隔离规范

## 1. 固定业务根目录

OB Stock Review 在一个 Obsidian Vault 中只管理：

```text
0-交易复盘/
```

这个名称是 V1 数据合同的一部分，不是普通的可配置路径。插件设置只允许修改该目录下面的子目录。

## 2. 完整目录

```text
<Vault>/
├─ 0-交易复盘/
│  ├─ README.md
│  ├─ 00-System/
│  │  ├─ Bases/
│  │  ├─ Templates/
│  │  └─ ob-stock-review.json
│  ├─ 01-Daily/
│  ├─ 10-Entities/
│  │  ├─ Stocks/
│  │  ├─ Analysts/
│  │  ├─ Institutions/
│  │  ├─ Markets/
│  │  └─ Classifications/
│  ├─ 20-Sources/
│  │  ├─ Chat/
│  │  └─ Items/
│  ├─ 30-Analysis/
│  │  ├─ Candidates/
│  │  ├─ Analyst/
│  │  ├─ Self/
│  │  └─ Comparisons/
│  ├─ 40-Market/
│  │  ├─ Markets/
│  │  ├─ Sectors/
│  │  ├─ Tracking/
│  │  └─ Signals/
│  ├─ 50-Trading/
│  │  ├─ Cases/
│  │  ├─ Plans/
│  │  └─ Evaluations/
│  ├─ 60-ReviewQueue/
│  │  ├─ Classifications/
│  │  └─ Summaries/
│  └─ Assets/
│     └─ Signals/
├─ 项目A/                         与本系统无关
├─ 项目B/                         与本系统无关
└─ .obsidian/plugins/
   └─ ob-stock-review/            Obsidian 插件运行目录
```

`.obsidian/plugins/ob-stock-review/` 是 Obsidian 加载插件所要求的技术性位置，不保存股票研究业务数据。其余系统生成内容全部进入 `0-交易复盘/`。

## 3. 隔离合同

### 写入边界

- 所有插件写入路径都先转换为 `0-交易复盘/<relative-path>`。
- `..`、绝对路径和离开业务根目录的更新会被拒绝。
- 外部服务的 `VaultRepository` 也执行同样的边界校验。
- 图表输出固定在 `0-交易复盘/Assets/Signals/`。

### 读取与查询边界

- 插件枚举 Markdown 时只保留路径位于 `0-交易复盘/` 的文件。
- 按 UID、类型、basename 或 Wiki Link 查找时只在业务根目录内匹配。
- 外部服务 `scan()` 只递归扫描该业务根目录。
- 所有随附 `.base` 文件都带全局过滤：

```yaml
filters:
  and:
    - 'is_template != true'
    - 'file.inFolder("0-交易复盘")'
```

### 链接边界

系统生成完整路径链接：

```text
[[0-交易复盘/10-Entities/Stocks/600519-贵州茅台|贵州茅台]]
```

不会生成仅靠 basename 匹配的：

```text
[[600519-贵州茅台]]
```

这样即使其他项目中存在同名文件，关系解析仍指向交易复盘目录。

## 4. 初始化

在 Obsidian 命令面板运行：

```text
OB Stock Review: 初始化 0-交易复盘 数据目录
```

插件只会创建缺失的业务子目录、模板、Bases 和当天复盘页，不会删除、重命名或移动其他目录。

外部程序使用：

```bash
stock-review init-vault /absolute/path/to/vault
```

参数是 Vault 根目录。也兼容直接传入 `/absolute/path/to/vault/0-交易复盘`，但文档和自动化统一推荐传 Vault 根目录。

## 5. 与 V0.1.0 原型数据共存

V0.1.1 不自动移动 Vault 根目录下可能存在的 `01-Daily/`、`30-Analysis/` 等旧原型目录，因为这些名称可能属于其他项目。升级时先备份，再人工确认哪些文件属于旧交易复盘系统，然后移动到 `0-交易复盘/` 的对应子目录。

移动后应运行：

1. “初始化 0-交易复盘 数据目录”；
2. “刷新重点跟踪规则”；
3. 检查旧笔记中的短 Wiki Link，必要时改为完整管理路径；
4. 打开各 `.base` 文件并确认视图只显示业务目录中的记录。

## 6. 自动化验收

V1.1 的测试覆盖：

- 业务目录外的同类型 Markdown 不会被扫描；
- 外部同名文件不会被 UID、类型和 basename 查询选中；
- 对外部文件的 frontmatter 更新与 AI 摘要替换会被拒绝；
- `../` 路径穿越会被拒绝；
- 直接传 Vault 根目录和直接传管理目录都能得到一致的业务根路径。
