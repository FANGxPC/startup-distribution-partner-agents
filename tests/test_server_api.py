"""Tests for FastAPI endpoints, static UI serving, negotiation API, and export endpoints."""

from __future__ import annotations

from fastapi.testclient import TestClient
import httpx
import respx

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

