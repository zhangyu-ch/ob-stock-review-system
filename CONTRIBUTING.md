# Contributing

1. 从 `main` 创建功能分支。
2. 不提交真实研究资料、聊天导出、密钥或个人 Vault。
3. Schema/枚举变化必须同步更新：`contracts/`、Pydantic 模型、插件表单、文档与测试。
4. AI Skill 变化必须增加或更新回归样本，不直接把未经人工确认的模型输出当作正例。
5. 提交前运行：

```bash
make test
make plugin-package
```

提交消息使用简洁的祈使句。Pull Request 说明应包含变更、原因、兼容性影响和验证方法。
