"""Server-side rules for the founder's explicit decision checkpoint."""

from __future__ import annotations

from typing import Any, Dict, Iterable, List

from src.schemas import HumanDecision


class HumanGateError(ValueError):
    """Raised when a founder submission does not satisfy the review gate."""


def validate_human_decisions(
    state: Dict[str, Any], decisions_raw: Iterable[HumanDecision | Dict[str, Any]]
) -> List[HumanDecision]:
    proposals = state.get("proposals") or {}
    if not isinstance(proposals, dict) or not proposals:
        raise HumanGateError("This run has no partner proposals awaiting a founder decision.")

    decisions: List[HumanDecision] = []
    seen: set[str] = set()
    for raw in decisions_raw:
        try:
            decision = raw if isinstance(raw, HumanDecision) else HumanDecision.model_validate(raw)
        except Exception as exc:
            raise HumanGateError(f"A founder decision is incomplete or invalid: {exc}") from exc
        if decision.partner_id in seen:
            raise HumanGateError(f"Duplicate decision submitted for partner {decision.partner_id}.")
        seen.add(decision.partner_id)
        decisions.append(decision)

    expected = set(proposals)
    missing = expected - seen
    extra = seen - expected
    if missing:
        raise HumanGateError("Review and record a decision for every partner before committing.")
    if extra:
        raise HumanGateError("A decision was submitted for a partner outside this review queue.")

    candidates = {
        str(candidate.get("id", "")): candidate
        for candidate in state.get("candidates", [])
        if isinstance(candidate, dict)
    }
    critiques = state.get("critiques") or {}
    profile = state.get("startup_profile") or {}
    budget_minutes = int(float(profile.get("weekly_hours", 0) or 0) * 60)
    allocated_minutes = 0

    for decision in decisions:
        partner_id = decision.partner_id
        candidate = candidates.get(partner_id, {})
        name = str(candidate.get("name") or partner_id)
        if not candidate:
            raise HumanGateError(f"The saved candidate record for {name} is missing. Reload this review before deciding.")
        critique = critiques.get(partner_id) or {}
        is_flagged = candidate.get("status") == "killed_critic" or critique.get("passed") is False

        if len(decision.rationale.strip()) < 12:
            raise HumanGateError(f"Add a clear reason for your decision on {name} (at least 12 characters).")
        if not decision.evidence_reviewed:
            raise HumanGateError(f"Review the cited evidence and uncertainty for {name} before deciding.")

        if decision.decision == "reject":
            continue

        if not candidate.get("evidence_items"):
            raise HumanGateError(f"No public source evidence is attached to {name}; it cannot be approved.")

        if is_flagged and decision.decision == "approve":
            raise HumanGateError(f"{name} is critic-flagged. Choose Override AI and acknowledge the flagged risks, or reject it.")
        if decision.decision == "override_approve" and not is_flagged:
            raise HumanGateError(f"{name} has no critic flag to override. Choose Approve or Reject.")
        if decision.decision == "override_approve":
            if not decision.critic_flags_reviewed:
                raise HumanGateError(f"Review and acknowledge the critic's flagged risks for {name} before overriding.")
            if len(decision.rationale.strip()) < 24:
                raise HumanGateError(f"Explain why you are overriding the critic for {name} (at least 24 characters).")

        if not decision.offer_reviewed:
            raise HumanGateError(f"Review the offer terms and margin limits for {name} before approving.")
        if not decision.pitch_reviewed:
            raise HumanGateError(f"Review or edit the outreach draft for {name} before approving.")
        if len(decision.offer_value.strip()) < 5:
            raise HumanGateError(f"Add clear offer terms for {name} before approving.")
        if len(decision.edited_pitch.strip()) < 20:
            raise HumanGateError(f"Add a usable outreach draft for {name} before approving.")
        max_pitch_words = int((state.get("parameters") or {}).get("max_pitch_words", 145))
        pitch_word_count = len(decision.edited_pitch.split())
        if pitch_word_count > max_pitch_words:
            raise HumanGateError(
                f"The outreach draft for {name} has {pitch_word_count} words; keep it within the {max_pitch_words}-word limit."
            )
        if decision.allocated_minutes < 5:
            raise HumanGateError(f"Allocate at least 5 minutes to approved partner {name}.")
        allocated_minutes += decision.allocated_minutes

    if allocated_minutes > budget_minutes:
        raise HumanGateError(
            f"Weekly focus cap exceeded: selected partners require {allocated_minutes} mins > {budget_minutes} min budget."
        )

    return decisions
