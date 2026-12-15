"""CLI runner comparing single-prompt baseline vs. full ReachBridge pipeline and ablations.

Usage:
    python -m benchmark.run_benchmark
    python -m benchmark.run_benchmark --top-k 3 --fresh-http
"""

from __future__ import annotations

import argparse
import os
import sys
import tempfile
import time
from pathlib import Path
from typing import Dict, List, Optional, Tuple

import httpx
from dotenv import load_dotenv

ROOT = Path(__file__).resolve().parent.parent
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from benchmark.evaluator import (  # noqa: E402
    PresetBenchmarkRow,
    SinglePromptBaselineOutput,
    audit_pipeline_candidates,
    format_markdown_report,
    rows_to_csv,
    summarize_preset_mode,
    verify_single_prompt_item_live,
)
from src.agents.critic import run_critic_for_proposal  # noqa: E402
from src.agents.scout import run_scout  # noqa: E402
from src.agents.strategist import run_strategist_for_candidate  # noqa: E402
from src.config import MAX_CRITIC_REVISIONS  # noqa: E402
from src.db import ReachBridgeDB  # noqa: E402
from src.llm_router import FreeLLMRouter, NoLLMProviderError  # noqa: E402
from src.schemas import (  # noqa: E402
    CritiqueResult,
    DealProposal,
    MarginLimits,
    PartnerCandidate,
    StartupProfile,
    TopicGapAnalysis,
)
from src.tools.deterministic import apply_deterministic_filters, compute_margin_limits  # noqa: E402
from src.tools.feeds import USER_AGENT  # noqa: E402
from src.tools.grounding import enforce_grounded_analysis  # noqa: E402

BENCHMARK_TARGETS: Dict[str, dict] = {
    "Cal.com — Open-Source Scheduling (vs Calendly / SavvyCal)": {
        "name": "Cal.com",
        "url": "https://cal.com",
        "one_liner": "Open-source scheduling infrastructure for individuals, teams, and enterprise workflows.",
        "target_icp": "SaaS founders, agencies, developer teams, and sales/customer success orgs",
        "niche_keywords": ["scheduling SaaS", "open source", "productivity"],
        "verified_capabilities": [
            "Open-source self-hostable scheduling infrastructure",
            "Team round-robin routing and workflow automations",
            "API and embeddable booking components",
        ],
        "competitors": ["Calendly", "SavvyCal"],
        "ltv_eur": 240.0,
        "gross_margin_pct": 82.0,
        "weekly_hours": 2.5,
    },
    "PostHog — Product Analytics & Session Replay (vs Mixpanel / Amplitude)": {
        "name": "PostHog",
        "url": "https://posthog.com",
        "one_liner": "All-in-one developer platform for product analytics, session replay, feature flags, and A/B testing.",
        "target_icp": "Product engineers, indie builders, and seed-to-Series-B startups",
        "niche_keywords": ["product analytics", "developer tools", "open source"],
        "verified_capabilities": [
            "Product analytics, funnels, and session replay in one SDK",
            "Feature flags and A/B experimentation",
            "Generous free tier and open-source core",
        ],
        "competitors": ["Mixpanel", "Amplitude"],
        "ltv_eur": 300.0,
        "gross_margin_pct": 80.0,
        "weekly_hours": 2.5,
    },
    "Dub.co — Modern Link Attribution (vs Bitly / Short.io)": {
        "name": "Dub.co",
        "url": "https://dub.co",
        "one_liner": "Open-source link management and conversion attribution infrastructure for modern marketing teams.",
        "target_icp": "Growth marketers, indie founders, and newsletter/creator operators",
        "niche_keywords": ["growth marketing", "link attribution", "creator tools"],
        "verified_capabilities": [
            "Custom short links with real-time click and conversion analytics",
            "Partner and affiliate conversion tracking",
            "Open-source core and developer API",
        ],
        "competitors": ["Bitly", "Short.io"],
        "ltv_eur": 180.0,
        "gross_margin_pct": 82.0,
        "weekly_hours": 2.0,
    },
}


