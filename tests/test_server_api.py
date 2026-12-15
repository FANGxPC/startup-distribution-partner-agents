"""Tests for FastAPI endpoints, static UI serving, negotiation API, and export endpoints."""

from __future__ import annotations

from fastapi.testclient import TestClient
import httpx
import respx

import server


def test_index_and_bootstrap():
    client = TestClient(server.app)
    health = client.get("/api/health")
    assert health.status_code == 200
    assert health.json()["status"] == "ok"

    idx = client.get("/")
    assert idx.status_code == 200
    assert "ReachBridge" in idx.text

    boot = client.get("/api/bootstrap")
    assert boot.status_code == 200
    data = boot.json()
    assert isinstance(data["available_providers"], list)
    assert "presets" not in data
    assert "resume_thread_id" in data
    assert all(not str(run.get("run_id", "")).startswith("run_calcom_demo") for run in data["past_runs"])
    assert not hasattr(server.ProviderCredentials(), "allow_zero_key_fallback")


def test_tester_log_migration_keeps_legacy_completion_unknown(tmp_path):
    import sqlite3
    from src.db import ReachBridgeDB

    db_path = tmp_path / "legacy_testers.db"
    with sqlite3.connect(db_path) as conn:
        conn.execute(
            """
            CREATE TABLE tester_logs (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                tester_label TEXT NOT NULL,
                startup_tested TEXT NOT NULL,
                manual_mins REAL NOT NULL,
                agent_mins REAL NOT NULL,
                completed_unassisted INTEGER NOT NULL,
                feedback TEXT DEFAULT '',
                created_at TEXT NOT NULL
            )
            """
        )
        conn.execute(
            "INSERT INTO tester_logs "
            "(tester_label, startup_tested, manual_mins, agent_mins, completed_unassisted, feedback, created_at) "
            "VALUES ('Tester A', 'Startup task v1', 20, 12, 1, '', '2026-12-10T00:00:00+00:00')"
        )

    db = ReachBridgeDB(db_path)
    row = db.list_tester_logs()[0]
    assert row["completed_unassisted"] == 1  # Original value is preserved.
    assert row["manual_completed"] is None
    assert row["reachbridge_completed"] is None
    assert row["help_received"] is None
    assert row["confidence_score"] is None
    assert row["unsupported_claim_found"] is None


def test_tester_endpoint_only_counts_complete_unassisted_pairs(tmp_path, monkeypatch):
    from src.db import ReachBridgeDB

    monkeypatch.setattr(server, "db", ReachBridgeDB(tmp_path / "tester_pairs.db"))
    client = TestClient(server.app)
    complete = client.post(
        "/api/testers",
        json={
            "tester_label": "Tester A",
            "startup_tested": "Startup task v1",
            "manual_mins": 24,
            "agent_mins": 11.5,
            "manual_completed": True,
            "reachbridge_completed": True,
            "help_received": False,
            "confidence_score": 4,
            "unsupported_claim_found": False,
            "feedback": "Checked the source and kept reach unknown.",
        },
    )
    assert complete.status_code == 200
    row = complete.json()["tester_logs"][0]
    assert row["completed_unassisted"] == 1
    assert row["manual_completed"] == 1
    assert row["reachbridge_completed"] == 1
    assert row["help_received"] == 0
    assert row["confidence_score"] == 4
    assert row["unsupported_claim_found"] == 0

    incomplete = client.post(
        "/api/testers",
        json={
            "tester_label": "Tester B",
            "startup_tested": "Startup task v1",
            "manual_mins": 8,
            "agent_mins": 15,
            "manual_completed": True,
            "reachbridge_completed": False,
            "help_received": False,
        },
    )
    assert incomplete.status_code == 200
    assert incomplete.json()["tester_logs"][0]["completed_unassisted"] == 0

    partial_protocol = client.post(
        "/api/testers",
        json={
            "tester_label": "Tester C",
            "startup_tested": "Startup task v1",
            "manual_mins": 8,
            "agent_mins": 15,
            "manual_completed": True,
        },
    )
    assert partial_protocol.status_code == 422


