"""Tests for FreeLLMRouter failover, SQLite prompt caching, and missing-provider handling."""

from __future__ import annotations

import pytest

from src.db import ReachBridgeDB
from src.llm_router import FreeLLMRouter, NoLLMProviderError
from src.schemas import ScoutQueries


def test_no_provider_raises_clear_error(tmp_path):
    db = ReachBridgeDB(tmp_path / "no_prov.db")
    router = FreeLLMRouter(
        db=db,
        api_keys={"groq": "", "gemini": "", "mistral": ""},
        ollama_url="",
        check_local_ollama=False,
    )
    with pytest.raises(NoLLMProviderError):
        router.call_structured(
            role="scout",
            system_prompt="sys",
            user_prompt="usr",
            schema_cls=ScoutQueries,
            run_id="r1",
            node_name="scout",
        )


def test_rate_limit_failover_and_sqlite_cache(tmp_path, monkeypatch):
    db = ReachBridgeDB(tmp_path / "failover.db")
    router = FreeLLMRouter(
        db=db,
        api_keys={"groq": "fake_g", "mistral": "fake_m"},
        check_local_ollama=False,
    )

    calls = []

    def fake_call_provider(provider, model, system_prompt, user_prompt, schema_cls):
        calls.append(provider)
        if provider == "groq":
            raise RuntimeError("429 Too Many Requests")
        payload = ScoutQueries(
            podcast_queries=["SaaS Linear podcast"],
            web_queries=["Linear SaaS newsletter"],
            github_queries=["linear automation"],
        ).model_dump_json()
        return payload, 120, 45

    monkeypatch.setattr(router, "_call_provider", fake_call_provider)

    # First call: Groq fails with 429 -> fails over cleanly to Mistral
    res1, prov1, _ = router.call_structured(
        role="scout",
        system_prompt="Generate queries",
        user_prompt="Startup SyncPulse",
        schema_cls=ScoutQueries,
        run_id="run_failover",
        node_name="scout_queries",
    )
    assert prov1 == "mistral"
    assert res1.podcast_queries == ["SaaS Linear podcast"]
    assert calls == ["groq", "mistral"]

    # Second identical call: served from Mistral SQLite cache with 0 extra provider calls
    res2, prov2, _ = router.call_structured(
        role="scout",
        system_prompt="Generate queries",
        user_prompt="Startup SyncPulse",
        schema_cls=ScoutQueries,
        run_id="run_failover",
        node_name="scout_queries_2",
    )
    assert prov2 == "mistral"
    assert res2 == res1
    assert len(calls) == 3  # Groq attempted once more (was not cached), then Mistral served from cache!

    summary = db.get_run_usage_summary("run_failover")
    assert summary["cache_hits"] == 1
    assert "groq->mistral" in summary["failovers"]


def test_zero_key_extractive_fallback(tmp_path):
    db = ReachBridgeDB(tmp_path / "zero_key.db")
    router = FreeLLMRouter(
        db=db,
        api_keys={},
        ollama_url="",
        check_local_ollama=False,
        allow_deterministic_fallback=True,
    )
    res, prov, model = router.call_structured(
        role="scout",
        system_prompt="Generate queries",
        user_prompt="Competitors to reverse-engineer: Linear, Notion\nNiche keywords: SaaS founders",
        schema_cls=ScoutQueries,
        run_id="run_zero",
        node_name="scout_queries",
    )
    assert prov == "extractive_nlp"
    assert model == "deterministic_bm25_v1"
    assert len(res.podcast_queries) >= 2

