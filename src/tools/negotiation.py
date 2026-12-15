"""Deterministic break-even negotiation math, sensitivity table, and counter-offer drafter."""

from __future__ import annotations

from typing import List, Optional

from src.llm_router import FreeLLMRouter
from src.schemas import (
    MarginLimits,
    NegotiationReplyDraft,
    NegotiationResult,
    RunParameters,
    SensitivityRow,
    StartupProfile,
)
from src.tools.deterministic import compute_margin_limits


def build_sensitivity_table(
    estimated_reach: int,
    asked_flat_fee_eur: float,
    gross_profit_per_signup: float,
    risk_buffer: float,
) -> List[SensitivityRow]:
    """Build deterministic sensitivity grid across CTR and click-to-paid conversion assumptions."""
    ctrs = [0.5, 1.0, 2.0, 3.5]
    convs = [1.0, 2.0, 3.0, 5.0]
    rows: List[SensitivityRow] = []
    safe_factor = 1.0 - risk_buffer

    for ctr in ctrs:
        clicks = round(estimated_reach * (ctr / 100.0), 1)
        for conv in convs:
            signups = round(clicks * (conv / 100.0), 2)
            gp = round(signups * gross_profit_per_signup, 2)
            net = round(gp - asked_flat_fee_eur, 2)
            roi = round(((gp - asked_flat_fee_eur) / asked_flat_fee_eur) * 100.0, 1) if asked_flat_fee_eur > 0 else None
            within_buf = asked_flat_fee_eur <= (gp * safe_factor)
            rows.append(
                SensitivityRow(
                    ctr_pct=ctr,
                    conv_pct=conv,
                    expected_clicks=clicks,
                    expected_paid_signups=signups,
                    expected_gross_profit_eur=gp,
                    net_profit_eur=net,
                    roi_pct=roi,
                    within_safe_buffer=within_buf,
                )
            )
    return rows