@respx.mock
def test_extract_profile_endpoint():
    respx.get("https://demo-startup.example.com").mock(
        return_value=httpx.Response(
            200,
            text=(
                "<html><head><title>FlowSync | Automated Ops</title>"
                '<meta name="description" content="Automates weekly startup partner outreach.">'
                "</head><body><h1>Ship faster with FlowSync</h1></body></html>"
            ),
        )
    )
    client = TestClient(server.app)
    resp = client.post(
        "/api/extract-profile",
        json={"url": "https://demo-startup.example.com", "providers": {"ollama_url": ""}},
    )
    assert resp.status_code == 200
    body = resp.json()
    assert body["profile"]["name"] == "FlowSync"
    assert "Automates weekly startup partner outreach" in body["profile"]["one_liner"]


def test_negotiate_endpoint():
    client = TestClient(server.app)
    resp = client.post(
        "/api/negotiate",
        json={
            "profile": {
                "name": "SyncPulse",
                "url": "https://syncpulse.dev",
                "one_liner": "Turns calls into Linear issues.",
                "target_icp": "Seed SaaS teams",
                "verified_capabilities": ["Linear sync"],
                "competitors": ["Linear"],
                "ltv_eur": 200.0,
                "gross_margin_pct": 80.0,
                "weekly_hours": 2.0,
            },
            "partner_name": "Tech Weekly",
            "asked_flat_fee_eur": 450.0,
            "asked_rev_share_pct": 0.0,
            "estimated_reach": 4000,
            "assumed_ctr_pct": 2.0,
            "assumed_signup_conv_pct": 2.5,
            "providers": {"ollama_url": ""},
        },
    )
    assert resp.status_code == 200
    body = resp.json()
    assert body["is_profitable_at_ask"] is False
    assert body["max_safe_flat_fee_eur"] == 208.0
    assert body["required_break_even_signups"] == 2.81
    assert body["required_break_even_conv_pct"] == 3.51
    assert len(body["sensitivity_table"]) == 16

    # Verify unknown reach behavior via API
    resp_unk = client.post(
        "/api/negotiate",
        json={
            "profile": {
                "name": "SyncPulse",
                "url": "https://syncpulse.dev",
                "one_liner": "Turns calls into Linear issues.",
                "target_icp": "Seed SaaS teams",
                "verified_capabilities": ["Linear sync"],
                "competitors": ["Linear"],
                "ltv_eur": 200.0,
                "gross_margin_pct": 80.0,
                "weekly_hours": 2.0,
            },
            "partner_name": "Unknown Pod",
            "asked_flat_fee_eur": 400.0,
            "asked_rev_share_pct": 0.0,
            "providers": {"ollama_url": ""},
        },
    )
    assert resp_unk.status_code == 200
    b_unk = resp_unk.json()
    assert b_unk["reach_known"] is False
    assert b_unk["reach_display"] == "unknown"
    assert b_unk["max_safe_flat_fee_eur"] is None


def test_outcomes_api_endpoint(tmp_path, monkeypatch):
    from src.db import ReachBridgeDB

    monkeypatch.setattr(server, "db", ReachBridgeDB(tmp_path / "api_outcomes.db"))
    client = TestClient(server.app)
    resp = client.post(
        "/api/outcomes",
        json={
            "run_id": "run_test_1",
            "partner_id": "pod_abc",
            "partner_name": "SaaS Talks",
            "partner_key": "https://saastalks.example.com/rss",
            "channel_type": "podcast",
            "utm_campaign": "syncpulse_saas_talks",
            "status": "published",
            "signups_driven": 6,
            "notes": "Confirmed 6 paid conversions via UTM",
        },
    )
    assert resp.status_code == 200
    rows = resp.json()["outcomes"]
    assert len(rows) == 1
    assert rows[0]["status"] == "published"
    assert rows[0]["signups_driven"] == 6
    assert rows[0]["actual_signups"] == 6
    assert rows[0]["actuals_recorded"] is True

    updated = client.post(
        "/api/outcomes",
        json={
            "run_id": "run_test_1",
            "partner_id": "pod_abc",
            "partner_name": "SaaS Talks",
            "partner_key": "https://saastalks.example.com/rss",
            "channel_type": "podcast",
            "utm_campaign": "syncpulse_saas_talks",
            "status": "published",
            "actuals": {
                "actual_outreach_minutes": 35,
                "actual_spend_eur": 120,
                "actual_signups": 6,
                "actual_clicks": 150,
                "actual_impressions": 5000,
            },
        },
    )
    assert updated.status_code == 200
    saved = updated.json()["outcomes"][0]
    assert saved["outcome_metrics"]["actual_cpa_eur"] == 20
    assert saved["outcome_metrics"]["click_to_signup_pct"] == 4
    assert saved["outcome_metrics"]["click_through_pct"] == 3
    channel = updated.json()["channel_learning"][0]
    assert channel["resolved_outcome_count"] == 1
    assert channel["recorded_signups"] == 6
    assert channel["click_to_signup_pct"] == 4
    assert channel["click_through_pct"] == 3
    assert channel["measured_cpa_eur"] == 20
    assert channel["recorded_spend_eur"] == 120


