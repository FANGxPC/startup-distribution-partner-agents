"""LangGraph multi-agent state machine with cyclic Critic loop and durable SqliteSaver HITL interrupt."""

from __future__ import annotations

from dataclasses import dataclass
import time
from datetime import datetime, timezone
from typing import Any, Callable, Dict, List, Optional
from typing_extensions import TypedDict

import httpx
from langgraph.checkpoint.sqlite import SqliteSaver
from langgraph.graph import END, START, StateGraph
from langgraph.types import Command, interrupt

from src.agents.analyst import run_analyst_for_candidate
from src.agents.critic import run_critic_for_proposal
from src.agents.scout import run_scout
from src.agents.strategist import run_strategist_for_candidate
from src.db import ReachBridgeDB
from src.llm_router import FreeLLMRouter, NoLLMProviderError
from src.schemas import (
    CritiqueResult,
    DealProposal,
    HumanDecision,
    MarginLimits,
    PartnerCandidate,
    RunParameters,
    StartupProfile,
)
from src.tools.deterministic import apply_deterministic_filters, build_decision_brief, build_signal_breakdown, compute_margin_limits
from src.tools.feeds import USER_AGENT
from src.tools.grounding import build_default_claims_from_evidence
from src.tools.human_gate import validate_human_decisions


@dataclass(frozen=True)
class ExecutionBudget:
    compact_mode: bool
    scout_uses_llm: bool
    max_analyze: int
    max_draft: int
    max_revisions: int
    max_evidence_items: int
    excerpt_chars: int
    token_caps: Dict[str, int]


def resolve_execution_budget(
    params: RunParameters,
    available_providers: List[str],
    profile: Optional[StartupProfile] = None,
) -> ExecutionBudget:
    """Scale LLM depth and token ceilings flexibly for 0, 1, 2, or 3+ available providers."""
    provider_count = len(available_providers)
    has_query_seed = bool(
        profile and ((profile.competitors and len(profile.competitors) > 0) or (profile.niche_keywords and len(profile.niche_keywords) > 0))
    )
    if params.quota_mode == "minimal" or (params.quota_mode == "auto" and provider_count <= 1):
        return ExecutionBudget(
            compact_mode=True,
            scout_uses_llm=provider_count > 0 and not has_query_seed,
            max_analyze=1,
            max_draft=1,
            max_revisions=min(params.max_critic_revisions, 1),
            max_evidence_items=2,
            excerpt_chars=350,
            token_caps={"scout": 180, "analyst": 320, "strategist": 480, "critic": 220},
        )
    if params.quota_mode == "auto" and provider_count == 2:
        return ExecutionBudget(
            compact_mode=False,
            scout_uses_llm=True,
            max_analyze=3,
            max_draft=2,
            max_revisions=params.max_critic_revisions,
            max_evidence_items=4,
            excerpt_chars=500,
            token_caps={"scout": 280, "analyst": 520, "strategist": 750, "critic": 340},
        )
    return ExecutionBudget(
        compact_mode=False,
        scout_uses_llm=provider_count > 0,
        max_analyze=4,
        max_draft=3,
        max_revisions=params.max_critic_revisions,
        max_evidence_items=5,
        excerpt_chars=650,
        token_caps={"scout": 350, "analyst": 700, "strategist": 950, "critic": 450},
    )


class ReachBridgeState(TypedDict):
    run_id: str
    startup_profile: Dict[str, Any]
    parameters: Dict[str, Any]
    margin_limits: Dict[str, Any]
    started_perf: float
    elapsed_secs: float
    raw_candidates: List[Dict[str, Any]]
    candidates: List[Dict[str, Any]]
    analyzed_ids: List[str]
    proposals: Dict[str, Dict[str, Any]]
    strategist_meta: Dict[str, Dict[str, str]]
    critiques: Dict[str, Dict[str, Any]]
    debate_history: List[Dict[str, Any]]
    revision_count: int
    stripped_quotes_count: int
    decision_briefs: Dict[str, Dict[str, Any]]
    human_decisions: List[Dict[str, Any]]
    status: str


