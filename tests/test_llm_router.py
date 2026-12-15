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
        api_keys={"groq": "", "gemini": ""},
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
        api_keys={"groq": "fake_g", "gemini": "fake_gem"},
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
        ).model_dump_json()
        return payload, 120, 45

    monkeypatch.setattr(router, "_call_provider", fake_call_provider)

    # First call: Groq fails with 429 -> fails over cleanly to Gemini
    res1, prov1, _ = router.call_structured(
        role="scout",
        system_prompt="Generate queries",
        user_prompt="Startup SyncPulse",
        schema_cls=ScoutQueries,
        run_id="run_failover",
        node_name="scout_queries",
    )
    assert prov1 == "gemini"
    assert res1.podcast_queries == ["SaaS Linear podcast"]
    assert calls == ["groq", "gemini"]

    # Second identical call: served from Gemini SQLite cache with 0 extra provider calls
    res2, prov2, _ = router.call_structured(
        role="scout",
        system_prompt="Generate queries",
        user_prompt="Startup SyncPulse",
        schema_cls=ScoutQueries,
        run_id="run_failover",
        node_name="scout_queries_2",
    )
    assert prov2 == "gemini"
    assert res2 == res1
    assert len(calls) == 3  # Groq attempted once more (was not cached), then Gemini served from cache!

    summary = db.get_run_usage_summary("run_failover")
    assert summary["cache_hits"] == 1
    assert "groq->gemini" in summary["failovers"]


def test_single_provider_covers_all_roles_and_falls_back_within_provider(tmp_path, monkeypatch):
    from src.schemas import LLMCritiqueOutput

    db = ReachBridgeDB(tmp_path / "single_prov.db")
    router = FreeLLMRouter(
        db=db,
        api_keys={"gemini": "only_gem"},
        ollama_url="",
        check_local_ollama=False,
    )
    assert router.available_providers() == ["gemini"]
    assert router.is_compact_mode("auto") is True

    seen_calls = []

    def fake_single(provider, model, system_prompt, user_prompt, schema_cls, max_tokens=None):
        seen_calls.append((provider, model, schema_cls.__name__, max_tokens))
        if model == "gemini-2.5-flash":
            raise RuntimeError("429 quota exceeded for gemini-2.5-flash")
        if schema_cls is LLMCritiqueOutput:
            return (
                LLMCritiqueOutput(passed=True, audience_fit_ok=True, slop_free=True).model_dump_json(),
                80,
                25,
            )
        return (
            ScoutQueries(podcast_queries=["Calendly podcast"], web_queries=["Calendly newsletter"]).model_dump_json(),
            90,
            30,
        )

    monkeypatch.setattr(router, "_call_provider", fake_single)

    # First call (strategist role) hits 429 on gemini-2.5-flash and recovers on gemini-2.5-flash-lite
    _, prov1, mod1 = router.call_structured(
        role="strategist",
        system_prompt="Draft deal",
        user_prompt="Partner A",
        schema_cls=ScoutQueries,
        run_id="run_single",
        node_name="strategist:a",
        max_tokens=550,
    )
    assert prov1 == "gemini"
    assert mod1 == "gemini-2.5-flash-lite"

    # Subsequent call remembers gemini-2.5-flash is cooled down and goes straight to flash-lite + honors compact critic routing
    _, prov2, mod2 = router.call_structured(
        role="critic",
        system_prompt="Audit deal",
        user_prompt="Partner A",
        schema_cls=LLMCritiqueOutput,
        run_id="run_single",
        node_name="critic:a",
        avoid_provider="gemini",
        max_tokens=260,
    )
    assert prov2 == "gemini"
    assert mod2 == "gemini-2.5-flash-lite"
    assert seen_calls == [
        ("gemini", "gemini-2.5-flash", "ScoutQueries", 550),
        ("gemini", "gemini-2.5-flash-lite", "ScoutQueries", 550),
        ("gemini", "gemini-2.5-flash-lite", "LLMCritiqueOutput", 260),
    ]

