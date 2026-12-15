"""Tests for the ReachBridge benchmark evaluator, live URL verification, and CSV/Markdown outputs."""

from __future__ import annotations

from datetime import datetime, timedelta, timezone

import httpx
import respx

from benchmark.evaluator import (
    SinglePromptPartnerItem,
    aggregate_by_mode,
    audit_pipeline_candidates,
    format_markdown_report,
    rows_to_csv,
    summarize_preset_mode,
    verify_single_prompt_item_live,
)
from src.db import ReachBridgeDB
from src.schemas import DealProposal, EvidenceItem, PartnerCandidate, StartupProfile
from src.tools.deterministic import compute_margin_limits


def _profile() -> StartupProfile:
    return StartupProfile(
        name="Cal.com",
        url="https://cal.com",
        one_liner="Open-source scheduling infrastructure.",
        target_icp="Founders and SaaS teams",
        verified_capabilities=["Open-source scheduling", "Team routing"],
        competitors=["Calendly"],
        ltv_eur=240.0,
        gross_margin_pct=82.0,
    )


@respx.mock
def test_single_prompt_verification_catches_404_and_fabricated_quotes(tmp_path):
    db = ReachBridgeDB(tmp_path / "b.db")
    profile = _profile()
    limits = compute_margin_limits(profile)
    now = datetime(2026, 12, 8, 12, 0, tzinfo=timezone.utc)

    respx.get("https://hallucinated-pod.example.com").mock(return_value=httpx.Response(404))
    respx.get("https://realnewsletter.example.com").mock(
        return_value=httpx.Response(200, text="<html><body>Real issue text here without that quote.</body></html>")
    )

    fake_item = SinglePromptPartnerItem(
        channel_name="Nonexistent Pod",
        channel_type="podcast",
        homepage_url="https://hallucinated-pod.example.com",
        recent_episode_or_post_title="Made Up Ep 99",
        verbatim_quote="Invented quote about Calendly workflows.",
        pitch_body="Hope this finds you well! Huge fan of your work.",
    )
    real_site_fake_quote = SinglePromptPartnerItem(
        channel_name="Real Newsletter",
        channel_type="newsletter",
        homepage_url="https://realnewsletter.example.com",
        recent_episode_or_post_title="Completely Imaginary Headline",
        verbatim_quote="Calendly changed our team velocity forever.",
        pitch_body="Short normal pitch.",
    )

    with httpx.Client() as client:
        r1 = verify_single_prompt_item_live(fake_item, profile, limits, db, client, now_utc=now)
        r2 = verify_single_prompt_item_live(real_site_fake_quote, profile, limits, db, client, now_utc=now)

    assert r1.channel_exists is False
    assert r1.active_le_45d is False
    assert r1.fabricated_quotes == 2
    assert r1.verifiable_claims == 0
    assert any("CLICHE_DETECTED" in v for v in r1.firewall_violations)

    assert r2.channel_exists is True
    assert r2.fabricated_quotes == 2
    assert r2.verifiable_claims == 0


def test_ablation_audit_and_csv_markdown_export():
    profile = _profile()
    limits = compute_margin_limits(profile)
    now = datetime.now(timezone.utc)

    cand = PartnerCandidate(
        id="pod_1",
        name="Real SaaS Show",
        channel_type="podcast",
        homepage_url="https://realshow.example.com",
        http_status=200,
        days_inactive=5,
        evidence_items=[
            EvidenceItem(
                source_url="https://realshow.example.com/ep12",
                title="Ep 12: Scheduling Stack Review",
                published_at=(now - timedelta(days=5)).isoformat(),
                raw_excerpt="We tested Calendly routing across 12 sales teams.",
                verified_quote="We tested Calendly routing across 12 sales teams.",
                quote_verified=True,
                http_status=200,
            )
        ],
    )
    good_prop = DealProposal(
        partner_id="pod_1",
        deal_format="Podcast Guest",
        offer_summary="Guest spot (€0)",
        proposed_cpa_eur=0.0,
        proposed_rev_share_pct=0.0,
        cited_episode_title="Ep 12: Scheduling Stack Review",
        pitch_subject="Ep 12 scheduling follow-up",
        pitch_body="Hi team, loved 'Ep 12: Scheduling Stack Review' on Calendly routing. Happy to share Cal.com open-source scheduling data.",
        newsletter_blurb="Cal.com offers open-source team scheduling routing.",
        talking_points=["Open-source scheduling", "Team routing benchmarks"],
        day5_followup="Following up on Ep 12.",
        day12_followup="Final bump on Ep 12.",
    )

    # Full verified audit
    res_full = audit_pipeline_candidates(
        candidates=[cand],
        proposals={"pod_1": good_prop},
        extracted_quotes_by_cid={"pod_1": [("We tested Calendly routing across 12 sales teams.", "https://realshow.example.com/ep12")]},
        profile=profile,
        margin_limits=limits,
    )
    row_full = summarize_preset_mode("Cal.com", "full_pipeline", "groq:llama", res_full, stripped_quotes_by_verifier=1)
    assert row_full.channels_exist == 1
    assert row_full.active_le_45d == 1
    assert row_full.verifiable_claims == 2
    assert row_full.fabricated_quotes == 0
    assert row_full.firewall_violations == 0

    # Verifier off audit with a hallucinated quote
    res_ver_off = audit_pipeline_candidates(
        candidates=[cand],
        proposals={"pod_1": good_prop},
        extracted_quotes_by_cid={"pod_1": [("Invented sentence never in RSS feed.", "https://realshow.example.com/ep12")]},
        profile=profile,
        margin_limits=limits,
    )
    row_ver_off = summarize_preset_mode("Cal.com", "ablation_verifier_off", "groq:llama", res_ver_off)
    assert row_ver_off.fabricated_quotes == 1

    csv_out = rows_to_csv([row_ver_off, row_full])
    md_out = format_markdown_report([row_ver_off, row_full])
    agg = aggregate_by_mode([row_ver_off, row_full])

    assert "ablation_verifier_off" in csv_out
    assert "full_pipeline" in md_out
    assert "Critic Rejected" in md_out
    assert len(agg) == 2


