# 飞书聊天标准格式

## 会话包

```text
conversation/
  manifest.json
  messages.ndjson
  assets/
```

## manifest.json

至少包含：会话 ID、名称、导出时间、消息数量、资产数量、内容 Hash、采集命令和 CLI 版本。

## messages.ndjson

一行一条消息。核心字段：

```json
{
  "conversation_id": "oc_xxx",
  "message_id": "om_xxx",
  "sequence": 123,
  "sent_at": "2026-07-27T09:30:00+08:00",
  "speaker": {
    "source_speaker_id": "ou_xxx",
    "display_name": "张三",
    "entity_id": "analyst_zhangsan"
  },
  "content": [
    {"type": "text", "text": "观点文字"},
    {"type": "image", "asset_id": "asset_sha256_xxx"}
  ],
  "reply_to_message_id": null,
  "quoted_message_ids": [],
  "raw_hash": "sha256:...",
  "ingested_at": "2026-07-27T10:00:00+08:00"
}
```

`content` 是有序数组，不能把文字和图片拆成无顺序字段。

## 图片

原图保存在 `assets/`。OCR 和 AI 图片描述是派生字段，必须记录处理版本，不能覆盖原始图片。

## 消息分段

V1 按说话人、时间间隔和回复关系形成 `source.item`。每个来源单元保留：

- 起止消息 ID；
- 全部证据消息 ID；
- 起止时间；
- 说话人；
- 文字聚合；
- 图片资产 ID。

AI 再从 Source Item 中拆成原子观点候选。
