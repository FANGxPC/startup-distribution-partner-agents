"""Red-Team Critic Agent: Deterministic anti-slop firewall + cross-model adversarial review."""

from __future__ import annotations

from typing import Optional

from src.config import MAX_PITCH_WORDS
from src.llm_router import FreeLLMRouter, NoLLMProviderError
from src.schemas import (
    CritiqueResult,
    DealProposal,
    LLMCritiqueOutput,
    MarginLimits,
    PartnerCandidate,
    StartupProfile,
)
from src.tools.grounding import validate_pitch_antislop


def run_critic_for_proposal(
    candidate: PartnerCandidate,
    proposal: DealProposal,
    profile: StartupProfile,
    margin_limits: MarginLimits,
    router: FreeLLMRouter,
    run_id: str,
    iteration: int,
    strategist_provider: str,
    strategist_model_label: str,
    max_pitch_words: int = MAX_PITCH_WORDS,
    max_tokens: Optional[int] = None,
) -> CritiqueResult:
    """Run deterministic firewall first, then cross-model Red-Team Critic (falling back to deterministic firewall if quota runs out)."""
    det_violations = validate_pitch_antislop(
        proposal, candidate, profile, margin_limits, max_pitch_words=max_pitch_words
    )

    sys_prompt = (
        "You are a ruthless BCG strategy partner and anti-spam brand officer auditing a startup's partnership pitch. "
        "Check if: (1) the partner's real audience genuinely fits the startup's ICP, "
        "(2) the pitch feels specific and human rather than generic AI flattery, and "
        "(3) the proposed value exchange makes commercial sense. "
        "If anything is weak, generic, or misaligned, set passed=false and give concrete revision_instructions."
    )
    user_prompt = (
        f"Startup: {profile.name} — {profile.one_liner}\n"
        f"Target ICP: {profile.target_icp}\n"
        f"Partner: {candidate.name} ({candidate.channel_type})\n"
        f"Partner Audience Summary: {candidate.audience_summary}\n"
        f"Real Fetched Titles: {[ev.title for ev in candidate.evidence_items[:3]]}\n\n"
        f"Proposed Deal Format: {proposal.deal_format}\n"
        f"Offer: {proposal.offer_summary} (CPA €{proposal.proposed_cpa_eur}, RevShare {proposal.proposed_rev_share_pct}%)\n"
        f"Pitch Subject: {proposal.pitch_subject}\n"
        f"Pitch Body:\n{proposal.pitch_body}\n"
    )

    try:
        llm_eval, critic_provider, critic_model = router.call_structured(
            role="critic",
            system_prompt=sys_prompt,
            user_prompt=user_prompt,
            schema_cls=LLMCritiqueOutput,
            run_id=run_id,
            node_name=f"critic:{candidate.id}:iter{iteration}",
            avoid_provider=strategist_provider,
            max_tokens=max_tokens,
        )
        passed = (len(det_violations) == 0) and llm_eval.passed
        return CritiqueResult(
            partner_id=candidate.id,
            iteration=iteration,
            passed=passed,
            deterministic_violations=det_violations,
            critic_issues=llm_eval.issues,
            revision_instructions=llm_eval.revision_instructions,
            strategist_model=strategist_model_label,
            critic_model=f"{critic_provider}:{critic_model}",
        )
    except NoLLMProviderError:
        passed = len(det_violations) == 0
        note = "LLM critic skipped due to provider rate/quota limit; deterministic anti-slop & margin firewall applied."
        return CritiqueResult(
            partner_id=candidate.id,
            iteration=iteration,
            passed=passed,
            deterministic_violations=det_violations,
            critic_issues=[note],
            revision_instructions="; ".join(det_violations) if det_violations else "",
            strategist_model=strategist_model_label,
            critic_model="deterministic_firewall",
        )

