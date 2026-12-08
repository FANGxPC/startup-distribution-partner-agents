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
    assert len(data["presets"]) == 3
    assert isinstance(data["available_providers"], list)
    assert "demo_thread_id" in data


def test_seed_demo_snapshot_empty_db(tmp_path):
    from pathlib import Path
    from src.db import ReachBridgeDB

    snap_file = Path(__file__).resolve().parent.parent / "data" / "demo_snapshot.json"
    if not snap_file.exists():
        return
    seeded_db = ReachBridgeDB(tmp_path / "seeded_test.db")
    assert seeded_db.list_runs() == []
    tid = server._seed_demo_snapshot(seeded_db, snap_file)
    assert tid == "thread_calcom_demo_v1"
    runs = seeded_db.list_runs()
    assert len(runs) == 1
    assert runs[0]["status"] == "awaiting_human"
    cands = seeded_db.list_candidates_for_run(runs[0]["run_id"])
    assert len(cands) > 0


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

