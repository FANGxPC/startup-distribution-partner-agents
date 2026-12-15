"""Content & Topic-Gap Analyst Agent: Extracts grounded audience insights and verbatim quotes."""

from __future__ import annotations

from typing import Optional, Tuple

from src.llm_router import FreeLLMRouter
from src.schemas import PartnerCandidate, StartupProfile, TopicGapAnalysis
from src.tools.deterministic import build_signal_breakdown
from src.tools.grounding import build_verified_claims


def run_analyst_for_candidate(
    candidate: PartnerCandidate,
    profile: StartupProfile,
    router: FreeLLMRouter,
    run_id: str,
    max_evidence_items: int = 5,
    excerpt_chars: int = 650,
    max_tokens: Optional[int] = None,
) -> Tuple[PartnerCandidate, int]:
    """Analyze real fetched evidence items and strip any quote not grounded in source text."""
    if not candidate.evidence_items:
        return candidate, 0

    evidence_block = "\n\n".join(
        f"[{idx + 1}] Title: {ev.title}\n"
        f"Published: {ev.published_at}\n"
        f"URL: {ev.source_url}\n"
        f"Excerpt: {ev.raw_excerpt[:excerpt_chars]}"
        for idx, ev in enumerate(candidate.evidence_items[:max_evidence_items])
    )

    sys_prompt = (
        "You are a distribution content analyst. Analyze ONLY the real fetched episodes/posts below. "
        "Summarize the channel's real audience concisely, identify 1-2 specific topic gaps relevant to the startup's ICP, "
        "and extract up to 2 short VERBATIM quotes copied word-for-word from the Excerpt or Title fields. "
        "Never invent quotes, URLs, or facts not present in the provided text."
    )
    user_prompt = (
        f"Startup: {profile.name} — {profile.one_liner}\n"
        f"Target ICP: {profile.target_icp}\n"
        f"Competitors: {', '.join(profile.competitors)}\n\n"
        f"Channel: {candidate.name} ({candidate.channel_type})\n"
        f"Fetched Content:\n{evidence_block}"
    )

    analysis, _, _ = router.call_structured(
        role="analyst",
        system_prompt=sys_prompt,
        user_prompt=user_prompt,
        schema_cls=TopicGapAnalysis,
        run_id=run_id,
        node_name=f"analyst:{candidate.id}",
        max_tokens=max_tokens,
    )

    cleaned, stripped_count, claims = build_verified_claims(analysis, candidate.evidence_items)
    updated = candidate.model_copy(
        update={
            "audience_summary": cleaned.audience_summary,
            "topic_gaps": cleaned.topic_gaps,
            "evidence_items": candidate.evidence_items,
            "claims": claims,
            "stripped_claims_count": stripped_count,
        }
    )
    updated.signal_breakdown = build_signal_breakdown(updated)
    return updated, stripped_count