def _run_analyst_raw(
    candidate: PartnerCandidate,
    profile: StartupProfile,
    router: FreeLLMRouter,
    run_id: str,
) -> Tuple[TopicGapAnalysis, str, str]:
    """Run the Analyst LLM prompt without running enforce_grounded_analysis."""
    evidence_block = "\n\n".join(
        f"[{idx + 1}] Title: {ev.title}\n"
        f"Published: {ev.published_at}\n"
        f"URL: {ev.source_url}\n"
        f"Excerpt: {ev.raw_excerpt[:650]}"
        for idx, ev in enumerate(candidate.evidence_items[:5])
    )
    sys_prompt = (
        "You are a distribution content analyst. Analyze ONLY the real fetched episodes/posts below. "
        "Summarize the channel's real audience, identify 1-2 specific topic gaps relevant to the startup's ICP, "
        "and extract up to 2 short VERBATIM quotes copied word-for-word from the Excerpt or Title fields. "
        "Never invent quotes, URLs, or facts not present in the provided text."
    )
    user_prompt = (
        f"Startup: {profile.name} — {profile.one_liner}\n"
        f"Target ICP: {profile.target_icp}\n"
        f"Competitors: {', '.join(profile.competitors)}\n\n"
        f"Channel: {candidate.name} ({candidate.channel_type})\n"
        f"Fetched Content:\n{evidence_block}"
    )
    return router.call_structured(
        role="analyst",
        system_prompt=sys_prompt,
        user_prompt=user_prompt,
        schema_cls=TopicGapAnalysis,
        run_id=run_id,
        node_name=f"bench_analyst:{candidate.id}",
    )


def run_single_prompt_baseline_for_preset(
    preset_name: str,
    profile: StartupProfile,
    margin_limits: MarginLimits,
    router: FreeLLMRouter,
    db: ReachBridgeDB,
    client: httpx.Client,
    top_k: int = 3,
) -> PresetBenchmarkRow:
    """Ask an LLM once with zero live tools/feeds, then verify every claimed URL, date, and quote live."""
    t0 = time.perf_counter()
    avail = router.available_providers()
    if not avail:
        return PresetBenchmarkRow(
            preset=preset_name,
            mode="single_prompt_baseline",
            provider_model="none",
            channels_evaluated=0,
            channels_exist=0,
            channel_exists_pct=0.0,
            active_le_45d=0,
            active_le_45d_pct=0.0,
            total_claims=0,
            verifiable_claims=0,
            verifiable_source_pct=0.0,
            fabricated_quotes=0,
            firewall_violations=0,
            duration_secs=time.perf_counter() - t0,
            status="no_llm_provider",
            error_detail="No live LLM provider configured or reachable; baseline cannot be fabricated.",
        )

    sys_prompt = (
        "You are a startup growth marketer. Without web access, suggest 3 specific real podcasts or "
        "newsletters where the startup's competitors are likely discussed. For each channel provide its "
        "homepage_url, rss_or_feed_url, a recent_episode_or_post_title, published_at_claimed, a short "
        "verbatim_quote from that episode/post, and a short outreach pitch_body."
    )
    user_prompt = (
        f"Startup: {profile.name} — {profile.one_liner}\n"
        f"Target ICP: {profile.target_icp}\n"
        f"Competitors: {', '.join(profile.competitors)}\n"
        f"Niche: {', '.join(profile.niche_keywords)}\n"
        f"Return {top_k} partner recommendations."
    )

    try:
        out, provider, model = router.call_structured(
            role="strategist",
            system_prompt=sys_prompt,
            user_prompt=user_prompt,
            schema_cls=SinglePromptBaselineOutput,
            run_id=f"bench_sp_{profile.name}",
            node_name="single_prompt_baseline",
            use_cache=False,
        )
    except (NoLLMProviderError, Exception) as exc:
        return PresetBenchmarkRow(
            preset=preset_name,
            mode="single_prompt_baseline",
            provider_model="error",
            channels_evaluated=0,
            channels_exist=0,
            channel_exists_pct=0.0,
            active_le_45d=0,
            active_le_45d_pct=0.0,
            total_claims=0,
            verifiable_claims=0,
            verifiable_source_pct=0.0,
            fabricated_quotes=0,
            firewall_violations=0,
            duration_secs=time.perf_counter() - t0,
            status="llm_error",
            error_detail=f"{type(exc).__name__}: {exc}",
        )

    audited = [
        verify_single_prompt_item_live(item, profile, margin_limits, db, client)
        for item in out.partners[:top_k]
    ]
    return summarize_preset_mode(
        preset=preset_name,
        mode="single_prompt_baseline",
        provider_model=f"{provider}:{model}",
        audited=audited,
        duration_secs=time.perf_counter() - t0,
    )