def build_reachbridge_graph(
    db: ReachBridgeDB,
    router: FreeLLMRouter,
    progress_cb: Optional[Callable[[str, str], None]] = None,
):
    """Compile the LangGraph workflow with SqliteSaver checkpointing."""

    def emit(stage: str, msg: str) -> None:
        if progress_cb:
            progress_cb(stage, msg)

    def _budget(state: ReachBridgeState, profile: Optional[StartupProfile] = None) -> ExecutionBudget:
        params = RunParameters.model_validate(state.get("parameters") or {})
        return resolve_execution_budget(params, router.available_providers(), profile=profile)

    def scout_node(state: ReachBridgeState) -> Dict[str, Any]:
        profile = StartupProfile.model_validate(state["startup_profile"])
        avail = router.available_providers()
        budget = _budget(state, profile=profile)
        if not avail:
            mode_note = "discovery-only 0-API mode"
        elif budget.compact_mode:
            mode_note = "minimal single-API quota-saver mode"
        else:
            mode_note = "multi-provider mode"
        emit("scout", f"Scanning live iTunes Podcasts, RSS feeds, Newsletters & HN blogs ({mode_note})...")
        run_id = state["run_id"]
        raw = run_scout(
            profile,
            router,
            db,
            run_id,
            use_llm_queries=budget.scout_uses_llm and bool(avail),
            max_tokens=budget.token_caps["scout"],
        )
        emit("scout", f"Discovered {len(raw)} raw live channels.")
        return {
            "raw_candidates": [c.model_dump() for c in raw],
            "status": "scouted",
        }

    def filter_node(state: ReachBridgeState) -> Dict[str, Any]:
        params = RunParameters.model_validate(state.get("parameters") or {})
        emit("filter", f"Running 0-token deterministic firewall (>{params.inactive_cutoff_days}d inactivity kill, HTTP checks, competitor overlap, margin math)...")
        profile = StartupProfile.model_validate(state["startup_profile"])
        raw = [PartnerCandidate.model_validate(c) for c in state["raw_candidates"]]
        pitched_keys = db.get_previously_pitched_keys()
        boosts = db.get_channel_conversion_boosts()
        channel_learning = db.get_channel_learning_stats()

        with httpx.Client(headers={"User-Agent": USER_AGENT}, follow_redirects=True) as client:
            filtered = apply_deterministic_filters(
                candidates=raw,
                profile=profile,
                previously_pitched_keys=pitched_keys,
                channel_boosts=boosts,
                db=db,
                client=client,
                inactive_cutoff_days=params.inactive_cutoff_days,
                channel_learning=channel_learning,
            )

        db.save_candidates(state["run_id"], filtered)
        active_n = sum(1 for c in filtered if c.status == "active")
        emit("filter", f"Kept {active_n} active verified channels; eliminated {len(filtered) - active_n} stale/unreachable.")
        return {
            "candidates": [c.model_dump() for c in filtered],
            "status": "filtered",
        }

    def analyst_node(state: ReachBridgeState) -> Dict[str, Any]:
        profile = StartupProfile.model_validate(state["startup_profile"])
        avail = router.available_providers()
        budget = _budget(state, profile=profile)
        candidates = [PartnerCandidate.model_validate(c) for c in state["candidates"]]
        active_top = [c for c in candidates if c.status == "active"][: budget.max_analyze]
        active_ids = {c.id for c in active_top}
        if not avail:
            emit("analyst", "No LLM API connected; retaining live HTTP/RSS feed evidence without AI extraction.")
            return {
                "candidates": [c.model_dump() for c in candidates],
                "analyzed_ids": [],
                "stripped_quotes_count": 0,
                "status": "analyzed",
            }
        emit("analyst", f"Extracting verified quotes & topic gaps across Top {len(active_top)} active channels...")

        total_stripped = 0
        updated_map: Dict[str, PartnerCandidate] = {}
        for idx, cand in enumerate(active_top, 1):
            emit("analyst", f"Analyzing ({idx}/{len(active_top)}): {cand.name}")
            try:
                updated_c, stripped = run_analyst_for_candidate(
                    cand,
                    profile,
                    router,
                    state["run_id"],
                    max_evidence_items=budget.max_evidence_items,
                    excerpt_chars=budget.excerpt_chars,
                    max_tokens=budget.token_caps["analyst"],
                )
                updated_map[updated_c.id] = updated_c
                total_stripped += stripped
            except NoLLMProviderError:
                emit("analyst", f"Provider quota limit reached while analyzing {cand.name}; keeping deterministic feed evidence.")
                claims = cand.claims or build_default_claims_from_evidence(cand.evidence_items)
                degraded = cand.model_copy(
                    update={
                        "audience_summary": cand.audience_summary or "Evaluated from fetched source excerpts (provider quota limit reached)",
                        "claims": claims,
                    }
                )
                degraded.signal_breakdown = build_signal_breakdown(degraded)
                updated_map[degraded.id] = degraded

        merged = [updated_map.get(c.id, c) for c in candidates]
        db.save_candidates(state["run_id"], merged)
        emit("analyst", f"Analysis complete (stripped {total_stripped} ungrounded quotes).")

        return {
            "candidates": [c.model_dump() for c in merged],
            "analyzed_ids": [c.id for c in active_top if c.id in active_ids],
            "stripped_quotes_count": total_stripped,
            "status": "analyzed",
        }

    def strategist_node(state: ReachBridgeState) -> Dict[str, Any]:
        rev = int(state.get("revision_count", 0))
        params = RunParameters.model_validate(state.get("parameters") or {})
        profile = StartupProfile.model_validate(state["startup_profile"])
        avail = router.available_providers()
        budget = _budget(state, profile=profile)
        limits = MarginLimits.model_validate(state["margin_limits"])
        candidates = [PartnerCandidate.model_validate(c) for c in state["candidates"]]
        target_ids = state.get("analyzed_ids", [])[: budget.max_draft]

        proposals = dict(state.get("proposals", {}))
        strat_meta = dict(state.get("strategist_meta", {}))
        existing_critiques = state.get("critiques", {})
        if not avail:
            emit("strategist", "Skipping AI pitch drafting (0 LLM APIs connected); live channels and margin caps preserved.")
            return {
                "proposals": proposals,
                "strategist_meta": strat_meta,
                "status": "strategized",
            }
        emit("strategist", f"Drafting margin-safe offers & Partner Kits (round {rev + 1})...")

        cand_by_id = {c.id: c for c in candidates}
        for cid in target_ids:
            cand = cand_by_id.get(cid)
            if not cand or cand.status != "active":
                continue

            # On revision loop, skip proposals that already passed
            prev_crit = existing_critiques.get(cid)
            if prev_crit and prev_crit.get("passed"):
                continue

            feedback: Optional[List[str]] = None
            if prev_crit:
                feedback = list(prev_crit.get("deterministic_violations", [])) + list(
                    prev_crit.get("critic_issues", [])
                )
                if prev_crit.get("revision_instructions"):
                    feedback.append(str(prev_crit["revision_instructions"]))

            try:
                proposal, provider, model_label = run_strategist_for_candidate(
                    candidate=cand,
                    profile=profile,
                    margin_limits=limits,
                    router=router,
                    run_id=state["run_id"],
                    revision_feedback=feedback,
                    max_pitch_words=params.max_pitch_words,
                    max_tokens=budget.token_caps["strategist"],
                )
                proposals[cid] = proposal.model_dump()
                strat_meta[cid] = {"provider": provider, "model_label": model_label}
            except NoLLMProviderError:
                emit(
                    "strategist",
                    f"Provider quota/rate limit reached before drafting {cand.name}; keeping {len(proposals)} completed offer(s) and verified discovery data.",
                )
                break

        return {
            "proposals": proposals,
            "strategist_meta": strat_meta,
            "status": "strategized",
        }

    def critic_node(state: ReachBridgeState) -> Dict[str, Any]:
        iteration = int(state.get("revision_count", 0)) + 1
        params = RunParameters.model_validate(state.get("parameters") or {})
        profile = StartupProfile.model_validate(state["startup_profile"])
        budget = _budget(state, profile=profile)
        emit("critic", f"Red-Team Critic & Anti-Slop Firewall auditing pitches (round {iteration})...")
        limits = MarginLimits.model_validate(state["margin_limits"])
        candidates = [PartnerCandidate.model_validate(c) for c in state["candidates"]]
        cand_by_id = {c.id: c for c in candidates}

        proposals = state.get("proposals", {})
        strat_meta = state.get("strategist_meta", {})
        critiques = dict(state.get("critiques", {}))
        debate_history = list(state.get("debate_history", []))

        for cid, prop_dict in proposals.items():
            prev_crit = critiques.get(cid)
            if prev_crit and prev_crit.get("passed"):
                continue

            cand = cand_by_id.get(cid)
            if not cand:
                continue
            prop = DealProposal.model_validate(prop_dict)
            meta = strat_meta.get(cid, {"provider": "", "model_label": ""})

            critique = run_critic_for_proposal(
                candidate=cand,
                proposal=prop,
                profile=profile,
                margin_limits=limits,
                router=router,
                run_id=state["run_id"],
                iteration=iteration,
                strategist_provider=meta.get("provider", ""),
                strategist_model_label=meta.get("model_label", ""),
                max_pitch_words=params.max_pitch_words,
                max_tokens=budget.token_caps["critic"],
            )
            critiques[cid] = critique.model_dump()
            debate_history.append(critique.model_dump())
            db.save_debate(state["run_id"], critique)

        # Mark any candidate still failing after final loop as needs_review / killed_critic
        updated_candidates: List[PartnerCandidate] = []
        briefs: Dict[str, Dict[str, Any]] = dict(state.get("decision_briefs") or {})
        for c in candidates:
            crit = critiques.get(c.id)
            if crit and not crit.get("passed") and iteration >= budget.max_revisions:
                c.status = "killed_critic"
                reasons = crit.get("deterministic_violations", []) + crit.get("critic_issues", [])
                c.kill_reason = "; ".join(reasons)[:300] or "Flagged by Red-Team Critic"
            elif crit and crit.get("passed"):
                c.status = "needs_review"
            if c.id in proposals:
                prop = DealProposal.model_validate(proposals[c.id])
                crit_obj = CritiqueResult.model_validate(crit) if crit else None
                briefs[c.id] = build_decision_brief(c, prop, crit_obj, limits).model_dump()
            updated_candidates.append(c)

        db.save_candidates(state["run_id"], updated_candidates)
        return {
            "candidates": [c.model_dump() for c in updated_candidates],
            "critiques": critiques,
            "decision_briefs": briefs,
            "debate_history": debate_history,
            "revision_count": iteration,
            "status": "critiqued",
        }

    def route_after_critic(state: ReachBridgeState) -> str:
        rev_count = int(state.get("revision_count", 0))
        profile = StartupProfile.model_validate(state["startup_profile"])
        budget = _budget(state, profile=profile)
        proposals = state.get("proposals", {})
        if not proposals:
            return "finalize"
        critiques = state.get("critiques", {})
        any_failed = any(not c.get("passed", False) for c in critiques.values())
        if any_failed and rev_count < budget.max_revisions:
            return "strategist"
        return "human_checkpoint"

    def human_checkpoint_node(state: ReachBridgeState) -> Dict[str, Any]:
        emit("checkpoint", "Paused at Durable Human Judgment Gate — awaiting founder trade-offs & approval.")
        params = RunParameters.model_validate(state.get("parameters") or {})
        preset_elapsed = float(state.get("elapsed_secs") or 0.0)
        elapsed_so_far = preset_elapsed if preset_elapsed > 0 else round(
            max(1.0, time.perf_counter() - float(state.get("started_perf", time.perf_counter()))),
            1,
        )
        db.update_run_status(
            state["run_id"],
            "awaiting_human",
            agent_duration_secs=elapsed_so_far,
            manual_baseline_mins=float(params.manual_baseline_mins or 0.0),
        )

        payload = {
            "run_id": state["run_id"],
            "candidates": state["candidates"],
            "proposals": state["proposals"],
            "critiques": state["critiques"],
            "decision_briefs": state.get("decision_briefs", {}),
            "debate_history": state["debate_history"],
            "margin_limits": state["margin_limits"],
        }
        # Durable LangGraph interrupt: persists state in SQLite until Command(resume=...) is called
        decisions_raw = interrupt(payload)
        decisions = validate_human_decisions(state, decisions_raw if isinstance(decisions_raw, list) else [])
        return {
            "human_decisions": [decision.model_dump() for decision in decisions],
            "elapsed_secs": elapsed_so_far,
            "status": "human_decided",
        }

    def finalize_pack_node(state: ReachBridgeState) -> Dict[str, Any]:
        run_id = state["run_id"]
        decisions = [HumanDecision.model_validate(d) for d in state.get("human_decisions", [])]
        candidates = [PartnerCandidate.model_validate(c) for c in state["candidates"]]
        profile = StartupProfile.model_validate(state.get("startup_profile") or {})
        margin_limits = MarginLimits.model_validate(state.get("margin_limits") or {})
        proposals = state.get("proposals", {})

        dec_by_id = {d.partner_id: d for d in decisions}
        critiques = state.get("critiques", {})
        for c in candidates:
            dec = dec_by_id.get(c.id)
            if not dec:
                continue
            crit = critiques.get(c.id, {})
            ai_passed = bool(crit.get("passed", True)) and c.status != "killed_critic"
            issues = list(crit.get("deterministic_violations", [])) + list(crit.get("critic_issues", []))

            if dec.decision == "override_approve" or (ai_passed and dec.decision == "reject"):
                db.save_override_log(
                    run_id=run_id,
                    partner_id=c.id,
                    partner_name=c.name,
                    ai_verdict="PASS" if ai_passed else "FLAGGED",
                    flagged_issues=issues,
                    founder_action=dec.decision,
                    rationale=dec.rationale,
                )

            if dec.decision in ("approve", "override_approve"):
                c.status = "approved"
                prop = proposals.get(c.id, {})
                utm = prop.get("utm_campaign") or f"{run_id}_{c.id}"
                partner_key = (c.feed_url or c.homepage_url or c.name).strip().lower()
                critique = critiques.get(c.id, {})
                decision_brief = (state.get("decision_briefs") or {}).get(c.id, {})
                snapshot = {
                    "snapshot_version": 1,
                    "captured_at": datetime.now(timezone.utc).isoformat(),
                    "partner": {
                        "id": c.id,
                        "name": c.name,
                        "channel_type": c.channel_type,
                        "feed_url": c.feed_url or None,
                        "homepage_url": c.homepage_url or None,
                        "submission_url": c.submission_url or None,
                        "reach": c.estimated_reach,
                        "reach_status": "recorded on candidate" if c.estimated_reach is not None else "unknown",
                    },
                    "agent_recommendation": {
                        "deal_format": prop.get("deal_format"),
                        "offer_summary": prop.get("offer_summary"),
                        "proposed_cpa_eur": prop.get("proposed_cpa_eur"),
                        "proposed_rev_share_pct": prop.get("proposed_rev_share_pct"),
                        "pitch_subject": prop.get("pitch_subject"),
                        "pitch_body": prop.get("pitch_body"),
                        "cited_episode_title": prop.get("cited_episode_title"),
                        "critic_passed": critique.get("passed"),
                        "critic_issues": list(critique.get("deterministic_violations", []))
                        + list(critique.get("critic_issues", [])),
                        "critic_model": critique.get("critic_model"),
                        "case_for": list(decision_brief.get("case_for", [])),
                        "case_against": list(decision_brief.get("case_against", [])),
                        "unverified_claims": list(decision_brief.get("unverified_claims", [])),
                    },
                    "evidence": [
                        {
                            "title": ev.title,
                            "source_url": ev.source_url,
                            "published_at": ev.published_at or None,
                            "http_status": ev.http_status or None,
                            "fetch_source": ev.fetch_source,
                            "quote": next(
                                (claim.quote for claim in c.claims if claim.source_url == ev.source_url and claim.verified),
                                ev.verified_quote if ev.quote_verified else None,
                            ),
                            "quote_verified": bool(
                                ev.quote_verified or any(
                                    claim.source_url == ev.source_url and claim.verified for claim in c.claims
                                )
                            ),
                        }
                        for ev in c.evidence_items
                    ],
                    "human_decision": dec.model_dump(),
                    "margin_limits": margin_limits.model_dump(),
                    "run_assumptions": {
                        "weekly_hours": profile.weekly_hours,
                        "ltv_eur": profile.ltv_eur,
                        "gross_margin_pct": profile.gross_margin_pct,
                        "economics_provenance": "startup profile inputs; not independently verified",
                    },
                    "outcome_policy": "Approval creates a plan only. Record outreach as pitched after sending it yourself.",
                }
                db.upsert_outcome(
                    run_id=run_id,
                    partner_id=c.id,
                    partner_name=c.name,
                    partner_key=partner_key,
                    channel_type=c.channel_type,
                    utm_campaign=utm,
                    status="approved",
                    predicted_outcome=dec.predicted_outcome,
                    predicted_signups=dec.predicted_signups,
                    notes=dec.prediction_notes,
                    experiment_snapshot=snapshot,
                )
            elif dec.decision == "reject":
                c.status = "rejected_human"
                c.kill_reason = f"Human veto: {dec.rationale}"

        db.save_candidates(run_id, candidates)
        db.save_human_decisions(run_id, decisions)
        stored_elapsed = next(
            (float(r.get("agent_duration_secs") or 0.0) for r in db.list_runs(limit=30) if r["run_id"] == run_id),
            0.0,
        )
        elapsed_total = stored_elapsed if stored_elapsed > 0 else float(state.get("elapsed_secs") or 0.0)
        if elapsed_total <= 0:
            raw_delta = time.perf_counter() - float(state.get("started_perf", time.perf_counter()))
            elapsed_total = round(max(1.0, raw_delta), 1)
        params = RunParameters.model_validate(state.get("parameters") or {})
        db.update_run_status(
            run_id,
            "completed",
            agent_duration_secs=round(elapsed_total, 1),
            manual_baseline_mins=float(params.manual_baseline_mins or 0.0),
        )

        return {
            "candidates": [c.model_dump() for c in candidates],
            "status": "completed",
        }

    builder = StateGraph(ReachBridgeState)
    builder.add_node("scout", scout_node)
    builder.add_node("filter", filter_node)
    builder.add_node("analyst", analyst_node)
    builder.add_node("strategist", strategist_node)
    builder.add_node("critic", critic_node)
    builder.add_node("human_checkpoint", human_checkpoint_node)
    builder.add_node("finalize", finalize_pack_node)

    builder.add_edge(START, "scout")
    builder.add_edge("scout", "filter")
    builder.add_edge("filter", "analyst")
    builder.add_edge("analyst", "strategist")
    builder.add_edge("strategist", "critic")
    builder.add_conditional_edges(
        "critic",
        route_after_critic,
        {"strategist": "strategist", "human_checkpoint": "human_checkpoint", "finalize": "finalize"},
    )
    builder.add_edge("human_checkpoint", "finalize")
    builder.add_edge("finalize", END)

    conn = db.connect()
    saver = SqliteSaver(conn)
    return builder.compile(checkpointer=saver)


def initial_graph_state(
    run_id: str,
    profile: StartupProfile,
    params: Optional[RunParameters] = None,
) -> ReachBridgeState:
    p = params or RunParameters()
    limits = compute_margin_limits(profile, params=p)
    return {
        "run_id": run_id,
        "startup_profile": profile.model_dump(),
        "parameters": p.model_dump(),
        "margin_limits": limits.model_dump(),
        "started_perf": time.perf_counter(),
        "elapsed_secs": 0.0,
        "raw_candidates": [],
        "candidates": [],
        "analyzed_ids": [],
        "proposals": {},
        "strategist_meta": {},
        "critiques": {},
        "debate_history": [],
        "revision_count": 0,
        "stripped_quotes_count": 0,
        "decision_briefs": {},
        "human_decisions": [],
        "status": "initialized",
    }

