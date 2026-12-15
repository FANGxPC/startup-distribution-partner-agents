"""Zero-token deterministic filters, margin guardrails, public submission finder, and leverage scoring."""

from __future__ import annotations

import re
from concurrent.futures import ThreadPoolExecutor
import email.utils
from datetime import datetime, timezone
from typing import Dict, List, Optional
from urllib.parse import urljoin

import httpx
from bs4 import BeautifulSoup

from src.config import (
    INACTIVE_CUTOFF_DAYS,
    PUBLIC_SUBMISSION_PATHS,
    RISK_BUFFER,
    SUBMISSION_KEYWORDS,
)
from src.db import ReachBridgeDB
from src.schemas import (
    CritiqueResult,
    DealProposal,
    DecisionBrief,
    MarginLimits,
    PartnerCandidate,
    RunParameters,
    SignalBreakdown,
    StartupProfile,
)
from src.tools.feeds import clean_html_text, fetch_url_live_or_cached
from src.tools.grounding import build_default_claims_from_evidence


def parse_timestamp_utc(date_str: str) -> Optional[datetime]:
    """Parse RFC 2822 or ISO 8601 timestamps cleanly into UTC datetime."""
    if not date_str or not date_str.strip():
        return None
    raw = date_str.strip()
    try:
        dt = email.utils.parsedate_to_datetime(raw)
        if dt is not None:
            if dt.tzinfo is None:
                dt = dt.replace(tzinfo=timezone.utc)
            return dt.astimezone(timezone.utc)
    except Exception:
        pass

    try:
        normalized = raw.replace("Z", "+00:00")
        dt = datetime.fromisoformat(normalized)
        if dt.tzinfo is None:
            dt = dt.replace(tzinfo=timezone.utc)
        return dt.astimezone(timezone.utc)
    except Exception:
        return None


def compute_margin_limits(
    profile: StartupProfile,
    params: Optional[RunParameters] = None,
) -> MarginLimits:
    """Deterministic unit-economics ceiling so partnerships never destroy margin."""
    p = params or RunParameters()
    gross_margin_ratio = profile.gross_margin_pct / 100.0
    max_safe_cpa = round(profile.ltv_eur * gross_margin_ratio * p.risk_buffer, 2)
    max_safe_rev_share = round(
        min(p.max_rev_share_cap_pct, profile.gross_margin_pct * p.margin_rev_share_fraction),
        1,
    )
    return MarginLimits(
        max_safe_cpa_eur=max_safe_cpa,
        max_safe_rev_share_pct=max_safe_rev_share,
        risk_buffer=p.risk_buffer,
        max_rev_share_cap_pct=p.max_rev_share_cap_pct,
        margin_rev_share_fraction=p.margin_rev_share_fraction,
    )


def find_public_submission_info(
    homepage_url: str,
    db: ReachBridgeDB,
    client: httpx.Client,
) -> tuple[str, str]:
    """Locate a public /guest, /sponsor, or /partners link AND extract submission guidelines (zero PII)."""
    if not homepage_url or not homepage_url.startswith(("http://", "https://")):
        return "", ""

    status_code, html_body, _ = fetch_url_live_or_cached(homepage_url, db, client)
    if status_code == 200 and html_body:
        soup = BeautifulSoup(html_body, "html.parser")
        for anchor in soup.find_all("a", href=True):
            href = str(anchor["href"]).strip()
            text = anchor.get_text(" ", strip=True).lower()
            if href.startswith("mailto:") or href.startswith("javascript:"):
                continue
            combined = f"{href.lower()} {text}"
            if any(kw in combined for kw in SUBMISSION_KEYWORDS):
                candidate_url = urljoin(homepage_url, href)
                probe_code, sub_html, _ = fetch_url_live_or_cached(candidate_url, db, client)
                if 200 <= probe_code < 400:
                    guidelines = clean_html_text(sub_html, max_len=450)
                    return candidate_url, guidelines

    for path in PUBLIC_SUBMISSION_PATHS[:5]:
        probe_url = urljoin(homepage_url.rstrip("/") + "/", path.lstrip("/"))
        probe_code, sub_html, _ = fetch_url_live_or_cached(probe_url, db, client)
        if 200 <= probe_code < 400:
            guidelines = clean_html_text(sub_html, max_len=450)
            return probe_url, guidelines

    return "", ""


def find_public_submission_url(
    homepage_url: str,
    db: ReachBridgeDB,
    client: httpx.Client,
) -> str:
    url, _ = find_public_submission_info(homepage_url, db, client)
    return url


def compute_cadence_and_recency(
    candidate: PartnerCandidate,
    now_utc: Optional[datetime] = None,
) -> tuple[str, Optional[int], float]:
    """Return (latest_iso, days_inactive, posts_per_month) from real fetched EvidenceItems."""
    now = now_utc or datetime.now(timezone.utc)
    dates: List[datetime] = []
    for ev in candidate.evidence_items:
        dt = parse_timestamp_utc(ev.published_at)
        if dt is not None:
            dates.append(dt)

    if not dates:
        return "", None, 0.0

    dates.sort(reverse=True)
    latest = dates[0]
    days_inactive = max(0, (now - latest).days)

    posts_per_month = 1.0
    if len(dates) >= 2:
        span_days = max(1, (dates[0] - dates[-1]).days)
        posts_per_month = round((len(dates) / span_days) * 30.0, 2)

    return latest.isoformat(), days_inactive, posts_per_month


