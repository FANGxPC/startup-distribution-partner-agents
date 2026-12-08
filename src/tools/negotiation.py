"""Deterministic break-even negotiation math and counter-offer drafter."""

from __future__ import annotations

from typing import Optional

from src.config import RISK_BUFFER
from src.llm_router import FreeLLMRouter
from src.schemas import (
    MarginLimits,
    NegotiationReplyDraft,
    NegotiationResult,
    StartupProfile,
)
from src.tools.deterministic import compute_margin_limits


def evaluate_partner_quote(
    partner_name: str,
    asked_flat_fee_eur: float,
    asked_rev_share_pct: float,
    estimated_reach: int,
    assumed_ctr_pct: float,
    assumed_signup_conv_pct: float,
    profile: StartupProfile,
    partner_reply_text: str = "",
    router: Optional[FreeLLMRouter] = None,
    run_id: str = "negotiation",
) -> NegotiationResult:
    """Compute exact break-even math first; optionally draft a polite counter-offer using free LLM."""
    limits: MarginLimits = compute_margin_limits(profile)
    expected_clicks = estimated_reach * (assumed_ctr_pct / 100.0)
    expected_signups = round(expected_clicks * (assumed_signup_conv_pct / 100.0), 2)
    gross_profit_per_signup = profile.ltv_eur * (profile.gross_margin_pct / 100.0)
    expected_gross_profit = round(expected_signups * gross_profit_per_signup, 2)
    max_safe_flat_fee = round(max(0.0, expected_gross_profit * (1.0 - RISK_BUFFER)), 2)

    flat_ok = asked_flat_fee_eur <= max_safe_flat_fee
    rev_ok = asked_rev_share_pct <= limits.max_safe_rev_share_pct
    is_profitable = flat_ok and rev_ok

    if is_profitable:
        recommendation = (
            f"SAFE WITHIN MARGIN: Ask (€{asked_flat_fee_eur:.0f} flat / {asked_rev_share_pct:.1f}% rev-share) "
            f"fits under safe limits (€{max_safe_flat_fee:.0f} max flat, {limits.max_safe_rev_share_pct:.1f}% max rev-share)."
        )
    else:
        reasons = []
        if not flat_ok:
            reasons.append(
                f"€{asked_flat_fee_eur:.0f} flat exceeds break-even safe cap of €{max_safe_flat_fee:.0f} "
                f"(at {assumed_ctr_pct}% CTR & {assumed_signup_conv_pct}% paid conversion = ~{expected_signups} signups)"
            )
        if not rev_ok:
            reasons.append(
                f"{asked_rev_share_pct:.1f}% rev-share exceeds {limits.max_safe_rev_share_pct:.1f}% margin cap"
            )
        recommendation = (
            "COUNTER-OFFER REQUIRED: "
            + "; ".join(reasons)
            + f". Propose €{round(max_safe_flat_fee * 0.7, 0):.0f} base + €{limits.max_safe_cpa_eur:.0f} per paid signup "
            f"(or ≤{limits.max_safe_rev_share_pct:.1f}% capped rev-share)."
        )

    counter_draft: Optional[NegotiationReplyDraft] = None
    if router is not None and router.available_providers():
        sys_prompt = (
            "You are a founder negotiating a partnership politely and transparently. "
            "Respect the exact numeric caps provided and never exceed them. Keep the reply under 120 words."
        )
        user_prompt = (
            f"Startup: {profile.name} — {profile.one_liner}\n"
            f"Partner: {partner_name}\n"
            f"Partner's reply: {partner_reply_text or f'Asked €{asked_flat_fee_eur} flat / {asked_rev_share_pct}% rev-share'}\n"
            f"Deterministic Guidance: {recommendation}\n"
            "Write a warm, respectful counter-offer reply explaining the math and offering the performance hybrid."
        )
        try:
            counter_draft, _, _ = router.call_structured(
                role="strategist",
                system_prompt=sys_prompt,
                user_prompt=user_prompt,
                schema_cls=NegotiationReplyDraft,
                run_id=run_id,
                node_name=f"negotiation:{partner_name[:20]}",
            )
        except Exception:
            counter_draft = None

    return NegotiationResult(
        partner_name=partner_name,
        asked_flat_fee_eur=asked_flat_fee_eur,
        asked_rev_share_pct=asked_rev_share_pct,
        estimated_reach=estimated_reach,
        assumed_ctr_pct=assumed_ctr_pct,
        assumed_signup_conv_pct=assumed_signup_conv_pct,
        expected_paid_signups=expected_signups,
        expected_gross_profit_eur=expected_gross_profit,
        max_safe_flat_fee_eur=max_safe_flat_fee,
        max_safe_bounty_per_signup_eur=limits.max_safe_cpa_eur,
        is_profitable_at_ask=is_profitable,
        recommendation=recommendation,
        counter_draft=counter_draft,
    )

