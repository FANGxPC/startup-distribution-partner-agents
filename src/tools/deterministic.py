"""Zero-token deterministic filters, margin guardrails, public submission finder, and leverage scoring."""

from __future__ import annotations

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
from src.schemas import MarginLimits, PartnerCandidate, StartupProfile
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


def compute_margin_limits(profile: StartupProfile) -> MarginLimits:
    """Deterministic unit-economics ceiling so partnerships never destroy margin."""
    gross_margin_ratio = profile.gross_margin_pct / 100.0
    max_safe_cpa = round(profile.ltv_eur * gross_margin_ratio * RISK_BUFFER, 2)
    max_safe_rev_share = round(min(30.0, profile.gross_margin_pct * 0.40), 1)
    return MarginLimits(
        max_safe_cpa_eur=max_safe_cpa,
        max_safe_rev_share_pct=max_safe_rev_share,
        risk_buffer=RISK_BUFFER,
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
    """Match real competitor names against fetched titles and excerpts."""
    matched: set[str] = set()
    for ev in candidate.evidence_items:
        haystack = f"{ev.title} {ev.raw_excerpt}".lower()
        for comp in competitors:
            comp_clean = comp.strip().lower()
            if comp_clean and comp_clean in haystack:
                matched.add(comp.strip())
                ev.competitor_mentioned = comp.strip()
    return sorted(matched)


def compute_leverage_score(
    candidate: PartnerCandidate,
    channel_boosts: Dict[str, float],
) -> float:
    """Transparent 0-100 deterministic leverage score."""
    score = 10.0  # Base score for verified reachable channel

    # 1. Freshness (max 25)
    if candidate.days_inactive is not None:
        if candidate.days_inactive <= 7:
            score += 25.0
        elif candidate.days_inactive <= 21:
            score += 18.0
        elif candidate.days_inactive <= INACTIVE_CUTOFF_DAYS:
            score += 8.0

    # 2. Competitor overlap bonus (max 30)
    if candidate.competitor_overlap:
        score += min(30.0, 20.0 + 10.0 * (len(candidate.competitor_overlap) - 1))

    # 3. Publishing cadence (max 15)
    if candidate.posts_per_month >= 4.0:
        score += 15.0
    elif candidate.posts_per_month >= 2.0:
        score += 10.0
    elif candidate.posts_per_month >= 1.0:
        score += 5.0

    # 4. Public submission path verified (10)
    if candidate.submission_url:
        score += 10.0

    # 5. Historical conversion boost from SQLite outcomes (max 10)
    score += min(10.0, channel_boosts.get(candidate.channel_type, 0.0))

    return round(min(100.0, score), 1)


def apply_deterministic_filters(
    candidates: List[PartnerCandidate],
    profile: StartupProfile,
    previously_pitched_keys: set[str],
    channel_boosts: Dict[str, float],
    db: ReachBridgeDB,
    client: httpx.Client,
    now_utc: Optional[datetime] = None,
) -> List[PartnerCandidate]:
    """Run all zero-token filters: deduplicate, >45d kill gate, competitor overlap, public paths, leverage score."""
    seen_names: set[str] = set()
    processed: List[PartnerCandidate] = []

    for c in candidates:
        norm_name = c.name.strip().lower()
        if norm_name in seen_names:
            continue
        seen_names.add(norm_name)

        if c.status == "killed_unreachable":
            processed.append(c)
            continue

        partner_key = (c.feed_url or c.homepage_url or c.name).strip().lower()
        if partner_key in previously_pitched_keys:
            c.status = "killed_inactive"
            c.kill_reason = "Already pitched in previous weekly memory ledger"
            processed.append(c)
            continue

        latest_iso, days_inactive, posts_per_month = compute_cadence_and_recency(c, now_utc=now_utc)
        c.last_published_at = latest_iso
        c.days_inactive = days_inactive
        c.posts_per_month = posts_per_month

        if days_inactive is None:
            c.status = "killed_unreachable"
            c.kill_reason = "No parseable publish timestamp in fetched feed"
            processed.append(c)
            continue

        if days_inactive > INACTIVE_CUTOFF_DAYS:
            c.status = "killed_inactive"
            c.kill_reason = f"Inactive channel ({days_inactive} days since last post > {INACTIVE_CUTOFF_DAYS}d cutoff)"
            processed.append(c)
            continue

        c.competitor_overlap = detect_competitor_overlap(c, profile.competitors)
        c.leverage_score = compute_leverage_score(c, channel_boosts)
        c.status = "active"
        if not c.claims:
            c.claims = build_default_claims_from_evidence(c.evidence_items)
        processed.append(c)

    processed.sort(key=lambda item: (item.status == "active", item.leverage_score), reverse=True)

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
                cand.leverage_score = compute_leverage_score(cand, channel_boosts)
            except Exception:
                pass

    processed.sort(key=lambda item: (item.status == "active", item.leverage_score), reverse=True)
    return processed

