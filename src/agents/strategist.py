"""Deal Strategist Agent: Crafts margin-safe offers, grounded pitches, and Plug-and-Play Partner Kits."""

from __future__ import annotations

import re
from typing import List, Optional, Tuple

from src.config import MAX_PITCH_WORDS
from src.llm_router import FreeLLMRouter
from src.schemas import DealProposal, MarginLimits, PartnerCandidate, StartupProfile


def make_utm_slug(startup_name: str, partner_name: str) -> str:
    raw = f"{startup_name}_{partner_name}".lower()
    slug = re.sub(r"[^a-z0-9]+", "_", raw).strip("_")
    return slug[:48] or "partner_campaign"


def run_strategist_for_candidate(
    candidate: PartnerCandidate,
    profile: StartupProfile,
    margin_limits: MarginLimits,
    router: FreeLLMRouter,
    run_id: str,
    revision_feedback: Optional[List[str]] = None,
    max_pitch_words: int = MAX_PITCH_WORDS,
    max_tokens: Optional[int] = None,
) -> Tuple[DealProposal, str, str]:
    evidence_summary = "\n".join(
        f"- Title: {ev.title} | Date: {ev.published_at} | URL: {ev.source_url}"
        for ev in candidate.evidence_items[:3]
    )
    caps_str = "\n".join(f"- {cap}" for cap in profile.verified_capabilities) or f"- {profile.one_liner}"
    gaps_str = "; ".join(candidate.topic_gaps) or "Practical workflow deep-dive"
    feedback_block = ""
    if revision_feedback:
        feedback_block = (
            "\n\nCRITICAL REVISION REQUIRED — Fix EVERY issue flagged below:\n"
            + "\n".join(f"* {issue}" for issue in revision_feedback)
        )

    sys_prompt = (
        "You are a crisp, high-signal startup partnership strategist. "
        "Draft a mutually beneficial partnership proposal that strictly respects unit-economics caps "
        "and avoids ALL generic sales clichés. "
        f"Rules: pitch_body MUST be <= {max_pitch_words} words, MUST cite at least one exact episode/post title "
        "from the provided evidence, MUST propose one concrete topic gap, and MUST NOT claim any capability "
        "outside the startup's verified_capabilities."
    )
    user_prompt = (
        f"Partner ID (must equal exactly): {candidate.id}\n"
        f"Partner Name: {candidate.name} ({candidate.channel_type})\n"
        f"Audience: {candidate.audience_summary}\n"
        f"Topic Gaps: {gaps_str}\n"
        f"Competitor Overlap Detected: {', '.join(candidate.competitor_overlap) or 'None direct'}\n"
        f"Recent Real Episodes/Posts:\n{evidence_summary}\n\n"
        f"Startup: {profile.name} — {profile.one_liner}\n"
        f"Target ICP: {profile.target_icp}\n"
        f"Verified Capabilities ONLY:\n{caps_str}\n\n"
        f"HARD MARGIN CAPS (DO NOT EXCEED):\n"
        f"- max_safe_cpa_eur: {margin_limits.max_safe_cpa_eur}\n"
        f"- max_safe_rev_share_pct: {margin_limits.max_safe_rev_share_pct}%\n"
        "Prefer 'Audience Swap' or 'Podcast Guest' (0 CPA / 0 rev-share) when appropriate, "
        "or 'Capped Affiliate' strictly within the caps above."
        f"{feedback_block}"
    )

    proposal, provider, model = router.call_structured(
        role="strategist",
        system_prompt=sys_prompt,
        user_prompt=user_prompt,
        schema_cls=DealProposal,
        run_id=run_id,
        node_name=f"strategist:{candidate.id}",
        max_tokens=max_tokens,
    )

    # Enforce exact partner_id and safe UTM slug deterministically
    proposal = proposal.model_copy(
        update={
            "partner_id": candidate.id,
            "utm_campaign": make_utm_slug(profile.name, candidate.name),
        }
    )
    return proposal, provider, f"{provider}:{model}"

