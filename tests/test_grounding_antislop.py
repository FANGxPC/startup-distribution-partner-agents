"""Tests for quote grounding verification and anti-slop pitch firewall."""

from __future__ import annotations

from src.schemas import (
    DealProposal,
    EvidenceItem,
    ExtractedQuote,
    PartnerCandidate,
    StartupProfile,
    TopicGapAnalysis,
)
from src.tools.deterministic import compute_margin_limits
from src.tools.grounding import build_verified_claims, enforce_grounded_analysis, validate_pitch_antislop


def _sample_candidate() -> PartnerCandidate:
    return PartnerCandidate(
        id="nl_1",
        name="Founder Ops Weekly",
        channel_type="newsletter",
        homepage_url="https://founderops.example.com",
        evidence_items=[
            EvidenceItem(
                source_url="https://founderops.example.com/issue-14",
                title="Issue 14: Why Linear triage breaks after 20 engineers",
                published_at="2026-12-03T09:00:00Z",
                fetched_at="2026-12-08T12:00:00Z",
                fetch_source="live_ok",
                raw_excerpt="Most product teams copy meeting notes manually into Linear every Monday morning.",
                http_status=200,
            )
        ],
    )


def _sample_profile() -> StartupProfile:
    return StartupProfile(
        name="SyncPulse",
        url="https://syncpulse.dev",
        one_liner="Converts customer engineering calls into Linear issues.",
        target_icp="Seed B2B SaaS product teams",
        verified_capabilities=["Two-way Linear sync", "Timestamped call evidence"],
        competitors=["Linear"],
        ltv_eur=200.0,
        gross_margin_pct=80.0,
    )


def test_strip_hallucinated_quotes():
    cand = _sample_candidate()
    analysis = TopicGapAnalysis(
        audience_summary="B2B SaaS engineering and product leads",
        topic_gaps=["Automating meeting-to-Linear handoff"],
        extracted_quotes=[
            ExtractedQuote(
                episode_or_post_title="Issue 14: Why Linear triage breaks after 20 engineers",
                source_url="https://fake-url-ignored.example.com",
                verbatim_quote="Most product teams copy meeting notes manually into Linear every Monday morning.",
                competitor_mentioned="Linear",
            ),
            ExtractedQuote(
                episode_or_post_title="Issue 14",
                source_url="https://founderops.example.com/issue-14",
                verbatim_quote="Completely fabricated quote that never appeared in the fetched feed.",
            ),
        ],
    )

    cleaned, stripped, claims = build_verified_claims(analysis, cand.evidence_items)
    assert stripped == 1
    assert len(cleaned.extracted_quotes) == 1
    assert cleaned.extracted_quotes[0].source_url == "https://founderops.example.com/issue-14"
    verified_claims = [c for c in claims if c.verified]
    unverified_claims = [c for c in claims if not c.verified]
    assert len(verified_claims) == 1
    assert len(unverified_claims) == 1
    assert verified_claims[0].published_at == "2026-12-03T09:00:00Z"
    assert verified_claims[0].fetched_at == "2026-12-08T12:00:00Z"
    assert "Stripped ungrounded claim" in unverified_claims[0].verification_note


def test_antislop_blocks_cliches_overclaims_margin_and_missing_citation():
    cand = _sample_candidate()
    profile = _sample_profile()
    limits = compute_margin_limits(profile)

    bad_proposal = DealProposal(
        partner_id="nl_1",
        deal_format="Capped Affiliate",
        offer_summary="45% rev-share",
        proposed_cpa_eur=95.0,
        proposed_rev_share_pct=45.0,
        cited_episode_title="Wrong Episode Name",
        pitch_subject="Quick partnership idea",
        pitch_body=(
            "Hope this finds you well! Huge fan of your work and your game-changer newsletter. "
            "SyncPulse is SOC2 certified and helps teams scale effortlessly. "
            + " ".join(["extra"] * 135)
        ),
        newsletter_blurb="SyncPulse automates engineering triage cleanly.",
        talking_points=["Point 1", "Point 2"],
        day5_followup="Following up on our previous note.",
        day12_followup="Final bump in case this got buried.",
    )

    violations = validate_pitch_antislop(bad_proposal, cand, profile, limits)
    joined = " ".join(violations)
    assert "OVER_WORD_LIMIT" in joined
    assert "CLICHE_DETECTED" in joined
    assert "MISSING_REAL_CITATION" in joined
    assert "MARGIN_CPA_EXCEEDED" in joined
    assert "MARGIN_REVSHARE_EXCEEDED" in joined
    assert "UNVERIFIED_CLAIM" in joined


def test_antislop_passes_clean_grounded_pitch():
    cand = _sample_candidate()
    profile = _sample_profile()
    limits = compute_margin_limits(profile)

    good_proposal = DealProposal(
        partner_id="nl_1",
        deal_format="Audience Swap",
        offer_summary="Cross-promo newsletter swap (€0 cash)",
        proposed_cpa_eur=0.0,
        proposed_rev_share_pct=0.0,
        cited_episode_title="Issue 14: Why Linear triage breaks after 20 engineers",
        pitch_subject="Follow-up to Issue 14 on Linear triage",
        pitch_body=(
            "Hi Alex, your breakdown in 'Issue 14: Why Linear triage breaks after 20 engineers' on teams "
            "copying meeting notes into Linear every Monday hit home. At SyncPulse, we automate that handoff "
            "with timestamped call evidence and two-way Linear sync. Happy to contribute a concise 150-word "
            "triage breakdown for your readers or do a mutual audience swap next issue."
        ),
        newsletter_blurb="SyncPulse turns engineering calls into timestamped Linear tickets automatically.",
        talking_points=["Monday triage bottlenecks", "Preventing unverified ticket drift"],
        day5_followup="Hi Alex — sharing a quick 3-bullet outline on Linear triage if helpful for Issue 15.",
        day12_followup="Final note on the audience swap idea — happy to send the blurb anytime.",
    )

    violations = validate_pitch_antislop(good_proposal, cand, profile, limits)
    assert violations == []


def test_antislop_blocks_empty_or_short_citation_bypass():
    cand = _sample_candidate()
    profile = _sample_profile()
    limits = compute_margin_limits(profile)

    empty_citation = DealProposal(
        partner_id="nl_1",
        deal_format="Audience Swap",
        offer_summary="Cross-promo newsletter swap (€0 cash)",
        proposed_cpa_eur=0.0,
        proposed_rev_share_pct=0.0,
        cited_episode_title="",
        pitch_subject="Newsletter collaboration idea",
        pitch_body=(
            "Hi Alex, at SyncPulse we automate engineering meeting follow-ups with two-way Linear sync "
            "and timestamped call evidence. Happy to share a short workflow breakdown with your readers."
        ),
        newsletter_blurb="SyncPulse turns engineering calls into timestamped Linear tickets automatically.",
        talking_points=["Monday triage bottlenecks", "Preventing unverified ticket drift"],
        day5_followup="Hi Alex — following up on a short audience swap note for your readers.",
        day12_followup="Final note on the audience swap idea — happy to send the blurb anytime.",
    )
    assert any("MISSING_REAL_CITATION" in v for v in validate_pitch_antislop(empty_citation, cand, profile, limits))

    tiny_fragment = empty_citation.model_copy(update={"cited_episode_title": "is"})
    assert any("MISSING_REAL_CITATION" in v for v in validate_pitch_antislop(tiny_fragment, cand, profile, limits))

