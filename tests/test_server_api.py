"""Tests for FastAPI endpoints, static UI serving, negotiation API, and export endpoints."""

from __future__ import annotations

from fastapi.testclient import TestClient

import server


def test_index_and_bootstrap():
    client = TestClient(server.app)
    idx = client.get("/")
    assert idx.status_code == 200
    assert "ReachBridge" in idx.text

    boot = client.get("/api/bootstrap")
    assert boot.status_code == 200
    data = boot.json()
    assert len(data["presets"]) == 3
    assert isinstance(data["available_providers"], list)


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

