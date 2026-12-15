"""Strict Pydantic v2 schemas for ReachBridge ingestion, grounding, debate, and HITL."""

from __future__ import annotations

from datetime import datetime, timezone
from typing import Dict, List, Literal, Optional
from pydantic import BaseModel, Field, field_validator


ChannelType = Literal["podcast", "newsletter"]
CandidateStatus = Literal[
    "discovered",
    "active",
    "killed_inactive",
    "killed_unreachable",
    "killed_critic",
    "needs_review",
    "approved",
    "rejected_human",
]
DealFormat = Literal[
    "Audience Swap",
    "Podcast Guest",
    "Capped Affiliate",
    "Co-Marketing Integration",
]


def utc_now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


class StartupProfile(BaseModel):
    name: str = Field(..., min_length=1, max_length=120)
    url: str = Field(default="")
    one_liner: str = Field(..., min_length=5, max_length=400)
    target_icp: str = Field(..., min_length=3, max_length=300)
    niche_keywords: List[str] = Field(default_factory=list)
    verified_capabilities: List[str] = Field(default_factory=list)
    competitors: List[str] = Field(default_factory=list)
    ltv_eur: float = Field(default=180.0, gt=0)
    gross_margin_pct: float = Field(default=80.0, gt=0, le=100)
    weekly_hours: float = Field(default=2.0, gt=0, le=40)

    @field_validator("competitors", "verified_capabilities", "niche_keywords", mode="before")
    @classmethod
    def clean_list(cls, v: object) -> List[str]:
        if isinstance(v, str):
            return [item.strip() for item in v.split(",") if item.strip()]
        if isinstance(v, list):
            return [str(item).strip() for item in v if str(item).strip()]
        return []


class RunParameters(BaseModel):
    """Editable heuristic/margin parameters with documented defaults."""

    inactive_cutoff_days: int = Field(default=45, ge=7, le=365)
    risk_buffer: float = Field(default=0.35, ge=0.0, le=0.80)
    max_rev_share_cap_pct: float = Field(default=30.0, ge=5.0, le=80.0)
    margin_rev_share_fraction: float = Field(default=0.40, ge=0.10, le=0.90)
    max_pitch_words: int = Field(default=145, ge=50, le=500)
    max_critic_revisions: int = Field(default=2, ge=1, le=5)
    counter_base_fee_ratio: float = Field(default=0.70, ge=0.10, le=1.0)
    quota_mode: Literal["auto", "minimal", "full"] = "auto"
    manual_baseline_mins: Optional[float] = Field(default=None, ge=0.0, le=2400.0)


class MarginLimits(BaseModel):
    max_safe_cpa_eur: float
    max_safe_rev_share_pct: float
    risk_buffer: float = 0.35
    max_rev_share_cap_pct: float = 30.0
    margin_rev_share_fraction: float = 0.40


class SignalBreakdown(BaseModel):
    """Transparent breakdown of strictly verifiable partner signals (no opaque synthetic score)."""

    http_reachable: bool = False
    http_status: int = 0
    days_since_last_post: Optional[int] = None
    active_within_cutoff: bool = False
    cutoff_days_used: int = 45
    posts_per_month: float = 0.0
    verified_competitor_overlap_count: int = 0
    verified_competitor_overlap: List[str] = Field(default_factory=list)
    has_public_submission_url: bool = False
    verified_claims_count: int = 0
    unverified_claims_count: int = 0
    logged_outcome_wins: int = 0
    historical_completed_outcomes: int = 0
    historical_published: int = 0
    historical_declined: int = 0
    historical_published_rate_pct: Optional[float] = None
    historical_rank_adjustment: int = 0
    historical_rank_explanation: str = "No resolved historical outcomes; no rank adjustment."
    estimated_reach: Optional[int] = None
    reach_status: str = "unknown"


class EvidenceItem(BaseModel):
    source_url: str
    title: str
    published_at: str = ""
    fetched_at: str = ""
    fetch_source: str = "live"
    raw_excerpt: str = ""
    verified_quote: str = ""
    quote_verified: bool = False
    competitor_mentioned: Optional[str] = None
    http_status: int = 0


class ClaimRecord(BaseModel):
    quote: str
    source_url: str
    published_at: str = ""
    fetched_at: str = ""
    fetch_source: str = "live"
    verified: bool = False
    competitor_mentioned: Optional[str] = None
    verification_note: str = ""


class PartnerCandidate(BaseModel):
    id: str
    name: str
    channel_type: ChannelType
    feed_url: str = ""
    homepage_url: str = ""
    submission_url: str = ""
    submission_guidelines: str = ""
    fetch_status: str = "pending"
    http_status: int = 0
    last_published_at: str = ""
    days_inactive: Optional[int] = None
    posts_per_month: float = 0.0
    competitor_overlap: List[str] = Field(default_factory=list)
    signal_breakdown: SignalBreakdown = Field(default_factory=SignalBreakdown)
    estimated_reach: Optional[int] = None
    status: CandidateStatus = "discovered"
    kill_reason: str = ""
    evidence_items: List[EvidenceItem] = Field(default_factory=list)
    claims: List[ClaimRecord] = Field(default_factory=list)
    stripped_claims_count: int = 0
    audience_summary: str = ""
    topic_gaps: List[str] = Field(default_factory=list)


class ScoutQueries(BaseModel):
    podcast_queries: List[str] = Field(default_factory=list, max_length=6)
    web_queries: List[str] = Field(default_factory=list, max_length=6)