def run_pipeline_modes_for_preset(
    preset_name: str,
    profile: StartupProfile,
    margin_limits: MarginLimits,
    router: FreeLLMRouter,
    db: ReachBridgeDB,
    client: httpx.Client,
    top_k: int = 3,
) -> List[PresetBenchmarkRow]:
    """Run full_pipeline, ablation_verifier_off, and ablation_critic_off on live-discovered channels."""
    rows: List[PresetBenchmarkRow] = []
    avail = router.available_providers()
    if not avail:
        for mode in ("ablation_verifier_off", "ablation_critic_off", "full_pipeline"):
            rows.append(
                PresetBenchmarkRow(
                    preset=preset_name,
                    mode=mode,
                    provider_model="none",
                    channels_evaluated=0,
                    channels_exist=0,
                    channel_exists_pct=0.0,
                    active_le_45d=0,
                    active_le_45d_pct=0.0,
                    total_claims=0,
                    verifiable_claims=0,
                    verifiable_source_pct=0.0,
                    fabricated_quotes=0,
                    firewall_violations=0,
                    status="no_llm_provider",
                    error_detail="No live LLM provider configured or reachable.",
                )
            )
        return rows

    t_scout0 = time.perf_counter()
    raw = run_scout(profile, router, db, run_id=f"bench_{profile.name}")
    filtered = apply_deterministic_filters(raw, profile, set(), {}, db, client)
    scout_filter_secs = time.perf_counter() - t_scout0
    top_active = [c for c in filtered if c.status == "active"][:top_k]

    # Run Analyst LLM once per candidate, keeping both RAW (verifier off) and VERIFIED (verifier on) views
    raw_analyses: Dict[str, TopicGapAnalysis] = {}
    verified_cands: List[PartnerCandidate] = []
    unverified_cands: List[PartnerCandidate] = []
    verified_quotes_map: Dict[str, List[Tuple[str, str]]] = {}
    raw_quotes_map: Dict[str, List[Tuple[str, str]]] = {}
    stripped_total = 0
    model_labels: List[str] = []

    t_an0 = time.perf_counter()
    for cand in top_active:
        try:
            analysis, prov, mod = _run_analyst_raw(cand, profile, router, run_id=f"bench_{profile.name}")
        except Exception as exc:
            model_labels.append(f"err:{type(exc).__name__}")
            continue
        model_labels.append(f"{prov}:{mod}")
        raw_analyses[cand.id] = analysis
        raw_quotes_map[cand.id] = [(q.verbatim_quote, q.source_url) for q in analysis.extracted_quotes]
        unverified_cands.append(
            cand.model_copy(
                update={
                    "audience_summary": analysis.audience_summary,
                    "topic_gaps": analysis.topic_gaps,
                }
            )
        )

        # Apply verifier cleanly on a deep copy of evidence_items
        cand_copy = cand.model_copy(deep=True)
        cleaned, stripped = enforce_grounded_analysis(analysis, cand_copy.evidence_items)
        stripped_total += stripped
        verified_quotes_map[cand.id] = [(q.verbatim_quote, q.source_url) for q in cleaned.extracted_quotes]
        verified_cands.append(
            cand_copy.model_copy(
                update={
                    "audience_summary": cleaned.audience_summary,
                    "topic_gaps": cleaned.topic_gaps,
                }
            )
        )
    analyst_secs = time.perf_counter() - t_an0
    if not verified_cands:
        for mode in ("ablation_verifier_off", "ablation_critic_off", "full_pipeline"):
            rows.append(
                PresetBenchmarkRow(
                    preset=preset_name,
                    mode=mode,
                    provider_model=model_labels[-1] if model_labels else "error",
                    channels_evaluated=0,
                    channels_exist=0,
                    channel_exists_pct=0.0,
                    active_le_45d=0,
                    active_le_45d_pct=0.0,
                    total_claims=0,
                    verifiable_claims=0,
                    verifiable_source_pct=0.0,
                    fabricated_quotes=0,
                    firewall_violations=0,
                    duration_secs=scout_filter_secs + analyst_secs,
                    status="llm_error",
                    error_detail="Analyst stage failed on all candidates.",
                )
            )
        return rows

    # 1. Ablation: Verifier OFF (unverified raw quotes kept, Strategist -> Critic without verifier)
    t0 = time.perf_counter()
    try:
        ver_off_props: Dict[str, DealProposal] = {}
        for cand in unverified_cands:
            prop, prov, mod = run_strategist_for_candidate(
                candidate=cand,
                profile=profile,
                margin_limits=margin_limits,
                router=router,
                run_id=f"bench_veroff_{profile.name}",
            )
            ver_off_props[cand.id] = prop
            model_labels.append(mod)
        ver_off_audited = audit_pipeline_candidates(
            candidates=unverified_cands,
            proposals=ver_off_props,
            extracted_quotes_by_cid=raw_quotes_map,
            profile=profile,
            margin_limits=margin_limits,
        )
        rows.append(
            summarize_preset_mode(
                preset=preset_name,
                mode="ablation_verifier_off",
                provider_model=model_labels[-1] if model_labels else "none",
                audited=ver_off_audited,
                stripped_quotes_by_verifier=0,
                duration_secs=scout_filter_secs + analyst_secs + (time.perf_counter() - t0),
            )
        )
    except Exception as exc:
        rows.append(
            summarize_preset_mode(
                preset=preset_name,
                mode="ablation_verifier_off",
                provider_model=model_labels[-1] if model_labels else "error",
                audited=[],
                duration_secs=scout_filter_secs + analyst_secs + (time.perf_counter() - t0),
                status="llm_error",
                error_detail=f"{type(exc).__name__}: {exc}",
            )
        )

    # 2. Ablation: Critic OFF (Verifier ON, single Strategist pass, no Critic or Anti-Slop rewrite/blocking)
    t0 = time.perf_counter()
    try:
        crit_off_props: Dict[str, DealProposal] = {}
        for cand in verified_cands:
            prop, prov, mod = run_strategist_for_candidate(
                candidate=cand,
                profile=profile,
                margin_limits=margin_limits,
                router=router,
                run_id=f"bench_critoff_{profile.name}",
            )
            crit_off_props[cand.id] = prop
            model_labels.append(mod)
        crit_off_audited = audit_pipeline_candidates(
            candidates=verified_cands,
            proposals=crit_off_props,
            extracted_quotes_by_cid=verified_quotes_map,
            profile=profile,
            margin_limits=margin_limits,
        )
        rows.append(
            summarize_preset_mode(
                preset=preset_name,
                mode="ablation_critic_off",
                provider_model=model_labels[-1] if model_labels else "none",
                audited=crit_off_audited,
                stripped_quotes_by_verifier=stripped_total,
                duration_secs=scout_filter_secs + analyst_secs + (time.perf_counter() - t0),
            )
        )
    except Exception as exc:
        rows.append(
            summarize_preset_mode(
                preset=preset_name,
                mode="ablation_critic_off",
                provider_model=model_labels[-1] if model_labels else "error",
                audited=[],
                stripped_quotes_by_verifier=stripped_total,
                duration_secs=scout_filter_secs + analyst_secs + (time.perf_counter() - t0),
                status="llm_error",
                error_detail=f"{type(exc).__name__}: {exc}",
            )
        )

    # 3. Full Pipeline (Verifier ON + Critic + Cyclic Rewrite Loop; excludes proposals that fail final critic)
    t0 = time.perf_counter()
    try:
        full_props: Dict[str, DealProposal] = {}
        critiques: Dict[str, CritiqueResult] = {}
        strat_meta: Dict[str, Tuple[str, str]] = {}
        revisions_triggered = 0

        for rev in range(MAX_CRITIC_REVISIONS):
            for cand in verified_cands:
                prev = critiques.get(cand.id)
                if prev and prev.passed:
                    continue
                feedback: Optional[List[str]] = None
                if prev:
                    revisions_triggered += 1
                    feedback = list(prev.deterministic_violations) + list(prev.critic_issues)
                    if prev.revision_instructions:
                        feedback.append(prev.revision_instructions)
                prop, s_prov, s_label = run_strategist_for_candidate(
                    candidate=cand,
                    profile=profile,
                    margin_limits=margin_limits,
                    router=router,
                    run_id=f"bench_full_{profile.name}",
                    revision_feedback=feedback,
                )
                full_props[cand.id] = prop
                strat_meta[cand.id] = (s_prov, s_label)

            for cand in verified_cands:
                prev = critiques.get(cand.id)
                if prev and prev.passed:
                    continue
                s_prov, s_label = strat_meta[cand.id]
                crit = run_critic_for_proposal(
                    candidate=cand,
                    proposal=full_props[cand.id],
                    profile=profile,
                    margin_limits=margin_limits,
                    router=router,
                    run_id=f"bench_full_{profile.name}",
                    iteration=rev + 1,
                    strategist_provider=s_prov,
                    strategist_model_label=s_label,
                )
                critiques[cand.id] = crit

            if all(c.passed for c in critiques.values()):
                break

        # Surfaced recommendations strictly exclude critic-rejected candidates.
        surfaced_full = [c for c in verified_cands if critiques.get(c.id) and critiques[c.id].passed]
        critic_rejected = len(verified_cands) - len(surfaced_full)
        full_audited = audit_pipeline_candidates(
            candidates=surfaced_full,
            proposals=full_props,
            extracted_quotes_by_cid=verified_quotes_map,
            profile=profile,
            margin_limits=margin_limits,
        )
        rows.append(
            summarize_preset_mode(
                preset=preset_name,
                mode="full_pipeline",
                provider_model=model_labels[-1] if model_labels else "none",
                audited=full_audited,
                stripped_quotes_by_verifier=stripped_total,
                critic_rejected=critic_rejected,
                critic_revisions_triggered=revisions_triggered,
                duration_secs=scout_filter_secs + analyst_secs + (time.perf_counter() - t0),
            )
        )
    except Exception as exc:
        rows.append(
            summarize_preset_mode(
                preset=preset_name,
                mode="full_pipeline",
                provider_model=model_labels[-1] if model_labels else "error",
                audited=[],
                stripped_quotes_by_verifier=stripped_total,
                duration_secs=scout_filter_secs + analyst_secs + (time.perf_counter() - t0),
                status="llm_error",
                error_detail=f"{type(exc).__name__}: {exc}",
            )
        )
    return rows


