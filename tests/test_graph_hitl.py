"""End-to-end LangGraph cyclic Critic loop + durable SqliteSaver interrupt/resume test."""

from __future__ import annotations

from datetime import datetime, timedelta, timezone

from langgraph.types import Command

from src.db import ReachBridgeDB
from src.graph import build_reachbridge_graph, initial_graph_state
from src.llm_router import FreeLLMRouter
from src.schemas import (
    DealProposal,
    EvidenceItem,
    ExtractedQuote,
    HumanDecision,
    LLMCritiqueOutput,
    PartnerCandidate,
    StartupProfile,
    TopicGapAnalysis,
)


def test_full_langgraph_cyclic_critic_and_hitl_resume(tmp_path, monkeypatch):
    db = ReachBridgeDB(tmp_path / "graph_e2e.db")
    router = FreeLLMRouter(
        db=db,
        api_keys={"groq": "k1", "gemini": "k2"},
        check_local_ollama=False,
    )

    profile = StartupProfile(
        name="SyncPulse",
        url="https://syncpulse.dev",
        one_liner="Turns engineering calls into Linear tickets.",
        target_icp="Seed B2B SaaS teams",
        verified_capabilities=["Two-way Linear sync", "Timestamped citations"],
        competitors=["Linear"],
        ltv_eur=200.0,
        gross_margin_pct=80.0,
        weekly_hours=2.0,
    )

    now = datetime.now(timezone.utc)
    live_cand = PartnerCandidate(
        id="pod_live_1",
        name="Product Ops Podcast",
        channel_type="podcast",
        feed_url="https://productops.example.com/rss",
        homepage_url="https://productops.example.com",
        submission_url="https://productops.example.com/guest",
        evidence_items=[
            EvidenceItem(
                source_url="https://productops.example.com/ep9",
                title="Ep 9: Scaling Linear triage in seed startups",
                published_at=(now - timedelta(days=4)).isoformat(),
                raw_excerpt="Founders lose hours copying Zoom notes into Linear every week.",
                http_status=200,
            )
        ],
    )
    stale_cand = PartnerCandidate(
        id="pod_old_1",
        name="Dead Podcast",
        channel_type="podcast",
        feed_url="https://dead.example.com/rss",
        homepage_url="https://dead.example.com",
        evidence_items=[
            EvidenceItem(
                source_url="https://dead.example.com/ep1",
                title="Ep 1",
                published_at=(now - timedelta(days=120)).isoformat(),
                raw_excerpt="Old episode.",
                http_status=200,
            )
        ],
    )

    monkeypatch.setattr("src.graph.run_scout", lambda *args, **kwargs: [live_cand, stale_cand])

    strategist_calls = {"n": 0}

    def fake_call_structured(role, system_prompt, user_prompt, schema_cls, run_id, node_name, **kwargs):
        if role == "analyst":
            return (
                TopicGapAnalysis(
                    audience_summary="Seed B2B SaaS founders and product leads",
                    topic_gaps=["Automating call-to-Linear handoff"],
                    extracted_quotes=[
                        ExtractedQuote(
                            episode_or_post_title="Ep 9: Scaling Linear triage in seed startups",
                            source_url="https://productops.example.com/ep9",
                            verbatim_quote="Founders lose hours copying Zoom notes into Linear every week.",
                            competitor_mentioned="Linear",
                        )
                    ],
                ),
                "gemini",
                "gemini-flash",
            )
        if role == "strategist":
            strategist_calls["n"] += 1
            if strategist_calls["n"] == 1:
                # Iteration 1 intentionally triggers anti-slop cliché so cyclic rewrite is tested
                return (
                    DealProposal(
                        partner_id="pod_live_1",
                        deal_format="Podcast Guest",
                        offer_summary="Guest interview + community blurb (€0 cash)",
                        proposed_cpa_eur=0.0,
                        proposed_rev_share_pct=0.0,
                        cited_episode_title="Ep 9: Scaling Linear triage in seed startups",
                        pitch_subject="Guest pitch",
                        pitch_body="Hope this finds you well! Loved Ep 9: Scaling Linear triage in seed startups.",
                        newsletter_blurb="SyncPulse automates Linear triage.",
                        talking_points=["Point A", "Point B"],
                        day5_followup="Quick Day 5 follow-up on Ep 9.",
                        day12_followup="Final Day 12 follow-up.",
                    ),
                    "groq",
                    "llama-3.3-70b-versatile",
                )
            return (
                DealProposal(
                    partner_id="pod_live_1",
                    deal_format="Podcast Guest",
                    offer_summary="Guest interview + community blurb (€0 cash)",
                    proposed_cpa_eur=0.0,
                    proposed_rev_share_pct=0.0,
                    cited_episode_title="Ep 9: Scaling Linear triage in seed startups",
                    pitch_subject="Ep 9 follow-up: automating call-to-Linear triage",
                    pitch_body=(
                        "Hi Sam, in 'Ep 9: Scaling Linear triage in seed startups' you noted founders lose hours "
                        "copying Zoom notes into Linear. At SyncPulse we built two-way Linear sync with timestamped "
                        "citations—happy to share concrete benchmarks on your show."
                    ),
                    newsletter_blurb="SyncPulse converts engineering calls into Linear tickets with citations.",
                    talking_points=["Call-to-ticket workflows", "Avoiding ticket drift"],
                    day5_followup="Hi Sam — sharing 3 bullet points building on Ep 9.",
                    day12_followup="Final bump on the Ep 9 guest topic.",
                ),
                "groq",
                "llama-3.3-70b-versatile",
            )
        if role == "critic":
            passed = strategist_calls["n"] >= 2
            return (
                LLMCritiqueOutput(
                    passed=passed,
                    audience_fit_ok=True,
                    slop_free=passed,
                    issues=[] if passed else ["Remove generic opening cliché"],
                    revision_instructions="" if passed else "Cite exact Linear triage pain without fluff.",
                ),
                "gemini",
                "gemini-2.5-flash",
            )
        raise AssertionError(f"Unexpected role {role}")

    monkeypatch.setattr(router, "call_structured", fake_call_structured)

    graph = build_reachbridge_graph(db, router)
    run_id = "run_e2e_1"
    thread_id = "thread_e2e_1"
    cfg = {"configurable": {"thread_id": thread_id}}
    db.save_run_start(run_id, thread_id, profile)

    paused = graph.invoke(initial_graph_state(run_id, profile), cfg)
    assert "__interrupt__" in paused
    assert paused["revision_count"] == 2
    assert strategist_calls["n"] == 2  # Cyclic critic loop triggered 1 rewrite
    assert "pod_live_1" in paused.get("decision_briefs", {})
    brief = paused["decision_briefs"]["pod_live_1"]
    assert any("Linear" in s for s in brief["case_for"])
    assert any("reach is unknown" in s.lower() for s in brief["unverified_claims"])

    cands_paused = {c["id"]: c for c in paused["candidates"]}
    assert cands_paused["pod_old_1"]["status"] == "killed_inactive"
    assert cands_paused["pod_live_1"]["status"] == "needs_review"

    # Simulate app reload by rebuilding graph over the same SQLite DB & thread_id
    graph_reloaded = build_reachbridge_graph(db, router)
    decision = HumanDecision(
        partner_id="pod_live_1",
        decision="approve",
        deal_format="Podcast Guest",
        offer_type="Zero-Cash Swap",
        offer_value="Guest spot + 50-word swap",
        edited_pitch=paused["proposals"]["pod_live_1"]["pitch_body"],
        evidence_reviewed=True,
        offer_reviewed=True,
        pitch_reviewed=True,
        rationale="Direct Linear triage audience overlap and zero cash risk.",
        allocated_minutes=25,
        predicted_outcome="published",
        predicted_signups=4,
    )
    resumed = graph_reloaded.invoke(Command(resume=[decision.model_dump()]), cfg)
    assert resumed["status"] == "completed"
    outcomes = db.list_outcomes()
    assert len(outcomes) == 1
    assert outcomes[0]["partner_name"] == "Product Ops Podcast"
    assert outcomes[0]["status"] == "approved"
    assert outcomes[0]["predicted_outcome"] == "published"
    assert outcomes[0]["predicted_signups"] == 4
    assert outcomes[0]["actual_signups"] is None
    assert outcomes[0]["actuals_recorded"] is False
    snapshot = outcomes[0]["experiment_snapshot"]
    assert snapshot["human_decision"]["rationale"] == decision.rationale
    assert snapshot["margin_limits"]["max_safe_cpa_eur"] == 56.0
    assert snapshot["evidence"][0]["source_url"] == "https://productops.example.com/ep9"
    assert snapshot["evidence"][0]["quote_verified"] is True
    assert "https://productops.example.com/rss" not in db.get_previously_pitched_keys()


