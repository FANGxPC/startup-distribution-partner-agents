"""Anti-hallucination citation verifier and deterministic anti-slop pitch firewall."""

from __future__ import annotations

import re
from difflib import SequenceMatcher
from typing import List, Optional, Tuple

from src.config import BANNED_SLOP_PHRASES, MAX_PITCH_WORDS
from src.schemas import (
    ClaimRecord,
    DealProposal,
    EvidenceItem,
    MarginLimits,
    PartnerCandidate,
    StartupProfile,
    TopicGapAnalysis,
    utc_now_iso,
)


def normalize_text(text: str) -> str:
    cleaned = re.sub(r"[^a-z0-9\s]", " ", text.lower())
    return re.sub(r"\s+", " ", cleaned).strip()


def verify_quote_in_sources(
    quote: str,
    evidence_items: List[EvidenceItem],
    min_ratio: float = 0.85,
) -> Tuple[bool, Optional[EvidenceItem]]:
    """Verify a quote exists verbatim or near-verbatim in the actual fetched evidence."""
    norm_quote = normalize_text(quote)
    if len(norm_quote) < 12:
        return False, None

    q_tokens = norm_quote.split()
    for ev in evidence_items:
        source_norm = normalize_text(f"{ev.title} {ev.raw_excerpt}")
        if not source_norm:
            continue
        if norm_quote in source_norm:
            return True, ev

        s_tokens = source_norm.split()
        if len(s_tokens) >= len(q_tokens):
            window = len(q_tokens)
            for idx in range(0, len(s_tokens) - window + 1):
                chunk = " ".join(s_tokens[idx : idx + window])
                if SequenceMatcher(None, norm_quote, chunk).ratio() >= min_ratio:
                    return True, ev
    return False, None


def build_verified_claims(
    analysis: TopicGapAnalysis,
    evidence_items: List[EvidenceItem],
) -> Tuple[TopicGapAnalysis, int, List[ClaimRecord]]:
    """Verify extracted quotes against fetched evidence and return (cleaned_analysis, stripped_count, all_claims)."""
    verified_quotes = []
    claims: List[ClaimRecord] = []
    stripped_count = 0
    seen_urls: set[str] = set()
    fallback_fetch_at = next((ev.fetched_at for ev in evidence_items if ev.fetched_at), utc_now_iso())

    for eq in analysis.extracted_quotes:
        matched, matched_ev = verify_quote_in_sources(eq.verbatim_quote, evidence_items)
        if matched and matched_ev is not None:
            eq.source_url = matched_ev.source_url
            verified_quotes.append(eq)
            if not matched_ev.verified_quote:
                matched_ev.verified_quote = eq.verbatim_quote
                matched_ev.quote_verified = True
            seen_urls.add(matched_ev.source_url)
            claims.append(
                ClaimRecord(
                    quote=eq.verbatim_quote,
                    source_url=matched_ev.source_url,
                    published_at=matched_ev.published_at,
                    fetched_at=matched_ev.fetched_at or fallback_fetch_at,
                    fetch_source=matched_ev.fetch_source or "live_ok",
                    verified=True,
                    competitor_mentioned=eq.competitor_mentioned or matched_ev.competitor_mentioned,
                    verification_note="Verbatim/near-verbatim match verified in HTTP-fetched feed",
                )
            )
        else:
            stripped_count += 1
            claims.append(
                ClaimRecord(
                    quote=eq.verbatim_quote,
                    source_url=eq.source_url,
                    published_at="",
                    fetched_at=fallback_fetch_at,
                    fetch_source="unverified_llm",
                    verified=False,
                    competitor_mentioned=eq.competitor_mentioned,
                    verification_note="Stripped ungrounded claim: quote absent from fetched source body",
                )
            )

    # Ensure every fetched evidence item also has an auditable claim entry
    for ev in evidence_items[:5]:
        if ev.source_url in seen_urls and ev.quote_verified:
            continue
        is_ok = 200 <= ev.http_status < 400 and bool(ev.raw_excerpt.strip() or ev.title.strip())
        snippet = ev.verified_quote or (ev.raw_excerpt[:220] if ev.raw_excerpt else ev.title)
        claims.append(
            ClaimRecord(
                quote=snippet,
                source_url=ev.source_url,
                published_at=ev.published_at,
                fetched_at=ev.fetched_at or fallback_fetch_at,
                fetch_source=ev.fetch_source or ("live_ok" if is_ok else "failed"),
                verified=is_ok,
                competitor_mentioned=ev.competitor_mentioned,
                verification_note=(
                    f"Direct fetched excerpt (HTTP {ev.http_status})"
                    if is_ok
                    else f"Source fetch failed or empty (HTTP {ev.http_status})"
                ),
            )
        )

    cleaned = analysis.model_copy(update={"extracted_quotes": verified_quotes})
    return cleaned, stripped_count, claims