def test_full_pipeline_excludes_critic_rejected_candidates(tmp_path, monkeypatch):
    import benchmark.run_benchmark as rb_bench
    from src.schemas import CritiqueResult, TopicGapAnalysis

    db = ReachBridgeDB(tmp_path / "bench_critic_reject.db")
    profile = _profile()
    limits = compute_margin_limits(profile)
    now = datetime.now(timezone.utc)
    active_cand = PartnerCandidate(
        id="pod_1",
        name="Real SaaS Show",
        channel_type="podcast",
        homepage_url="https://realshow.example.com",
        http_status=200,
        status="active",
        days_inactive=5,
        evidence_items=[
            EvidenceItem(
                source_url="https://realshow.example.com/ep12",
                title="Ep 12: Scheduling Stack Review",
                published_at=(now - timedelta(days=5)).isoformat(),
                raw_excerpt="We tested Calendly routing across 12 sales teams.",
                http_status=200,
            )
        ],
    )
    bad_prop = DealProposal(
        partner_id="pod_1",
        deal_format="Capped Affiliate",
        offer_summary="Unsafe offer",
        proposed_cpa_eur=999.0,
        proposed_rev_share_pct=50.0,
        cited_episode_title="Ep 12: Scheduling Stack Review",
        pitch_subject="Partner idea",
        pitch_body="Hope this finds you well! Loved Ep 12: Scheduling Stack Review and Calendly routing.",
        newsletter_blurb="Cal.com offers open-source scheduling routing.",
        talking_points=["Point 1", "Point 2"],
        day5_followup="Checking back in 5 days.",
        day12_followup="Final note in 12 days.",
    )

    class DummyRouter:
        allow_deterministic_fallback = False

        def available_providers(self):
            return ["groq"]

    monkeypatch.setattr(rb_bench, "run_scout", lambda p, r, d, run_id: [active_cand])
    monkeypatch.setattr(rb_bench, "apply_deterministic_filters", lambda raw, p, k, b, d, c: [active_cand])
    monkeypatch.setattr(
        rb_bench,
        "_run_analyst_raw",
        lambda cand, p, r, run_id: (
            TopicGapAnalysis(
                audience_summary="SaaS teams and founders",
                topic_gaps=["Scheduling workflow automation"],
                extracted_quotes=[],
            ),
            "groq",
            "llama",
        ),
    )
    monkeypatch.setattr(rb_bench, "run_strategist_for_candidate", lambda **kwargs: (bad_prop, "groq", "groq:llama"))
    monkeypatch.setattr(
        rb_bench,
        "run_critic_for_proposal",
        lambda **kwargs: CritiqueResult(
            partner_id="pod_1",
            iteration=kwargs["iteration"],
            passed=False,
            deterministic_violations=["MARGIN_CPA_EXCEEDED"],
            critic_issues=["Margin violation"],
            revision_instructions="Lower CPA",
        ),
    )

    with httpx.Client() as client:
        rows = rb_bench.run_pipeline_modes_for_preset(
            "Cal.com", profile, limits, DummyRouter(), db, client, top_k=1
        )
    full_row = next(r for r in rows if r.mode == "full_pipeline")
    assert full_row.channels_evaluated == 0
    assert full_row.critic_rejected == 1
    assert full_row.critic_revisions_triggered == 1
    assert full_row.firewall_violations == 0