def test_outcomes_api_rejects_negative_actual_values(tmp_path, monkeypatch):
    from src.db import ReachBridgeDB

    monkeypatch.setattr(server, "db", ReachBridgeDB(tmp_path / "api_outcomes_invalid.db"))
    client = TestClient(server.app)
    resp = client.post(
        "/api/outcomes",
        json={
            "run_id": "run_test_1",
            "partner_id": "pod_abc",
            "partner_name": "SaaS Talks",
            "partner_key": "https://saastalks.example.com/rss",
            "channel_type": "podcast",
            "utm_campaign": "syncpulse_saas_talks",
            "status": "pitched",
            "actuals": {"actual_spend_eur": -1},
        },
    )
    assert resp.status_code == 422


def test_founder_draft_persists_and_resume_is_single_commit(tmp_path, monkeypatch):
    from src.db import ReachBridgeDB

    db_path = tmp_path / "human_decision_api.db"
    db = ReachBridgeDB(db_path)
    monkeypatch.setattr(server, "db", db)
    gate = {"pending": True, "invocations": 0}
    state = {
        "proposals": {"partner-1": {"partner_id": "partner-1"}},
        "candidates": [
            {
                "id": "partner-1",
                "name": "Founder Channel",
                "status": "needs_review",
                "evidence_items": [{"source_url": "https://example.com/source"}],
            }
        ],
        "critiques": {},
        "startup_profile": {"weekly_hours": 2},
        "parameters": {"max_pitch_words": 145},
        "human_decisions": [],
    }

    def load_payload(thread_id, run_id, router):
        return {
            "thread_id": thread_id,
            "run_id": "run-1",
            "state": state,
            "human_gate_pending": gate["pending"],
            "decision_drafts": db.get_human_decision_drafts(thread_id),
        }

    class FakeGraph:
        def invoke(self, command, config):
            gate["invocations"] += 1
            gate["decision"] = command.resume[0]
            gate["pending"] = False

    fake_graph = FakeGraph()
    monkeypatch.setattr(server, "_load_thread_payload", load_payload)
    monkeypatch.setattr(server, "_make_router", lambda credentials: object())
    monkeypatch.setattr(server, "build_reachbridge_graph", lambda database, router: fake_graph)
    client = TestClient(server.app)
    thread_id = "thread-human-gate-api"

    mismatch = client.put(
        f"/api/threads/{thread_id}/decision-drafts",
        json={"drafts": {"partner-1": {"partner_id": "other-partner", "rationale": "Not aligned"}}},
    )
    assert mismatch.status_code == 422

    saved = client.put(
        f"/api/threads/{thread_id}/decision-drafts",
        json={
            "drafts": {
                "partner-1": {
                    "partner_id": "partner-1",
                    "decision": None,
                    "rationale": "Still comparing the audience fit.",
                    "evidence_reviewed": True,
                }
            }
        },
    )
    assert saved.status_code == 200
    assert ReachBridgeDB(db_path).get_human_decision_drafts(thread_id)["partner-1"]["evidence_reviewed"] is True

    decision = {
        "partner_id": "partner-1",
        "decision": "approve",
        "deal_format": "Podcast Guest",
        "offer_type": "Zero-Cash Swap",
        "offer_value": "Guest interview and capped mention",
        "edited_pitch": "I noticed your recent episode about the problem and have one practical idea to share.",
        "rationale": "The public evidence supports the audience fit and the offer stays within our margin cap.",
        "allocated_minutes": 25,
        "evidence_reviewed": False,
        "offer_reviewed": True,
        "pitch_reviewed": True,
    }
    missing_ack = client.post(f"/api/threads/{thread_id}/resume", json={"decisions": [decision]})
    assert missing_ack.status_code == 422
    assert gate["invocations"] == 0

    decision["evidence_reviewed"] = True
    committed = client.post(f"/api/threads/{thread_id}/resume", json={"decisions": [decision]})
    assert committed.status_code == 200
    assert gate["invocations"] == 1
    assert db.get_human_decision_drafts(thread_id) == {}
    assert gate["decision"]["evidence_reviewed"] is True

    replay = client.post(f"/api/threads/{thread_id}/resume", json={"decisions": [decision]})
    assert replay.status_code == 409
    assert gate["invocations"] == 1