def test_override_log_and_outcome_update(tmp_path):
    db = ReachBridgeDB(tmp_path / "override.db")
    profile = StartupProfile(
        name="Cal.com",
        url="https://cal.com",
        one_liner="Open-source scheduling.",
        target_icp="SaaS founders",
        competitors=["Calendly"],
    )
    db.save_run_start("r_ov", "t_ov", profile)
    db.save_override_log(
        run_id="r_ov",
        partner_id="pod_1",
        partner_name="Founder Show",
        ai_verdict="FLAGGED",
        flagged_issues=["OVER_WORD_LIMIT"],
        founder_action="override_approve",
        rationale="Strategic relationship outweighs strict length rule.",
    )
    logs = db.list_override_logs()
    assert len(logs) == 1
    assert logs[0]["founder_action"] == "override_approve"
    assert logs[0]["flagged_issues"] == ["OVER_WORD_LIMIT"]

    db.upsert_outcome(
        run_id="r_ov",
        partner_id="pod_1",
        partner_name="Founder Show",
        partner_key="https://foundershow.example.com/rss",
        channel_type="podcast",
        utm_campaign="cal_founder_show",
        status="pitched",
        predicted_outcome="published",
        predicted_signups=5,
    )
    db.upsert_outcome(
        run_id="r_ov",
        partner_id="pod_1",
        partner_name="Founder Show",
        partner_key="https://foundershow.example.com/rss",
        channel_type="podcast",
        utm_campaign="cal_founder_show",
        status="published",
        signups_driven=7,
        notes="Episode went live Dec 12",
    )
    outcomes = db.list_outcomes()
    assert outcomes[0]["status"] == "published"
    assert outcomes[0]["signups_driven"] == 7
    assert outcomes[0]["predicted_outcome"] == "published"
    assert outcomes[0]["predicted_signups"] == 5