def evaluate_partner_quote(
    partner_name: str,
    asked_flat_fee_eur: float,
    asked_rev_share_pct: float,
    estimated_reach: Optional[int],
    assumed_ctr_pct: Optional[float],
    assumed_signup_conv_pct: Optional[float],
    profile: StartupProfile,
    partner_reply_text: str = "",
    router: Optional[FreeLLMRouter] = None,
    run_id: str = "negotiation",
    params: Optional[RunParameters] = None,
) -> NegotiationResult:
    """Compute break-even signups, required conversion %, sensitivity table, and optional counter-offer."""
    p = params or RunParameters()
    limits: MarginLimits = compute_margin_limits(profile, params=p)
    gross_profit_per_signup = round(profile.ltv_eur * (profile.gross_margin_pct / 100.0), 2)
    req_signups = round(asked_flat_fee_eur / gross_profit_per_signup, 2) if gross_profit_per_signup > 0 else 0.0

    reach_known = estimated_reach is not None and estimated_reach > 0
    reach_display = f"{estimated_reach:,}" if reach_known else "unknown"

    if not reach_known:
        rev_ok = asked_rev_share_pct <= limits.max_safe_rev_share_pct
        is_profitable: Optional[bool] = False if (asked_flat_fee_eur > 0 or not rev_ok) else True
        recommendation = (
            f"REACH UNKNOWN: Cannot project expected clicks/signups without verified partner reach. "
            f"At €{gross_profit_per_signup:.2f} gross profit/signup, €{asked_flat_fee_eur:.0f} flat requires "
            f"{req_signups:.2f} paid signups just to break even (0% margin). Propose a performance bounty "
            f"up to €{limits.max_safe_cpa_eur:.2f}/paid signup or ≤{limits.max_safe_rev_share_pct:.1f}% rev-share."
        )
        return NegotiationResult(
            partner_name=partner_name,
            asked_flat_fee_eur=asked_flat_fee_eur,
            asked_rev_share_pct=asked_rev_share_pct,
            estimated_reach=None,
            reach_known=False,
            reach_display="unknown",
            assumed_ctr_pct=assumed_ctr_pct,
            assumed_signup_conv_pct=assumed_signup_conv_pct,
            gp_per_signup_eur=gross_profit_per_signup,
            required_break_even_signups=req_signups,
            required_break_even_conv_pct=None,
            required_safe_conv_pct=None,
            expected_paid_signups=None,
            expected_gross_profit_eur=None,
            max_safe_flat_fee_eur=None,
            max_safe_bounty_per_signup_eur=limits.max_safe_cpa_eur,
            is_profitable_at_ask=is_profitable,
            recommendation=recommendation,
            sensitivity_table=[],
            counter_draft=None,
        )

    assert estimated_reach is not None
    if assumed_ctr_pct is None or assumed_signup_conv_pct is None:
        return NegotiationResult(
            partner_name=partner_name,
            asked_flat_fee_eur=asked_flat_fee_eur,
            asked_rev_share_pct=asked_rev_share_pct,
            estimated_reach=estimated_reach,
            reach_known=True,
            reach_display=reach_display,
            assumed_ctr_pct=assumed_ctr_pct,
            assumed_signup_conv_pct=assumed_signup_conv_pct,
            gp_per_signup_eur=gross_profit_per_signup,
            required_break_even_signups=req_signups,
            required_break_even_conv_pct=None,
            required_safe_conv_pct=None,
            expected_paid_signups=None,
            expected_gross_profit_eur=None,
            max_safe_flat_fee_eur=None,
            max_safe_bounty_per_signup_eur=limits.max_safe_cpa_eur,
            is_profitable_at_ask=None,
            recommendation=(
                "Reach is known, but click-through and signup conversion assumptions are missing. "
                "Add both before estimating clicks, signups, or return."
            ),
            sensitivity_table=[],
            counter_draft=None,
        )

    expected_clicks = estimated_reach * (assumed_ctr_pct / 100.0)
    expected_signups = round(expected_clicks * (assumed_signup_conv_pct / 100.0), 2)
    expected_gross_profit = round(expected_signups * gross_profit_per_signup, 2)
    max_safe_flat_fee = round(max(0.0, expected_gross_profit * (1.0 - p.risk_buffer)), 2)

    req_conv_pct = round((req_signups / expected_clicks) * 100.0, 2) if expected_clicks > 0 else None
    safe_denom = expected_clicks * (1.0 - p.risk_buffer)
    req_safe_conv_pct = round((req_signups / safe_denom) * 100.0, 2) if safe_denom > 0 else None

    flat_ok = asked_flat_fee_eur <= max_safe_flat_fee
    rev_ok = asked_rev_share_pct <= limits.max_safe_rev_share_pct
    is_profitable_val = flat_ok and rev_ok

    sensitivity = build_sensitivity_table(
        estimated_reach=estimated_reach,
        asked_flat_fee_eur=asked_flat_fee_eur,
        gross_profit_per_signup=gross_profit_per_signup,
        risk_buffer=p.risk_buffer,
    )

    if is_profitable_val:
        recommendation = (
            f"SAFE WITHIN MARGIN: Ask (€{asked_flat_fee_eur:.0f} flat / {asked_rev_share_pct:.1f}% rev-share) "
            f"fits under safe limits (€{max_safe_flat_fee:.0f} max flat, {limits.max_safe_rev_share_pct:.1f}% max rev-share). "
            f"Break-even requires {req_signups:.2f} signups ({req_conv_pct or 0:.2f}% click-to-paid conv)."
        )
    else:
        reasons = []
        if not flat_ok:
            reasons.append(
                f"€{asked_flat_fee_eur:.0f} flat exceeds break-even safe cap of €{max_safe_flat_fee:.0f} "
                f"(needs {req_signups:.2f} paid signups = {req_conv_pct or 0:.2f}% conv break-even vs {assumed_signup_conv_pct}% assumed)"
            )
        if not rev_ok:
            reasons.append(
                f"{asked_rev_share_pct:.1f}% rev-share exceeds {limits.max_safe_rev_share_pct:.1f}% margin cap"
            )
        recommendation = (
            "COUNTER-OFFER REQUIRED: "
            + "; ".join(reasons)
            + f". Propose €{round(max_safe_flat_fee * p.counter_base_fee_ratio, 0):.0f} base + €{limits.max_safe_cpa_eur:.0f} per paid signup "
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
        reach_known=True,
        reach_display=reach_display,
        assumed_ctr_pct=assumed_ctr_pct,
        assumed_signup_conv_pct=assumed_signup_conv_pct,
        gp_per_signup_eur=gross_profit_per_signup,
        required_break_even_signups=req_signups,
        required_break_even_conv_pct=req_conv_pct,
        required_safe_conv_pct=req_safe_conv_pct,
        expected_paid_signups=expected_signups,
        expected_gross_profit_eur=expected_gross_profit,
        max_safe_flat_fee_eur=max_safe_flat_fee,
        max_safe_bounty_per_signup_eur=limits.max_safe_cpa_eur,
        is_profitable_at_ask=is_profitable_val,
        recommendation=recommendation,
        sensitivity_table=sensitivity,
        counter_draft=counter_draft,
    )