def test_ics_disclosure_exports_and_zero_api_discovery_start(tmp_path, monkeypatch):
    from datetime import datetime, timezone
    from src.db import ReachBridgeDB
    from src.schemas import DealProposal, HumanDecision, PartnerCandidate, StartupProfile
    from src.tools.exporters import export_ai_disclosure_markdown, export_followups_ics

    monkeypatch.setattr(server, "db", ReachBridgeDB(tmp_path / "zero_api_server.db"))
    monkeypatch.setattr(server.FreeLLMRouter, "available_providers", lambda self: [])
    monkeypatch.setattr(server, "_start_background_worker", lambda target: None)
    client = TestClient(server.app)
    assert client.get("/api/example-inputs").status_code == 404

    started = client.post(
        "/api/runs/start",
        json={
            "profile": {
                "name": "SyncPulse",
                "url": "https://syncpulse.dev",
                "one_liner": "Converts engineering calls into Linear issues.",
                "target_icp": "Seed B2B SaaS teams",
                "competitors": ["Linear"],
                "ltv_eur": 200.0,
                "gross_margin_pct": 80.0,
                "weekly_hours": 2.0,
            },
            "providers": {"ollama_url": "", "use_local_ollama": False},
        },
    )
    assert started.status_code == 200
    assert started.json()["run_id"].startswith("run_")
    status_resp = client.get(f"/api/runs/{started.json()['run_id']}/status")
    assert status_resp.status_code == 200
    assert "discovery-only scan" in status_resp.json()["progress"]["logs"][0]["message"]

    profile = StartupProfile(
        name="SyncPulse",
        url="https://syncpulse.dev",
        one_liner="Converts customer engineering calls into Linear issues.",
        target_icp="Seed B2B SaaS product teams",
    )
    cand = PartnerCandidate(
        id="pod_1",
        name="Ops Pod",
        channel_type="podcast",
        homepage_url="https://opspod.example.com",
    )
    prop = DealProposal(
        partner_id="pod_1",
        deal_format="Podcast Guest",
        offer_summary="Zero-cash interview",
        cited_episode_title="Ep 12: Linear triage",
        pitch_subject="Ep 12 follow-up",
        pitch_body="Hi team, loved Ep 12: Linear triage and wanted to share a concise engineering workflow study.",
        newsletter_blurb="SyncPulse converts engineering calls into Linear issues.",
        talking_points=["Call-to-issue workflow", "Timestamped audit trails"],
        day5_followup="Checking back on Ep 12.",
        day12_followup="Final gentle bump on Ep 12.",
    )
    dec = HumanDecision(
        partner_id="pod_1",
        decision="approve",
        deal_format="Podcast Guest",
        offer_type="Zero-Cash Swap",
        offer_value="Zero-cash interview",
        edited_pitch=prop.pitch_body,
        evidence_reviewed=True,
        offer_reviewed=True,
        pitch_reviewed=True,
        rationale="Strong fit with verified Linear episode evidence.",
        allocated_minutes=25,
    )
    ics = export_followups_ics(profile, [(cand, prop, dec)], start_utc=datetime(2026, 12, 14, 9, 0, tzinfo=timezone.utc))
    assert "BEGIN:VCALENDAR" in ics
    assert "Day 5 Follow-Up" in ics
    assert "Day 12 Follow-Up" in ics
    assert "DTSTART:20261219T090000Z" in ics

    md = export_ai_disclosure_markdown(
        {
            "estimated_cost_usd": 0.0,
            "total_calls": 2,
            "live_calls": 1,
            "cache_hits": 1,
            "total_tokens": 120,
            "prompt_tokens": 80,
            "completion_tokens": 40,
            "failovers": [],
            "by_model": {"groq:llama-3.1-8b-instant": {"calls": 2, "cached_calls": 1, "prompt_tokens": 80, "completion_tokens": 40}},
            "logs": [{"node_name": "scout_queries"}, {"node_name": "critic:pod_1:iter1"}],
        }
    )
    assert "Scout / Query Planner" in md
    assert "Red-Team Critic" in md
    assert "iTunes Podcast Search API" in md