def test_single_provider_compact_quota_budget_and_graceful_degradation(tmp_path, monkeypatch):
    from src.llm_router import NoLLMProviderError

    db = ReachBridgeDB(tmp_path / "compact_budget.db")
    router = FreeLLMRouter(
        db=db,
        api_keys={"groq": "only_groq"},
        ollama_url="",
        check_local_ollama=False,
    )
    profile = StartupProfile(
        name="SyncPulse",
        url="https://syncpulse.dev",
        one_liner="Turns engineering calls into Linear tickets.",
        target_icp="Seed B2B SaaS teams",
        verified_capabilities=["Two-way Linear sync", "Timestamped citations"],
        competitors=["Linear"],
        niche_keywords=["developer tools"],
        ltv_eur=200.0,
        gross_margin_pct=80.0,
        weekly_hours=2.0,
    )

    now = datetime.now(timezone.utc)
    active_cands = [
        PartnerCandidate(
            id=f"pod_{idx}",
            name=f"Ops Show {idx}",
            channel_type="podcast",
            feed_url=f"https://opsshow{idx}.example.com/rss",
            homepage_url=f"https://opsshow{idx}.example.com",
            submission_url=f"https://opsshow{idx}.example.com/guest",
            evidence_items=[
                EvidenceItem(
                    source_url=f"https://opsshow{idx}.example.com/ep{idx}",
                    title=f"Ep {idx}: Linear triage automation",
                    published_at=(now - timedelta(days=idx)).isoformat(),
                    raw_excerpt="Founders lose hours copying Zoom notes into Linear every week.",
                    http_status=200,
                )
            ],
        )
        for idx in (1, 2, 3)
    ]

    monkeypatch.setattr("src.agents.scout.discover_podcasts_itunes", lambda *args, **kwargs: active_cands)
    monkeypatch.setattr("src.agents.scout.discover_newsletters_and_blogs", lambda *args, **kwargs: [])
    monkeypatch.setattr("src.agents.scout.discover_hn_newsletter_blogs", lambda *args, **kwargs: [])

    recorded_roles = []

    def fake_compact_calls(role, system_prompt, user_prompt, schema_cls, run_id, node_name, **kwargs):
        recorded_roles.append((role, kwargs.get("max_tokens")))
        if role == "scout":
            raise AssertionError("Compact single-provider mode should skip Scout LLM when competitors/keywords exist")
        if role == "analyst":
            pid = node_name.split(":")[1]
            idx = pid.split("_")[1]
            return (
                TopicGapAnalysis(
                    audience_summary="Seed B2B SaaS teams",
                    topic_gaps=["Call-to-Linear automation"],
                    extracted_quotes=[
                        ExtractedQuote(
                            episode_or_post_title=f"Ep {idx}: Linear triage automation",
                            source_url=f"https://opsshow{idx}.example.com/ep{idx}",
                            verbatim_quote="Founders lose hours copying Zoom notes into Linear every week.",
                            competitor_mentioned="Linear",
                        )
                    ],
                ),
                "groq",
                "llama-3.3-70b-versatile",
            )
        if role == "strategist":
            pid = node_name.split(":")[1]
            idx = pid.split("_")[1]
            return (
                DealProposal(
                    partner_id=pid,
                    deal_format="Podcast Guest",
                    offer_summary="Zero-cash guest workflow walkthrough (€0 cash)",
                    proposed_cpa_eur=0.0,
                    proposed_rev_share_pct=0.0,
                    cited_episode_title=f"Ep {idx}: Linear triage automation",
                    pitch_subject=f"Ep {idx} follow-up: Linear call handoff",
                    pitch_body=(
                        f"Hi team, in 'Ep {idx}: Linear triage automation' you covered manual Zoom-to-Linear triage. "
                        "We built two-way Linear sync with timestamped citations at SyncPulse and can share concrete benchmarks."
                    ),
                    newsletter_blurb="SyncPulse converts engineering calls into Linear tickets with timestamped citations.",
                    talking_points=["Automated triage", "Timestamped audit trails"],
                    day5_followup=f"Following up on Ep {idx}: Linear triage automation.",
                    day12_followup=f"Final follow-up on Ep {idx}: Linear triage automation.",
                ),
                "groq",
                "llama-3.3-70b-versatile",
            )
        if role == "critic":
            raise NoLLMProviderError("429 quota exceeded during critic")
        raise AssertionError(f"Unexpected role {role}")

    monkeypatch.setattr(router, "call_structured", fake_compact_calls)

    graph = build_reachbridge_graph(db, router)
    thread_cfg = {"configurable": {"thread_id": "thread_compact_1"}}
    state = graph.invoke(initial_graph_state("run_compact_1", profile), thread_cfg)

    assert len(state["analyzed_ids"]) == 1
    assert len(state["proposals"]) == 1
    assert all(crit["critic_model"] == "deterministic_firewall" for crit in state["critiques"].values())
    assert [r[0] for r in recorded_roles] == ["analyst", "strategist", "critic"]
    assert all(tok is not None and tok <= 480 for _, tok in recorded_roles)
    snap = graph.get_state(thread_cfg)
    assert "human_checkpoint" in snap.next


