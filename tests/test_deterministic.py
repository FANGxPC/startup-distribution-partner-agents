"""Tests for deterministic filters, margin math, public submission path finder, and negotiation ROI."""

from __future__ import annotations

from datetime import datetime, timedelta, timezone

import httpx
import respx

from src.db import ReachBridgeDB
from src.schemas import EvidenceItem, PartnerCandidate, StartupProfile
from src.tools.deterministic import (
    apply_deterministic_filters,
    compute_margin_limits,
    parse_timestamp_utc,
)
from src.tools.negotiation import evaluate_partner_quote


def make_profile() -> StartupProfile:
    return StartupProfile(
        name="SyncPulse",
        url="https://syncpulse.dev",
        one_liner="Turns engineering calls into verified Linear tickets.",
        target_icp="Seed B2B SaaS teams",
        verified_capabilities=["Linear two-way sync", "Timestamped call citations"],
        competitors=["Linear", "Notion"],
        ltv_eur=200.0,
        gross_margin_pct=80.0,
        weekly_hours=2.0,
    )


def test_parse_timestamps():
    dt1 = parse_timestamp_utc("Mon, 01 Dec 2026 10:00:00 +0000")
    dt2 = parse_timestamp_utc("2026-12-01T10:00:00Z")
    assert dt1 is not None and dt2 is not None
    assert dt1 == dt2
    assert parse_timestamp_utc("not-a-date") is None


def test_margin_limits_calculation():
    profile = make_profile()
    limits = compute_margin_limits(profile)
    # 200 * 0.80 * 0.35 = 56.0
    assert limits.max_safe_cpa_eur == 56.0
    # min(30.0, 80.0 * 0.40 = 32.0) = 30.0
    assert limits.max_safe_rev_share_pct == 30.0


@respx.mock
def test_deterministic_filters_kill_inactive_and_find_submission_path(tmp_path):
    db = ReachBridgeDB(tmp_path / "test.db")
    profile = make_profile()
    now = datetime(2026, 12, 8, 12, 0, tzinfo=timezone.utc)

    respx.get("https://activepod.example.com").mock(
        return_value=httpx.Response(
            200,
            text='<html><body><a href="/guest">Be a Guest</a></body></html>',
        )
    )
    respx.get("https://activepod.example.com/guest").mock(
        return_value=httpx.Response(200, text="<html>Guest application</html>")
    )

    active_cand = PartnerCandidate(
        id="pod_active",
        name="SaaS Builders Pod",
        channel_type="podcast",
        feed_url="https://activepod.example.com/feed.xml",
        homepage_url="https://activepod.example.com",
        evidence_items=[
            EvidenceItem(
                source_url="https://activepod.example.com/ep12",
                title="How teams scale with Linear workflows",
                published_at=(now - timedelta(days=5)).isoformat(),
                raw_excerpt="We interviewed founders using Linear for product triage.",
                http_status=200,
            ),
            EvidenceItem(
                source_url="https://activepod.example.com/ep11",
                title="Early SaaS growth",
                published_at=(now - timedelta(days=19)).isoformat(),
                raw_excerpt="Customer retention basics.",
                http_status=200,
            ),
        ],
    )

    stale_cand = PartnerCandidate(
        id="pod_stale",
        name="Abandoned Pod",
        channel_type="podcast",
        feed_url="https://stale.example.com/feed.xml",
        homepage_url="https://stale.example.com",
        evidence_items=[
            EvidenceItem(
                source_url="https://stale.example.com/ep1",
                title="Old episode",
                published_at=(now - timedelta(days=90)).isoformat(),
                raw_excerpt="Very old post.",
                http_status=200,
            )
        ],
    )

    already_pitched = PartnerCandidate(
        id="pod_pitched",
        name="Already Pitched Pod",
        channel_type="podcast",
        feed_url="https://pitched.example.com/feed.xml",
        homepage_url="https://pitched.example.com",
        evidence_items=[
            EvidenceItem(
                source_url="https://pitched.example.com/ep1",
                title="Recent episode",
                published_at=(now - timedelta(days=3)).isoformat(),
                raw_excerpt="Recent content.",
                http_status=200,
            )
        ],
    )

    with httpx.Client() as client:
        out = apply_deterministic_filters(
            candidates=[stale_cand, active_cand, already_pitched],
            profile=profile,
            previously_pitched_keys={"https://pitched.example.com/feed.xml"},
            channel_boosts={"podcast": 5.0},
            db=db,
            client=client,
            now_utc=now,
        )

    by_id = {c.id: c for c in out}
    assert by_id["pod_stale"].status == "killed_inactive"
    assert by_id["pod_pitched"].status == "killed_inactive"
    assert by_id["pod_active"].status == "active"
    assert by_id["pod_active"].competitor_overlap == ["Linear"]
    assert by_id["pod_active"].submission_url == "https://activepod.example.com/guest"
    sb = by_id["pod_active"].signal_breakdown
    assert sb.http_reachable is True
    assert sb.verified_competitor_overlap_count == 1
    assert sb.has_public_submission_url is True
    assert sb.reach_status == "unknown"


def test_negotiation_breakeven_sensitivity_and_unknown_reach():
    profile = make_profile()
    # Unknown reach does not invent clicks or max_safe_flat_fee; still reports break-even paid signups required
    unknown = evaluate_partner_quote(
        partner_name="Mystery Podcast",
        asked_flat_fee_eur=400.0,
        asked_rev_share_pct=0.0,
        estimated_reach=None,
        assumed_ctr_pct=2.0,
        assumed_signup_conv_pct=2.5,
        profile=profile,
    )
    assert unknown.reach_known is False
    assert unknown.reach_display == "unknown"
    assert unknown.max_safe_flat_fee_eur is None
    assert unknown.required_break_even_signups == 2.5  # 400 / (200 * 0.8 = 160)
    assert "REACH UNKNOWN" in unknown.recommendation

    # 4000 * 2% CTR * 2.5% conv = 2.0 paid signups; gross profit = 2.0 * (200 * 0.8) = €320;
    # max_safe_flat_fee = 320 * (1 - 0.35) = €208.0; required break-even conv = 2.5 / 80 = 3.125% -> 3.13%
    unprofitable = evaluate_partner_quote(
        partner_name="Big Newsletter",
        asked_flat_fee_eur=400.0,
        asked_rev_share_pct=0.0,
        estimated_reach=4000,
        assumed_ctr_pct=2.0,
        assumed_signup_conv_pct=2.5,
        profile=profile,
    )
    assert unprofitable.reach_known is True
    assert unprofitable.expected_paid_signups == 2.0
    assert unprofitable.max_safe_flat_fee_eur == 208.0
    assert unprofitable.required_break_even_signups == 2.5
    assert unprofitable.required_break_even_conv_pct == 3.12 or unprofitable.required_break_even_conv_pct == 3.13
    assert len(unprofitable.sensitivity_table) == 16
    assert unprofitable.is_profitable_at_ask is False
    assert "COUNTER-OFFER REQUIRED" in unprofitable.recommendation

    profitable = evaluate_partner_quote(
        partner_name="Fair Newsletter",
        asked_flat_fee_eur=150.0,
        asked_rev_share_pct=20.0,
        estimated_reach=4000,
        assumed_ctr_pct=2.0,
        assumed_signup_conv_pct=2.5,
        profile=profile,
    )
    assert profitable.is_profitable_at_ask is True

