from __future__ import annotations

import re
from datetime import date, datetime, timedelta
from typing import Any, TypeVar
from uuid import uuid4

from pydantic import BaseModel

from stock_review_service.ai.provider import AIProvider
from stock_review_service.ai.skills import SkillDefinition
from stock_review_service.models.analysis import (
    AIReviewResult,
    ComparisonResult,
    DailySynthesisResult,
    EntityCandidate,
    EvidenceRef,
    ViewpointCandidate,
)
from stock_review_service.models.common import (
    AnalysisDomain,
    AuthorRole,
    ChangeType,
    HorizonBucket,
    ReviewStatus,
    Scope,
    Stance,
    TechnicalLens,
)
from stock_review_service.models.trades import ConditionGroup, StopCondition, StructuredCondition, TradePlanDraft
from stock_review_service.utils import sha256_json, utc_now

T = TypeVar("T", bound=BaseModel)

_STOCK_CODE = re.compile(r"(?<!\d)(\d{6})(?!\d)")


class CandidateList(BaseModel):
    candidates: list[ViewpointCandidate]


class MockAIProvider(AIProvider):
    name = "mock"
    model = "deterministic-mock-v1"

    def generate_structured(
        self,
        *,
        skill: SkillDefinition,
        payload: dict[str, Any],
        output_model: type[T],
    ) -> T:
        name = skill.name
        if name == "viewpoint-generator":
            result = self._viewpoints(payload, skill.version)
        elif name == "viewpoint-reviewer":
            result = self._review(payload, skill.version)
        elif name == "viewpoint-comparison":
            result = self._comparison(payload, skill.version)
        elif name == "trade-plan-generator":
            result = self._trade_plan(payload, skill.version)
        elif name == "daily-summary":
            result = self._daily_summary(payload, skill.version)
        else:
            raise ValueError(f"Unsupported mock skill: {name}")
        return output_model.model_validate(result.model_dump(mode="json"))

    def analyze_image_structured(
        self,
        *,
        skill: SkillDefinition,
        image_bytes: bytes,
        mime_type: str,
        context_text: str,
        output_model: type[T],
    ) -> T:
        from stock_review_service.models.media import ImageEvidenceResult

        result = ImageEvidenceResult(
            asset_id="mock-asset",
            ocr_text=None,
            image_summary="图片资产已保留；mock 模式不执行视觉识别，请人工查看原图。",
            chart_observations=[],
            detected_entities=[],
            uncertainty_notes=["未配置支持图像输入的 AI 提供商。"],
            generated_at=utc_now(),
            model=self.model,
            prompt_version=skill.version,
            review_status=ReviewStatus.AI_REVIEWED,
            analysis_status="requires_human",
        )
        return output_model.model_validate(result.model_dump(mode="json"))

    def _viewpoints(self, payload: dict[str, Any], version: str) -> CandidateList:
        now = utc_now()
        candidates: list[ViewpointCandidate] = []
        items = payload.get("source_items", [])
        for index, item in enumerate(items):
            text = str(item.get("text", "")).strip()
            if not text:
                continue
            speaker = item.get("speaker", {})
            author = speaker.get("display_name") or item.get("author_name") or "未知分析师"
            stance = self._detect_stance(text)
            scope = self._detect_scope(text)
            subjects = self._detect_subjects(text)
            if not subjects:
                subjects = [EntityCandidate(raw_text="未识别标的", display_name="未识别标的", entity_type=scope.value, confidence=0.2)]
            candidate_id = f"cand-{now:%Y%m%d}-{index + 1:03d}-{uuid4().hex[:8]}"
            evidence = list(item.get("evidence_message_ids") or [])
            candidates.append(
                ViewpointCandidate(
                    candidate_id=candidate_id,
                    source_item_id=str(item.get("uid") or item.get("source_item_id") or f"source-{index}"),
                    author_role=AuthorRole.ANALYST,
                    author_name=author,
                    analyst_entity_id=speaker.get("entity_id"),
                    institution=item.get("institution"),
                    scope=scope,
                    subjects=subjects,
                    classifications=self._detect_classifications(text),
                    stance=stance,
                    horizon_bucket=self._detect_horizon(text),
                    primary_timeframe=self._detect_timeframe(text),
                    change_type=self._detect_change_type(text),
                    headline=self._headline(text),
                    claims=[],
                    catalysts=self._extract_after_keywords(text, ["催化", "驱动"]),
                    risks=self._extract_after_keywords(text, ["风险", "注意"]),
                    invalidation_conditions=self._extract_after_keywords(text, ["失效", "证伪"]),
                    analysis_domains=self._detect_domains(text),
                    technical_lenses=self._detect_lenses(text),
                    confidence=0.65 if stance is not Stance.UNCLEAR else 0.35,
                    uncertain_fields=[] if subjects[0].display_name != "未识别标的" else ["subjects"],
                    evidence_message_ids=evidence,
                    generated_at=now,
                    generator_version=version,
                    input_hash=sha256_json(item),
                    review_status=ReviewStatus.UNREVIEWED,
                )
            )
        return CandidateList(candidates=candidates)

    def _review(self, payload: dict[str, Any], version: str) -> AIReviewResult:
        from stock_review_service.models.analysis import AIReviewIssue, ViewpointCandidate

        candidate = ViewpointCandidate.model_validate(payload["candidate"])
        issues: list[AIReviewIssue] = []
        if candidate.stance == Stance.UNCLEAR:
            issues.append(AIReviewIssue(field="stance", severity="warning", reason="原文未形成明确方向。"))
        if not candidate.evidence_message_ids:
            issues.append(AIReviewIssue(field="evidence_message_ids", severity="error", reason="候选观点缺少消息级证据。"))
        if any(subject.display_name == "未识别标的" for subject in candidate.subjects):
            issues.append(AIReviewIssue(field="subjects", severity="warning", reason="未能可靠识别分析对象。"))
        verdict = "pass" if not issues else ("reject" if any(i.severity == "error" for i in issues) else "needs_correction")
        candidate.review_status = ReviewStatus.AI_REVIEWED
        return AIReviewResult(
            candidate_id=candidate.candidate_id,
            verdict=verdict,
            issues=issues,
            reviewed_candidate=candidate,
            reviewer_version=version,
            model=self.model,
            reviewed_at=utc_now(),
        )

    def _comparison(self, payload: dict[str, Any], version: str) -> ComparisonResult:
        self_analysis = payload["self_analysis"]
        analyses = payload.get("analyst_analyses", [])
        analyst = payload.get("analyst", "未知分析师")
        self_stance = str(self_analysis.get("stance", "unclear"))
        analyst_stances = {str(item.get("stance", "unclear")) for item in analyses}
        if analyst_stances == {self_stance}:
            agreement = "agree"
            conclusion = f"我的观点与{analyst}的相关观点总体方向一致。"
            differences: list[str] = []
        elif self_stance in analyst_stances:
            agreement = "partial"
            conclusion = f"我的观点与{analyst}部分一致，但该分析师的历史观点存在不同周期或方向。"
            differences = ["分析师的相关记录并非全部处于同一方向或周期。"]
        else:
            agreement = "disagree"
            conclusion = f"我的观点与{analyst}的相关观点存在方向性分歧。"
            differences = [f"我的方向为 {self_stance}；分析师方向为 {', '.join(sorted(analyst_stances))}。"]
        now = utc_now()
        return ComparisonResult(
            uid=f"cmp-{uuid4().hex}",
            self_analysis_uid=str(self_analysis.get("uid")),
            analyst=analyst,
            analyst_analysis_uids=[str(item.get("uid")) for item in analyses],
            comparison_as_of=payload.get("comparison_as_of") or now,
            comparison_mode="as_of",
            depth=payload.get("depth", "brief"),
            overall_conclusion=conclusion,
            agreement_level=agreement,
            agreements=[] if agreement == "disagree" else ["至少部分核心判断方向相同。"],
            differences=differences,
            missing_information=[],
            timeframe_differences=[],
            evidence_differences=[],
            trading_implications=["仅将对照作为检查清单，不替代人工交易决策。"],
            generated_at=now,
            model=self.model,
            prompt_version=version,
            input_hash=sha256_json(payload),
        )

    def _trade_plan(self, payload: dict[str, Any], version: str) -> TradePlanDraft:
        analysis = payload["primary_analysis"]
        now = utc_now()
        stance = str(analysis.get("stance", "bullish"))
        direction = "short" if stance == "bearish" else "long"
        stock = payload.get("stock") or analysis.get("subject") or "未识别股票"
        signals = payload.get("signal_snapshots", [])
        resonance = next((s.get("multi_timeframe_resonance") or s.get("resonance") for s in signals if s.get("multi_timeframe_resonance") or s.get("resonance")), None)
        condition = StructuredCondition(
            id="trigger-1",
            group_id="A",
            timeframe="multi",
            category="resonance",
            metric="multi_timeframe_resonance",
            operator="equals",
            value="bearish" if direction == "short" else "bullish",
            label="等待多周期共振与交易方向一致",
        )
        review_date = date.fromisoformat(str(payload.get("review_date"))) if isinstance(payload.get("review_date"), str) else payload.get("review_date") or now.date()
        primary_uid = str(analysis.get("uid") or analysis.get("file") or "")
        hypothesis = str(analysis.get("headline") or analysis.get("body_markdown") or "依据当前分析建立计划草案。")
        deferred = ["expected_volatility", "expected_mfe", "expected_mae", "benchmark", "evaluation_policy"]
        return TradePlanDraft(
            uid=f"plan-{uuid4().hex}",
            stock=stock,
            review_date=review_date,
            as_of=now,
            direction=direction,
            holding_style="swing",
            strategy_family="trend_following",
            setup="等待信号确认后执行",
            trigger_method="multi_timeframe_resonance",
            trigger_groups=[ConditionGroup(id="A", logic="all", conditions=[condition])],
            entry_mode="market_after_trigger",
            stop_conditions=[StopCondition(mode="thesis_invalidation", description="来源观点失效时退出")],
            cancellation_conditions=["expired_without_trigger", "source_thesis_invalidated", "opposite_multi_timeframe_resonance"],
            valid_from=now,
            validity_mode="trading_days",
            validity_trading_days=5,
            primary_analysis=primary_uid,
            primary_hypothesis=hypothesis,
            invalidation_condition=str(analysis.get("invalidation_condition") or "来源分析的核心假设被证伪"),
            signal_snapshots=[str(s.get("uid")) for s in signals if s.get("uid")],
            deferred_fields=deferred,
            completion_status="incomplete",
            review_status=ReviewStatus.UNREVIEWED,
            generated_at=now,
            model=self.model,
            prompt_version=version,
            input_hash=sha256_json(payload),
        )

    def _daily_summary(self, payload: dict[str, Any], version: str) -> DailySynthesisResult:
        review_date = date.fromisoformat(str(payload["review_date"]))
        analysts = payload.get("analyst_viewpoints", [])
        stocks = payload.get("stock_tracking", [])
        plans = payload.get("trade_plans", [])
        market = payload.get("market_snapshots", [])
        conclusion = "今日尚无完整市场快照。" if not market else str(market[0].get("headline") or "市场状态已更新。")
        mainline = [str(item.get("headline")) for item in analysts[:5] if item.get("headline")]
        risks = ["存在未审核或未补全的记录，请在关闭复盘前检查。"] if any(str(item.get("review_status")) not in {"human_approved", "human_corrected"} for item in plans) else []
        actions = [str(item.get("next_action")) for item in stocks[:5] if item.get("next_action")]
        markdown = "\n".join([
            "### 市场结论",
            conclusion,
            "",
            "### 今日主线",
            *(f"- {item}" for item in mainline or ["暂无已审核分析师观点。"]),
            "",
            "### 主要风险",
            *(f"- {item}" for item in risks or ["暂无额外系统风险提示。"]),
            "",
            "### 行动重点",
            *(f"- {item}" for item in actions or ["完成待审核与待补全事项。"]),
        ])
        return DailySynthesisResult(
            review_date=review_date,
            market_conclusion=conclusion,
            market_mainline=mainline,
            major_risks=risks,
            important_disagreements=[],
            action_priorities=actions,
            markdown=markdown,
            source_uids=[str(x.get("uid")) for group in [analysts, stocks, plans] for x in group if x.get("uid")],
            generated_at=utc_now(),
            model=self.model,
            prompt_version=version,
            input_hash=sha256_json(payload),
        )

    @staticmethod
    def _detect_stance(text: str) -> Stance:
        # Explicit rating/direction phrases take precedence over conditional risk
        # language such as “风险是跌破…”. This keeps risk disclosures from
        # incorrectly turning a clearly bullish message into a mixed stance.
        strong_bullish = ["看多", "买入", "增持", "上调评级", "维持买入"]
        strong_bearish = ["看空", "卖出", "减持", "下调评级", "维持卖出"]
        has_strong_bull = any(word in text for word in strong_bullish)
        has_strong_bear = any(word in text for word in strong_bearish)
        if has_strong_bull and has_strong_bear:
            return Stance.MIXED
        if has_strong_bull:
            return Stance.BULLISH
        if has_strong_bear:
            return Stance.BEARISH

        bullish = ["偏多", "上涨", "转强", "突破", "乐观"]
        bearish = ["偏空", "下跌", "转弱", "谨慎"]
        has_bull = any(word in text for word in bullish)
        has_bear = any(word in text for word in bearish)
        if has_bull and has_bear:
            return Stance.MIXED
        if has_bull:
            return Stance.BULLISH
        if has_bear:
            return Stance.BEARISH
        if "中性" in text or "震荡" in text:
            return Stance.NEUTRAL
        return Stance.UNCLEAR

    @staticmethod
    def _detect_scope(text: str) -> Scope:
        if any(word in text for word in ["大盘", "指数", "全市场", "A股"]):
            return Scope.MARKET
        if any(word in text for word in ["板块", "行业", "主题"]):
            return Scope.SECTOR
        return Scope.STOCK

    @staticmethod
    def _detect_subjects(text: str) -> list[EntityCandidate]:
        results: list[EntityCandidate] = []
        for code in dict.fromkeys(_STOCK_CODE.findall(text)):
            results.append(EntityCandidate(raw_text=code, entity_id=f"stock-{code}", display_name=code, entity_type="stock", confidence=0.95))
        common = ["贵州茅台", "五粮液", "宁德时代", "平安银行", "沪深300", "上证指数", "白酒", "半导体"]
        for name in common:
            if name in text and all(item.display_name != name for item in results):
                kind = "market" if "指数" in name else ("sector" if name in {"白酒", "半导体"} else "stock")
                results.append(EntityCandidate(raw_text=name, display_name=name, entity_type=kind, confidence=0.9))
        return results

    @staticmethod
    def _detect_classifications(text: str) -> list[EntityCandidate]:
        values = ["食品饮料", "白酒", "半导体", "高股息", "国企改革", "AI", "消费复苏"]
        return [EntityCandidate(raw_text=x, display_name=x, entity_type="classification", confidence=0.8) for x in values if x in text]

    @staticmethod
    def _detect_horizon(text: str) -> HorizonBucket:
        if any(word in text for word in ["日内", "盘中"]):
            return HorizonBucket.INTRADAY
        if any(word in text for word in ["短线", "几天", "本周"]):
            return HorizonBucket.ONE_TO_FIVE_DAYS
        if any(word in text for word in ["周线", "几周", "一个月"]):
            return HorizonBucket.ONE_TO_FOUR_WEEKS
        if any(word in text for word in ["季度", "中期", "几个月"]):
            return HorizonBucket.ONE_TO_THREE_MONTHS
        if any(word in text for word in ["年度", "一年"]):
            return HorizonBucket.THREE_TO_TWELVE_MONTHS
        if any(word in text for word in ["长期", "长线"]):
            return HorizonBucket.LONG_TERM
        return HorizonBucket.UNCLEAR

    @staticmethod
    def _detect_timeframe(text: str) -> str | None:
        if any(word in text for word in ["小时线", "60分钟"]):
            return "one_hour"
        if "周线" in text:
            return "one_week"
        if any(word in text for word in ["日线", "每日"]):
            return "one_day"
        return None

    @staticmethod
    def _detect_change_type(text: str) -> ChangeType:
        mapping = {
            ChangeType.REITERATED: ["重申", "维持"],
            ChangeType.UPGRADED: ["上调"],
            ChangeType.DOWNGRADED: ["下调"],
            ChangeType.REVERSED: ["反转", "转为看多", "转为看空"],
            ChangeType.CORRECTION: ["修正"],
            ChangeType.SUPPLEMENTED: ["补充"],
            ChangeType.WITHDRAWN: ["撤回"],
        }
        for value, words in mapping.items():
            if any(word in text for word in words):
                return value
        return ChangeType.NEW

    @staticmethod
    def _detect_domains(text: str) -> list[AnalysisDomain]:
        mapping = {
            AnalysisDomain.FUNDAMENTAL: ["基本面", "经营", "公司"],
            AnalysisDomain.EARNINGS: ["业绩", "利润", "收入"],
            AnalysisDomain.VALUATION: ["估值", "PE", "PB"],
            AnalysisDomain.INDUSTRY: ["行业", "板块"],
            AnalysisDomain.TECHNICAL: ["技术", "均线", "MACD", "KDJ", "RSI"],
            AnalysisDomain.CATALYST: ["催化"],
            AnalysisDomain.RISK: ["风险"],
        }
        values = [domain for domain, words in mapping.items() if any(word in text for word in words)]
        return values or [AnalysisDomain.FUNDAMENTAL]

    @staticmethod
    def _detect_lenses(text: str) -> list[TechnicalLens]:
        mapping = {
            TechnicalLens.TREND_STRUCTURE: ["趋势", "均线", "结构"],
            TechnicalLens.MOMENTUM: ["MACD", "KDJ", "RSI", "动量"],
            TechnicalLens.VOLUME_PRICE: ["量价", "成交量"],
            TechnicalLens.RELATIVE_STRENGTH: ["相对强弱"],
        }
        return [lens for lens, words in mapping.items() if any(word in text for word in words)]

    @staticmethod
    def _extract_after_keywords(text: str, keywords: list[str]) -> list[str]:
        results: list[str] = []
        for sentence in re.split(r"[。；;\n]", text):
            if any(keyword in sentence for keyword in keywords) and sentence.strip():
                results.append(sentence.strip())
        return results[:5]

    @staticmethod
    def _headline(text: str) -> str:
        first = re.split(r"[。！？!？\n]", text.strip())[0].strip()
        return first[:120] if first else "未提取到明确摘要"
