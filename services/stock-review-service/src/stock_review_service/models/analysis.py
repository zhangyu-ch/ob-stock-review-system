from __future__ import annotations

from datetime import date, datetime
from typing import Any, Literal

from pydantic import Field

from .common import (
    AnalysisDomain,
    AuthorRole,
    ChangeType,
    HorizonBucket,
    ReviewStatus,
    Scope,
    Stance,
    StrictModel,
    TechnicalLens,
)


class EvidenceRef(StrictModel):
    message_id: str | None = None
    source_anchor: str | None = None
    quote: str | None = None


class Claim(StrictModel):
    claim_type: str
    summary: str
    evidence_refs: list[EvidenceRef] = Field(default_factory=list)
    confidence: float = Field(default=0.5, ge=0, le=1)


class EntityCandidate(StrictModel):
    raw_text: str
    entity_id: str | None = None
    display_name: str
    entity_type: str
    confidence: float = Field(default=0.5, ge=0, le=1)


class ViewpointCandidate(StrictModel):
    candidate_id: str
    source_item_id: str
    author_role: AuthorRole = AuthorRole.ANALYST
    author_name: str
    analyst_entity_id: str | None = None
    institution: str | None = None
    scope: Scope
    subjects: list[EntityCandidate]
    classifications: list[EntityCandidate] = Field(default_factory=list)
    stance: Stance
    horizon_bucket: HorizonBucket = HorizonBucket.UNCLEAR
    primary_timeframe: str | None = None
    change_type: ChangeType = ChangeType.NEW
    headline: str
    claims: list[Claim] = Field(default_factory=list)
    catalysts: list[str] = Field(default_factory=list)
    risks: list[str] = Field(default_factory=list)
    invalidation_conditions: list[str] = Field(default_factory=list)
    analysis_domains: list[AnalysisDomain] = Field(default_factory=list)
    technical_lenses: list[TechnicalLens] = Field(default_factory=list)
    confidence: float = Field(default=0.5, ge=0, le=1)
    uncertain_fields: list[str] = Field(default_factory=list)
    evidence_message_ids: list[str] = Field(default_factory=list)
    generated_at: datetime
    generator_version: str
    input_hash: str
    review_status: ReviewStatus = ReviewStatus.UNREVIEWED


class ViewpointSplitRequest(StrictModel):
    source_items: list[dict[str, Any]]
    review_date: date
    known_entities: list[dict[str, Any]] = Field(default_factory=list)
    model: str | None = None


class ViewpointSplitResponse(StrictModel):
    candidates: list[ViewpointCandidate]
    provider: str
    model: str
    prompt_version: str


class AIReviewIssue(StrictModel):
    field: str
    severity: Literal["info", "warning", "error"] = "warning"
    reason: str
    suggested_value: Any | None = None


class AIReviewRequest(StrictModel):
    candidate: ViewpointCandidate
    source_item: dict[str, Any]


class AIReviewResult(StrictModel):
    candidate_id: str
    verdict: Literal["pass", "needs_correction", "reject"]
    issues: list[AIReviewIssue] = Field(default_factory=list)
    reviewed_candidate: ViewpointCandidate
    reviewer_version: str
    model: str
    reviewed_at: datetime


class AnalysisRecord(StrictModel):
    schema_version: int = 1
    type: Literal["analysis.record"] = "analysis.record"
    uid: str
    viewpoint_chain_id: str
    author_role: AuthorRole
    primary_author: str
    authors: list[str]
    institution: str | None = None
    scope: Scope
    subject: str
    classifications: list[str] = Field(default_factory=list)
    source_item: str | None = None
    source_message_ids: list[str] = Field(default_factory=list)
    published_at: datetime | None = None
    decision_at: datetime
    as_of: datetime
    ingested_at: datetime | None = None
    review_date: date
    stance: Stance
    horizon_bucket: HorizonBucket
    change_type: ChangeType = ChangeType.NEW
    confidence: int | None = Field(default=None, ge=1, le=5)
    headline: str
    analysis_domains: list[AnalysisDomain] = Field(default_factory=list)
    technical_lenses: list[TechnicalLens] = Field(default_factory=list)
    supersedes: str | None = None
    superseded_by: str | None = None
    latest_viewpoint: str | None = None
    is_current: bool = True
    benchmark: str | None = None
    evaluation_policy: str | None = None
    evaluation_horizons: list[str] = Field(default_factory=lambda: ["1d", "5d", "20d", "60d"])
    review_status: ReviewStatus
    reviewed_at: datetime | None = None
    created_at: datetime
    updated_at: datetime
    body_markdown: str = ""


class AnalystBundle(StrictModel):
    analyst: str
    analyses: list[AnalysisRecord]


class ComparisonRequest(StrictModel):
    self_analysis: AnalysisRecord
    analyst: str
    analyst_analyses: list[AnalysisRecord]
    depth: Literal["brief", "standard", "deep"] = "brief"
    comparison_as_of: datetime | None = None


class ComparisonResult(StrictModel):
    uid: str
    type: Literal["analysis.comparison"] = "analysis.comparison"
    self_analysis_uid: str
    analyst: str
    analyst_analysis_uids: list[str]
    comparison_as_of: datetime
    comparison_mode: Literal["as_of", "current"] = "as_of"
    depth: Literal["brief", "standard", "deep"] = "brief"
    overall_conclusion: str
    agreement_level: Literal["agree", "partial", "disagree", "unclear"]
    agreements: list[str] = Field(default_factory=list)
    differences: list[str] = Field(default_factory=list)
    missing_information: list[str] = Field(default_factory=list)
    timeframe_differences: list[str] = Field(default_factory=list)
    evidence_differences: list[str] = Field(default_factory=list)
    trading_implications: list[str] = Field(default_factory=list)
    generated_at: datetime
    model: str
    prompt_version: str
    input_hash: str
    comparison_status: Literal["current", "stale"] = "current"


class DailySynthesisRequest(StrictModel):
    review_date: date
    analyst_viewpoints: list[AnalysisRecord] = Field(default_factory=list)
    self_viewpoints: list[AnalysisRecord] = Field(default_factory=list)
    market_snapshots: list[dict[str, Any]] = Field(default_factory=list)
    sector_snapshots: list[dict[str, Any]] = Field(default_factory=list)
    stock_tracking: list[dict[str, Any]] = Field(default_factory=list)
    trade_plans: list[dict[str, Any]] = Field(default_factory=list)
    comparisons: list[ComparisonResult] = Field(default_factory=list)
    previous_approved_summary: str | None = None


class DailySynthesisResult(StrictModel):
    review_date: date
    market_conclusion: str
    market_mainline: list[str] = Field(default_factory=list)
    major_risks: list[str] = Field(default_factory=list)
    important_disagreements: list[str] = Field(default_factory=list)
    action_priorities: list[str] = Field(default_factory=list)
    markdown: str
    source_uids: list[str] = Field(default_factory=list)
    generated_at: datetime
    model: str
    prompt_version: str
    input_hash: str