class ExtractedQuote(BaseModel):
    episode_or_post_title: str
    source_url: str
    verbatim_quote: str
    competitor_mentioned: Optional[str] = None

    @field_validator("episode_or_post_title", "source_url", "verbatim_quote", mode="before")
    @classmethod
    def coerce_nested_dict_to_str(cls, v: object) -> str:
        if isinstance(v, dict):
            for key in ("title", "text", "quote", "url", "value", "name"):
                if v.get(key):
                    return str(v[key]).strip()
            return " ".join(str(x) for x in v.values() if x).strip()
        return "" if v is None else str(v)


class TopicGapAnalysis(BaseModel):
    audience_summary: str = Field(..., min_length=5, max_length=500)
    topic_gaps: List[str] = Field(..., min_length=1, max_length=3)
    extracted_quotes: List[ExtractedQuote] = Field(default_factory=list)


class DealProposal(BaseModel):
    partner_id: str
    deal_format: DealFormat
    offer_summary: str = Field(..., min_length=5, max_length=300)
    proposed_cpa_eur: float = Field(default=0.0, ge=0)
    proposed_rev_share_pct: float = Field(default=0.0, ge=0, le=100)
    cited_episode_title: str
    pitch_subject: str = Field(..., min_length=3, max_length=140)
    pitch_body: str = Field(..., min_length=20, max_length=1200)
    newsletter_blurb: str = Field(..., min_length=15, max_length=500)
    talking_points: List[str] = Field(..., min_length=2, max_length=4)
    day5_followup: str = Field(..., min_length=15, max_length=600)
    day12_followup: str = Field(..., min_length=15, max_length=600)
    utm_campaign: str = ""
    estimated_prep_minutes: int = Field(default=25, ge=5, le=180)


class LLMCritiqueOutput(BaseModel):
    passed: bool
    audience_fit_ok: bool
    slop_free: bool
    issues: List[str] = Field(default_factory=list)
    revision_instructions: str = ""


class CritiqueResult(BaseModel):
    partner_id: str
    iteration: int
    passed: bool
    deterministic_violations: List[str] = Field(default_factory=list)
    critic_issues: List[str] = Field(default_factory=list)
    revision_instructions: str = ""
    strategist_model: str = ""
    critic_model: str = ""


class DecisionBrief(BaseModel):
    partner_id: str
    case_for: List[str] = Field(default_factory=list)
    case_against: List[str] = Field(default_factory=list)
    unverified_claims: List[str] = Field(default_factory=list)


class HumanDecision(BaseModel):
    partner_id: str
    decision: Literal["approve", "override_approve", "reject"]
    deal_format: DealFormat
    offer_type: Literal["Zero-Cash Swap", "Capped Rev-Share", "Performance Bounty", "Free Community Accounts"]
    offer_value: str
    edited_pitch: str
    evidence_reviewed: bool = False
    offer_reviewed: bool = False
    pitch_reviewed: bool = False
    critic_flags_reviewed: bool = False
    rationale: str = Field(..., min_length=3, max_length=500)
    allocated_minutes: int = Field(default=25, ge=0, le=180)
    predicted_outcome: Optional[Literal["no_reply", "replied", "published", "declined"]] = None
    predicted_signups: Optional[int] = Field(default=None, ge=0, le=10000)
    prediction_notes: str = ""


class HumanDecisionDraft(BaseModel):
    """Partially completed founder decisions that can be saved before commit."""

    partner_id: str
    decision: Optional[Literal["approve", "override_approve", "reject"]] = None
    deal_format: Optional[DealFormat] = None
    offer_type: Optional[Literal["Zero-Cash Swap", "Capped Rev-Share", "Performance Bounty", "Free Community Accounts"]] = None
    offer_value: str = Field(default="", max_length=500)
    edited_pitch: str = Field(default="", max_length=2000)
    evidence_reviewed: bool = False
    offer_reviewed: bool = False
    pitch_reviewed: bool = False
    critic_flags_reviewed: bool = False
    rationale: str = Field(default="", max_length=500)
    allocated_minutes: Optional[int] = Field(default=None, ge=0, le=180)
    predicted_outcome: Optional[Literal["no_reply", "replied", "published", "declined"]] = None
    predicted_signups: Optional[int] = Field(default=None, ge=0, le=10000)
    prediction_notes: str = Field(default="", max_length=1000)


class SensitivityRow(BaseModel):
    ctr_pct: float
    conv_pct: float
    expected_clicks: float
    expected_paid_signups: float
    expected_gross_profit_eur: float
    net_profit_eur: float
    roi_pct: Optional[float] = None
    within_safe_buffer: bool


class NegotiationReplyDraft(BaseModel):
    counter_offer_summary: str
    reply_subject: str
    reply_body: str


class NegotiationResult(BaseModel):
    partner_name: str
    asked_flat_fee_eur: float
    asked_rev_share_pct: float
    estimated_reach: Optional[int] = None
    reach_known: bool = False
    reach_display: str = "unknown"
    assumed_ctr_pct: Optional[float] = None
    assumed_signup_conv_pct: Optional[float] = None
    gp_per_signup_eur: float
    required_break_even_signups: float
    required_break_even_conv_pct: Optional[float] = None
    required_safe_conv_pct: Optional[float] = None
    expected_paid_signups: Optional[float] = None
    expected_gross_profit_eur: Optional[float] = None
    max_safe_flat_fee_eur: Optional[float] = None
    max_safe_bounty_per_signup_eur: float
    is_profitable_at_ask: Optional[bool] = None
    recommendation: str
    sensitivity_table: List[SensitivityRow] = Field(default_factory=list)
    counter_draft: Optional[NegotiationReplyDraft] = None


class LLMUsageRecord(BaseModel):
    provider: str
    model: str
    node_name: str
    prompt_tokens: int = 0
    completion_tokens: int = 0
    cached: bool = False
    failover_from: str = ""
    latency_ms: int = 0
    created_at: str = Field(default_factory=utc_now_iso)