def test_zero_provider_runs_discovery_without_ai_offers_or_crash(tmp_path, monkeypatch):
    db = ReachBridgeDB(tmp_path / "zero_api_discovery.db")
    router = FreeLLMRouter(
        db=db,
        api_keys={},
        ollama_url="",
        check_local_ollama=False,
    )
    assert router.available_providers() == []

    profile = StartupProfile(
        name="SyncPulse",
        url="https://syncpulse.dev",
        one_liner="Turns engineering calls into Linear tickets.",
        target_icp="Seed B2B SaaS teams",
        verified_capabilities=["Two-way Linear sync"],
        competitors=["Linear"],
        niche_keywords=["developer tools"],
        ltv_eur=200.0,
        gross_margin_pct=80.0,
        weekly_hours=2.0,
    )
    now = datetime.now(timezone.utc)
    cand = PartnerCandidate(
        id="pod_disc_1",
        name="Ops Pod",
        channel_type="podcast",
        feed_url="https://opspod.example.com/rss",
        homepage_url="https://opspod.example.com",
        submission_url="https://opspod.example.com/guest",
        evidence_items=[
            EvidenceItem(
                source_url="https://opspod.example.com/ep1",
                title="Ep 1: Linear triage",
                published_at=(now - timedelta(days=2)).isoformat(),
                raw_excerpt="Founders triage Linear issues manually.",
                http_status=200,
            )
        ],
    )
    monkeypatch.setattr("src.agents.scout.discover_podcasts_itunes", lambda *args, **kwargs: [cand])
    monkeypatch.setattr("src.agents.scout.discover_newsletters_and_blogs", lambda *args, **kwargs: [])
    monkeypatch.setattr("src.agents.scout.discover_hn_newsletter_blogs", lambda *args, **kwargs: [])
    monkeypatch.setattr(
        router,
        "call_structured",
        lambda *args, **kwargs: (_ for _ in ()).throw(AssertionError("0-API mode must not call any LLM")),
    )

    graph = build_reachbridge_graph(db, router)
    thread_cfg = {"configurable": {"thread_id": "thread_zero_api"}}
    state = graph.invoke(initial_graph_state("run_zero_api", profile), thread_cfg)

    assert state["status"] == "completed"
    assert state["proposals"] == {}
    assert state["analyzed_ids"] == []
    assert len(state["candidates"]) == 1
    assert state["candidates"][0]["competitor_overlap"] == ["Linear"]
    assert graph.get_state(thread_cfg).next == ()