def detect_competitor_overlap(candidate: PartnerCandidate, competitors: List[str]) -> List[str]:
    """Match real competitor names (word-boundary aware) against fetched titles and excerpts."""
    matched: set[str] = set()
    for ev in candidate.evidence_items:
        haystack = f"{ev.title} {ev.raw_excerpt}".lower()
        for comp in competitors:
            comp_clean = comp.strip()
            if not comp_clean:
                continue
            pattern = re.compile(rf"(?<![a-z0-9]){re.escape(comp_clean.lower())}(?![a-z0-9])")
            if pattern.search(haystack):
                matched.add(comp_clean)
                if not ev.competitor_mentioned:
                    ev.competitor_mentioned = comp_clean
    return sorted(matched)


def build_signal_breakdown(
    candidate: PartnerCandidate,
    channel_wins: Optional[Dict[str, float]] = None,
    cutoff_days: int = INACTIVE_CUTOFF_DAYS,
    channel_learning: Optional[Dict[str, Dict[str, object]]] = None,
) -> SignalBreakdown:
    """Construct transparent breakdown from strictly verifiable HTTP/RSS/DB signals."""
    verified_claims = sum(1 for cl in candidate.claims if cl.verified)
    unverified_claims = sum(1 for cl in candidate.claims if not cl.verified)
    history = (channel_learning or {}).get(candidate.channel_type, {})
    wins = int(history.get("published_count", (channel_wins or {}).get(candidate.channel_type, 0)))
    history_n = int(history.get("resolved_outcome_count", 0))
    rank_adjustment = int(history.get("rank_adjustment", 0))
    rank_explanation = str(
        history.get("rank_explanation", "No resolved historical outcomes; no rank adjustment.")
    )
    reach_val = candidate.estimated_reach if (candidate.estimated_reach and candidate.estimated_reach > 0) else None

    effective_http = candidate.http_status or next(
        (ev.http_status for ev in candidate.evidence_items if ev.http_status), 0
    )
    return SignalBreakdown(
        http_reachable=200 <= effective_http < 400 and bool(candidate.evidence_items),
        http_status=effective_http,
        days_since_last_post=candidate.days_inactive,
        active_within_cutoff=(
            candidate.days_inactive is not None and candidate.days_inactive <= cutoff_days
        ),
        cutoff_days_used=cutoff_days,
        posts_per_month=candidate.posts_per_month,
        verified_competitor_overlap_count=len(candidate.competitor_overlap),
        verified_competitor_overlap=list(candidate.competitor_overlap),
        has_public_submission_url=bool(candidate.submission_url),
        verified_claims_count=verified_claims,
        unverified_claims_count=unverified_claims,
        logged_outcome_wins=wins,
        historical_completed_outcomes=history_n,
        historical_published=wins if history else 0,
        historical_declined=int(history.get("declined_count", 0)),
        historical_published_rate_pct=history.get("published_rate_pct"),
        historical_rank_adjustment=rank_adjustment,
        historical_rank_explanation=rank_explanation,
        estimated_reach=reach_val,
        reach_status=f"{reach_val:,} (founder-entered)" if reach_val else "unknown",
    )


def _signal_sort_key(c: PartnerCandidate) -> tuple:
    sb = c.signal_breakdown
    return (
        c.status == "active",
        sb.verified_competitor_overlap_count,
        sb.has_public_submission_url,
        sb.historical_rank_adjustment,
        sb.posts_per_month,
        -(sb.days_since_last_post if sb.days_since_last_post is not None else 9999),
    )


