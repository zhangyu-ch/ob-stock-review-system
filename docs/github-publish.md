# GitHub 首次发布

仓库默认建议创建为 **private**，因为真实使用时可能涉及飞书聊天、研究资料和 AI 审核反馈。示例数据是合成数据，但运行时目录仍已通过 `.gitignore` 排除。

## 前提

1. 安装 GitHub CLI `gh`；
2. 执行 `gh auth login`；
3. 在仓库根目录确认 `git status` 干净。

## 一键创建并推送

```bash
./scripts/publish-github.sh
```

默认创建：

```text
<当前 GitHub 用户>/ob-stock-review-system
visibility: private
branch: main
```

自定义仓库名与可见性：

```bash
./scripts/publish-github.sh my-repo public
```

脚本会：

- 验证 GitHub CLI 登录状态；
- 拒绝发布包含未提交改动的工作区；
- 创建仓库或连接已存在的同名仓库；
- 添加 `origin`；
- 推送当前分支并设置 upstream。

不要把 PAT、API Key 或 Cookie 写进 remote URL、脚本、`.env.example` 或 Git 历史。
