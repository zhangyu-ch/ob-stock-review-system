from __future__ import annotations

from datetime import UTC, datetime
from pathlib import Path

from stock_review_service.ai.orchestrator import AIOrchestrator
from stock_review_service.chat.feishu import normalize_feishu_messages
from stock_review_service.chat.package import read_conversation_package, write_conversation_package
from stock_review_service.chat.segmenter import segment_messages
from stock_review_service.models.analysis import ViewpointSplitRequest
from stock_review_service.settings import Settings


def test_feishu_chat_to_candidate(tmp_path: Path):
    payload = {
        "items": [
            {
                "message_id": "om_1",
                "chat_id": "oc_1",
                "create_time": "1760000000000",
                "sender": {"id": "ou_analyst", "name": "张三"},
                "msg_type": "text",
                "content": '{"text":"贵州茅台600519日线转强，MACD红柱扩大，中期看多。风险是跌破60日均线。"}',
            },
            {
                "message_id": "om_2",
                "chat_id": "oc_1",
                "create_time": "1760000060000",
                "sender": {"id": "ou_analyst", "name": "张三"},
                "msg_type": "text",
                "content": '{"text":"维持买入观点，关注消费复苏。"}',
                "parent_id": "om_1",
            },
        ]
    }
    messages = normalize_feishu_messages(payload)
    assert len(messages) == 2
    package = tmp_path / "conversation"
    write_conversation_package(package, conversation_name="测试群", messages=messages)
    _, loaded = read_conversation_package(package)
    items = segment_messages(loaded)
    assert len(items) == 1
    settings = Settings(ai_provider="mock", repository_root=Path(__file__).resolve().parents[3])
    result = AIOrchestrator(settings).split_viewpoints(
        ViewpointSplitRequest(source_items=[item.model_dump(mode="json") for item in items], review_date=datetime.now(UTC).date())
    )
    assert result.candidates
    candidate = result.candidates[0]
    assert candidate.author_name == "张三"
    assert candidate.stance == "bullish"
    assert candidate.evidence_message_ids == ["om_1", "om_2"]


def test_iso_timestamp_sorting():
    payload = {"messages": [
        {"message_id": "b", "chat_id": "c", "sent_at": "2026-07-27T10:00:00+08:00", "sender": {"id": "u", "name": "A"}, "msg_type": "text", "content": '{"text":"第二条"}'},
        {"message_id": "a", "chat_id": "c", "sent_at": "2026-07-27T09:00:00+08:00", "sender": {"id": "u", "name": "A"}, "msg_type": "text", "content": '{"text":"第一条"}'},
    ]}
    messages = normalize_feishu_messages(payload)
    assert [message.message_id for message in messages] == ["a", "b"]