def apply_deterministic_filters(
    candidates: List[PartnerCandidate],
    profile: StartupProfile,
    previously_pitched_keys: set[str],
    channel_boosts: Dict[str, float],
    db: ReachBridgeDB,
    client: httpx.Client,
    now_utc: Optional[datetime] = None,
    inactive_cutoff_days: int = INACTIVE_CUTOFF_DAYS,
    channel_learning: Optional[Dict[str, Dict[str, object]]] = None,
) -> List[PartnerCandidate]:
    """Run zero-token filters: deduplicate, >cutoff-day kill gate, competitor overlap, public paths, signal breakdown."""
    seen_names: set[str] = set()
    processed: List[PartnerCandidate] = []

    for c in candidates:
        norm_name = c.name.strip().lower()
        if norm_name in seen_names:
            continue
        seen_names.add(norm_name)

        if c.status == "killed_unreachable":
            c.signal_breakdown = build_signal_breakdown(
                c, channel_boosts, cutoff_days=inactive_cutoff_days, channel_learning=channel_learning
            )
            processed.append(c)
            continue

        partner_key = (c.feed_url or c.homepage_url or c.name).strip().lower()
        if partner_key in previously_pitched_keys:
            c.status = "killed_inactive"
            c.kill_reason = "Already pitched in previous weekly memory ledger"
            c.signal_breakdown = build_signal_breakdown(
                c, channel_boosts, cutoff_days=inactive_cutoff_days, channel_learning=channel_learning
            )
            processed.append(c)
            continue

        latest_iso, days_inactive, posts_per_month = compute_cadence_and_recency(c, now_utc=now_utc)
        c.last_published_at = latest_iso
        c.days_inactive = days_inactive
        c.posts_per_month = posts_per_month

        if days_inactive is None:
            c.status = "killed_unreachable"
            c.kill_reason = "No parseable publish timestamp in fetched feed"
            c.signal_breakdown = build_signal_breakdown(
                c, channel_boosts, cutoff_days=inactive_cutoff_days, channel_learning=channel_learning
            )
            processed.append(c)
            continue

        if days_inactive > inactive_cutoff_days:
            c.status = "killed_inactive"
            c.kill_reason = f"Inactive channel ({days_inactive} days since last post > {inactive_cutoff_days}d cutoff)"
            c.signal_breakdown = build_signal_breakdown(
                c, channel_boosts, cutoff_days=inactive_cutoff_days, channel_learning=channel_learning
            )
            processed.append(c)
            continue

        c.competitor_overlap = detect_competitor_overlap(c, profile.competitors)
        c.status = "active"
        if not c.claims:
            c.claims = build_default_claims_from_evidence(c.evidence_items)
        c.signal_breakdown = build_signal_breakdown(
            c, channel_boosts, cutoff_days=inactive_cutoff_days, channel_learning=channel_learning
        )
        processed.append(c)

    processed.sort(key=_signal_sort_key, reverse=True)

    # Probe public submission paths only for top 10 active candidates (saves 80% HTTP time)
    top_active = [c for c in processed if c.status == "active"][:10]
    with ThreadPoolExecutor(max_workers=5) as pool:
        futures = {
            pool.submit(find_public_submission_info, c.homepage_url, db, client): c
            for c in top_active
            if not c.submission_url and c.homepage_url
        }
        for fut, cand in futures.items():
            try:
                sub_url, sub_notes = fut.result()
                cand.submission_url = sub_url
                cand.submission_guidelines = sub_notes
                cand.signal_breakdown = build_signal_breakdown(
                    cand, channel_boosts, cutoff_days=inactive_cutoff_days, channel_learning=channel_learning
                )
            except Exception:
                pass

    processed.sort(key=_signal_sort_key, reverse=True)
    return processed


def build_decision_brief(
    candidate: PartnerCandidate,
    proposal: Optional[DealProposal],
    critique: Optional[CritiqueResult],
    margin_limits: MarginLimits,
) -> DecisionBrief:
    """Build explicit Case For / Case Against / Unverified Claims brief for Human Checkpoint."""
    case_for: List[str] = []
    case_against: List[str] = []
    unverified: List[str] = []

    if candidate.days_inactive is not None:
        case_for.append(
            f"Active channel: published {candidate.days_inactive}d ago ({candidate.posts_per_month}/mo cadence)."
        )
    if candidate.competitor_overlap:
        case_for.append(
            f"Verified competitor overlap: {', '.join(candidate.competitor_overlap)} mentioned in fetched feed."
        )
    else:
        case_against.append("Adjacent audience only: no direct competitor mention found in fetched feed entries.")

    if candidate.submission_url:
        case_for.append(f"Public partner/guest path verified: {candidate.submission_url}")
    else:
        case_against.append("No public submission/sponsor form found on root site; cold outreach required.")

    if proposal:
        if (
            proposal.proposed_cpa_eur <= margin_limits.max_safe_cpa_eur
            and proposal.proposed_rev_share_pct <= margin_limits.max_safe_rev_share_pct
        ):
            case_for.append(
                f"Unit-economics compliant offer: {proposal.offer_summary} (CPA €{proposal.proposed_cpa_eur} <= €{margin_limits.max_safe_cpa_eur} cap)."
            )
        else:
            case_against.append(
                f"Proposed economics exceed safe cap (€{margin_limits.max_safe_cpa_eur} CPA / {margin_limits.max_safe_rev_share_pct}% rev-share)."
            )

    if critique:
        for v in critique.deterministic_violations:
            case_against.append(f"Firewall violation: {v}")
        for issue in critique.critic_issues:
            case_against.append(f"Red-Team Critic: {issue}")

    if candidate.estimated_reach and candidate.estimated_reach > 0:
        case_for.append(f"Founder-verified audience reach: {candidate.estimated_reach:,}.")
    else:
        unverified.append("Partner audience reach is unknown (conversion volume cannot be reliably projected).")

    for cl in candidate.claims:
        if not cl.verified:
            unverified.append(f"Stripped unverified quote: “{cl.quote[:120]}” ({cl.verification_note})")

    if candidate.fetch_status == "cached_live":
        unverified.append("Served from cached HTTP response (within cache TTL); re-fetch live if time-sensitive.")

    return DecisionBrief(
        partner_id=candidate.id,
        case_for=case_for,
        case_against=case_against,
        unverified_claims=unverified,
    )