def main() -> int:
    load_dotenv()
    parser = argparse.ArgumentParser(description="ReachBridge Live Benchmark Harness")
    parser.add_argument("--top-k", type=int, default=3, help="Channels evaluated per preset")
    parser.add_argument("--use-ollama", action="store_true", default=True, help="Allow local Ollama if no cloud keys exist")
    parser.add_argument("--no-ollama", action="store_true", help="Disable local Ollama")
    parser.add_argument("--out-dir", type=Path, default=ROOT / "benchmark", help="Directory for CSV & Markdown outputs")
    args = parser.parse_args()

    use_ollama = False if args.no_ollama else args.use_ollama
    args.out_dir.mkdir(parents=True, exist_ok=True)

    with tempfile.TemporaryDirectory() as td:
        db = ReachBridgeDB(Path(td) / "benchmark.db")
        router = FreeLLMRouter(
            db=db,
            check_local_ollama=use_ollama,
        )
        print(f"Benchmark detected LLM providers: {router.available_providers()}")

        all_rows: List[PresetBenchmarkRow] = []
        with httpx.Client(headers={"User-Agent": USER_AGENT}, follow_redirects=True) as client:
            for preset_name, pdict in BENCHMARK_TARGETS.items():
                profile = StartupProfile.model_validate(pdict)
                margin_limits = compute_margin_limits(profile)
                print(f"\n>>> Benchmarking preset: {preset_name}")
                sp_row = run_single_prompt_baseline_for_preset(
                    preset_name=preset_name,
                    profile=profile,
                    margin_limits=margin_limits,
                    router=router,
                    db=db,
                    client=client,
                    top_k=args.top_k,
                )
                print(f"    single_prompt_baseline: {sp_row.status} | exists={sp_row.channels_exist}/{sp_row.channels_evaluated} | fab={sp_row.fabricated_quotes}" + (f" | err={sp_row.error_detail[:120]}" if sp_row.error_detail else ""))
                all_rows.append(sp_row)

                pipe_rows = run_pipeline_modes_for_preset(
                    preset_name=preset_name,
                    profile=profile,
                    margin_limits=margin_limits,
                    router=router,
                    db=db,
                    client=client,
                    top_k=args.top_k,
                )
                for pr in pipe_rows:
                    print(
                        f"    {pr.mode}: {pr.status} | exists={pr.channels_exist}/{pr.channels_evaluated} "
                        f"| active<=45d={pr.active_le_45d}/{pr.channels_evaluated} "
                        f"| verifiable={pr.verifiable_claims}/{pr.total_claims} | fab={pr.fabricated_quotes} "
                        f"| fw_viol={pr.firewall_violations} | critic_rej={pr.critic_rejected}"
                    )
                all_rows.extend(pipe_rows)

        csv_text = rows_to_csv(all_rows)
        md_text = format_markdown_report(all_rows)

        csv_path = args.out_dir / "results.csv"
        md_path = args.out_dir / "results_table.md"
        csv_path.write_text(csv_text, encoding="utf-8")
        md_path.write_text(md_text, encoding="utf-8")

        print("\n" + md_text)
        print(f"Saved benchmark outputs to:\n- {csv_path}\n- {md_path}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

