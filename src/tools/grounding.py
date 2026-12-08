"""Anti-hallucination citation verifier and deterministic anti-slop pitch firewall."""

from __future__ import annotations

import re
from difflib import SequenceMatcher
from typing import List, Optional, Tuple

from src.config import BANNED_SLOP_PHRASES, MAX_PITCH_WORDS
from src.schemas import (
    DealProposal,
    EvidenceItem,
    MarginLimits,
    PartnerCandidate,
    StartupProfile,
    TopicGapAnalysis,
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


def enforce_grounded_analysis(
    analysis: TopicGapAnalysis,
    evidence_items: List[EvidenceItem],
) -> Tuple[TopicGapAnalysis, int]:
    """Strip any extracted quote not grounded in real fetched feed content."""
    verified_quotes = []
    stripped_count = 0

    for eq in analysis.extracted_quotes:
        matched, matched_ev = verify_quote_in_sources(eq.verbatim_quote, evidence_items)
        if matched and matched_ev is not None:
            eq.source_url = matched_ev.source_url
            verified_quotes.append(eq)
            if not matched_ev.verified_quote:
                matched_ev.verified_quote = eq.verbatim_quote
                matched_ev.quote_verified = True
        else:
            stripped_count += 1

    cleaned = analysis.model_copy(update={"extracted_quotes": verified_quotes})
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
) -> List[str]:
    """Deterministic firewall blocking generic slop, unverified claims, missing citations, and margin leaks."""
    violations: List[str] = []
    pitch_lower = proposal.pitch_body.lower()
    word_count = len(proposal.pitch_body.split())

    if word_count > MAX_PITCH_WORDS:
        violations.append(f"OVER_WORD_LIMIT: Pitch has {word_count} words (max {MAX_PITCH_WORDS}).")

    for phrase in BANNED_SLOP_PHRASES:
        if phrase in pitch_lower:
            violations.append(f"CLICHE_DETECTED: Contains generic phrase '{phrase}'.")

    real_titles = [ev.title.strip() for ev in candidate.evidence_items if ev.title.strip()]
    if real_titles:
        cited_found = any(
            normalize_text(title[:35]) in normalize_text(proposal.pitch_body)
            or normalize_text(proposal.cited_episode_title[:35]) in normalize_text(title)
            for title in real_titles
        )
        if not cited_found:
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

