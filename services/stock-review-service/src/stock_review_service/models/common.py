from __future__ import annotations

from datetime import date, datetime
from enum import StrEnum
from typing import Any

from pydantic import BaseModel, ConfigDict, Field


class StrictModel(BaseModel):
    model_config = ConfigDict(extra="forbid", populate_by_name=True, use_enum_values=True)


class ReviewStatus(StrEnum):
    UNREVIEWED = "unreviewed"
    AI_REVIEWED = "ai_reviewed"
    HUMAN_APPROVED = "human_approved"
    HUMAN_CORRECTED = "human_corrected"
    HUMAN_REJECTED = "human_rejected"


class AuthorRole(StrEnum):
    ANALYST = "analyst"
    SELF = "self"
    COMPANY = "company"
    MEDIA = "media"
    EXPERT = "expert"
    UNKNOWN = "unknown"


class Scope(StrEnum):
    MARKET = "market"
    SECTOR = "sector"
    STOCK = "stock"
    MACRO = "macro"
    CROSS_ASSET = "cross_asset"


class Stance(StrEnum):
    BULLISH = "bullish"
    NEUTRAL = "neutral"
    BEARISH = "bearish"
    MIXED = "mixed"
    UNCLEAR = "unclear"


class HorizonBucket(StrEnum):
    INTRADAY = "intraday"
    ONE_TO_FIVE_DAYS = "one_to_five_days"
    ONE_TO_FOUR_WEEKS = "one_to_four_weeks"
    ONE_TO_THREE_MONTHS = "one_to_three_months"
    THREE_TO_TWELVE_MONTHS = "three_to_twelve_months"
    LONG_TERM = "long_term"
    UNCLEAR = "unclear"


class ChangeType(StrEnum):
    NEW = "new"
    REITERATED = "reiterated"
    SUPPLEMENTED = "supplemented"
    CORRECTION = "correction"
    UPGRADED = "upgraded"
    DOWNGRADED = "downgraded"
    REVERSED = "reversed"
    WITHDRAWN = "withdrawn"
    UNCLEAR = "unclear"


class Timeframe(StrEnum):
    ONE_HOUR = "one_hour"
    ONE_DAY = "one_day"
    ONE_WEEK = "one_week"
    MULTI = "multi"


class TimeframeBias(StrEnum):
    BULLISH = "bullish"
    NEUTRAL = "neutral"
    BEARISH = "bearish"


class Resonance(StrEnum):
    BULLISH = "bullish"
    BEARISH = "bearish"
    NON_RESONANT = "non_resonant"


class PlanStatus(StrEnum):
    IDEA = "idea"
    DRAFT = "draft"
    INCOMPLETE = "incomplete"
    PLANNED = "planned"
    EXECUTABLE = "executable"
    TRIGGERED = "triggered"
    CANCELLED = "cancelled"
    EXPIRED = "expired"
    COMPLETED = "completed"


class AnalysisDomain(StrEnum):
    FUNDAMENTAL = "fundamental"
    EARNINGS = "earnings"
    VALUATION = "valuation"
    INDUSTRY = "industry"
    MACRO = "macro"
    POLICY = "policy"
    TECHNICAL = "technical"
    FLOW = "flow"
    SENTIMENT = "sentiment"
    CATALYST = "catalyst"
    RISK = "risk"
    EVENT = "event"


class TechnicalLens(StrEnum):
    TREND_STRUCTURE = "trend_structure"
    PRICE_ACTION = "price_action"
    VOLUME_PRICE = "volume_price"
    MOMENTUM = "momentum"
    VOLATILITY = "volatility"
    RELATIVE_STRENGTH = "relative_strength"
    BREADTH = "breadth"
    CYCLE_PATTERN = "cycle_pattern"
    ORDER_FLOW = "order_flow"
    POSITIONING = "positioning"


class HealthResponse(StrictModel):
    status: str = "ok"
    version: str
    ai_provider: str


class ErrorDetail(StrictModel):
    code: str
    message: str
    details: dict[str, Any] = Field(default_factory=dict)


class RecordMeta(StrictModel):
    uid: str
    created_at: datetime
    updated_at: datetime
    review_date: date | None = None
    review_status: ReviewStatus = ReviewStatus.UNREVIEWED
    reviewed_at: datetime | None = None