def build_default_claims_from_evidence(evidence_items: List[EvidenceItem]) -> List[ClaimRecord]:
    """Build baseline ClaimRecord entries directly from raw HTTP-fetched evidence before/without Analyst LLM."""
    claims: List[ClaimRecord] = []
    for ev in evidence_items[:5]:
        is_ok = 200 <= ev.http_status < 400 and bool(ev.raw_excerpt.strip() or ev.title.strip())
        claims.append(
            ClaimRecord(
                quote=ev.verified_quote or (ev.raw_excerpt[:220] if ev.raw_excerpt else ev.title),
                source_url=ev.source_url,
                published_at=ev.published_at,
                fetched_at=ev.fetched_at or utc_now_iso(),
                fetch_source=ev.fetch_source or ("live_ok" if is_ok else "failed"),
                verified=is_ok,
                competitor_mentioned=ev.competitor_mentioned,
                verification_note=(
                    f"Fetched feed excerpt (HTTP {ev.http_status})"
                    if is_ok
                    else f"Fetch failed (HTTP {ev.http_status})"
                ),
            )
        )
    return claims


def enforce_grounded_analysis(
    analysis: TopicGapAnalysis,
    evidence_items: List[EvidenceItem],
) -> Tuple[TopicGapAnalysis, int]:
    """Strip any extracted quote not grounded in real fetched feed content."""
    cleaned, stripped_count, _ = build_verified_claims(analysis, evidence_items)
    return cleaned, stripped_count


_SENSITIVE_CLAIM_TOKENS = [
    "soc2",
    "soc 2",
    "hipaa",
    "iso 27001",
    "iso27001",
    "fedramp",
    "unlimited free",
    "mobile app",
]


def validate_pitch_antislop(
    proposal: DealProposal,
    candidate: PartnerCandidate,
    profile: StartupProfile,
    margin_limits: MarginLimits,
    max_pitch_words: int = MAX_PITCH_WORDS,
) -> List[str]:
    """Deterministic firewall blocking generic slop, unverified claims, missing citations, and margin leaks."""
    violations: List[str] = []
    pitch_lower = proposal.pitch_body.lower()
    word_count = len(proposal.pitch_body.split())

    if word_count > max_pitch_words:
        violations.append(f"OVER_WORD_LIMIT: Pitch has {word_count} words (max {max_pitch_words}).")

    for phrase in BANNED_SLOP_PHRASES:
        if phrase in pitch_lower:
            violations.append(f"CLICHE_DETECTED: Contains generic phrase '{phrase}'.")

    real_titles = [ev.title.strip() for ev in candidate.evidence_items if ev.title.strip()]
    if real_titles:
        norm_pitch = normalize_text(proposal.pitch_body)
        norm_cited = normalize_text(proposal.cited_episode_title)

        def _matches_title(raw_title: str) -> bool:
            norm_title = normalize_text(raw_title)
            if not norm_title:
                return False
            if len(norm_title) >= 6:
                if norm_title[:35] in norm_pitch:
                    return True
            elif re.search(rf"\b{re.escape(norm_title)}\b", norm_pitch):
                return True

            if not norm_cited:
                return False
            if norm_cited == norm_title:
                return True
            return (
                len(norm_cited) >= 6
                and len(norm_title) >= 6
                and (norm_cited[:35] in norm_title or norm_title[:35] in norm_cited)
            )

        if not any(_matches_title(title) for title in real_titles):
            violations.append(
                "MISSING_REAL_CITATION: Pitch must explicitly reference a real fetched episode/post title."
            )

    if proposal.proposed_cpa_eur > margin_limits.max_safe_cpa_eur:
        violations.append(
            f"MARGIN_CPA_EXCEEDED: Proposed CPA €{proposal.proposed_cpa_eur} > safe limit €{margin_limits.max_safe_cpa_eur}."
        )

    if proposal.proposed_rev_share_pct > margin_limits.max_safe_rev_share_pct:
        violations.append(
            f"MARGIN_REVSHARE_EXCEEDED: Proposed {proposal.proposed_rev_share_pct}% > safe limit {margin_limits.max_safe_rev_share_pct}%."
        )

    truth_text = normalize_text(f"{profile.one_liner} {' '.join(profile.verified_capabilities)}")
    combined_pitch = normalize_text(f"{proposal.pitch_body} {proposal.newsletter_blurb}")
    for claim_kw in _SENSITIVE_CLAIM_TOKENS:
        if normalize_text(claim_kw) in combined_pitch and normalize_text(claim_kw) not in truth_text:
            violations.append(
                f"UNVERIFIED_CLAIM: Mentions '{claim_kw}' which is absent from verified_capabilities."
            )

    return violations

