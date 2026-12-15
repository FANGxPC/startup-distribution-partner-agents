"""ReachBridge FastAPI Backend — Live Multi-Agent Execution, HITL Resume & Exports."""

from __future__ import annotations

import json
import threading
import time
import uuid
from pathlib import Path
from typing import Any, Dict, Generator, List, Literal, Optional

from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException
from fastapi.responses import FileResponse, PlainTextResponse, Response, StreamingResponse
from fastapi.staticfiles import StaticFiles
from langgraph.types import Command
from pydantic import BaseModel, Field, ValidationError

from src.config import PARAMETER_DOCS
from src.db import ReachBridgeDB
from src.graph import build_reachbridge_graph, initial_graph_state
from src.llm_router import FreeLLMRouter, NoLLMProviderError, list_ollama_models
from src.schemas import CritiqueResult, DealProposal, HumanDecision, HumanDecisionDraft, MarginLimits, PartnerCandidate, RunParameters, StartupProfile
from src.tools.deterministic import build_decision_brief
from src.tools.human_gate import HumanGateError, validate_human_decisions
from src.tools.exporters import (
    export_ai_disclosure_markdown,
    export_followups_ics,
    export_pipeline_csv,
    export_pitches_markdown,
)
from src.tools.negotiation import evaluate_partner_quote
from src.tools.profile_extractor import extract_startup_from_url

load_dotenv()

FRONTEND_DIST = Path(__file__).resolve().parent / "frontend" / "dist"
app = FastAPI(title="ReachBridge API", version="2.1.0")
if (FRONTEND_DIST / "assets").exists():
    app.mount("/assets", StaticFiles(directory=str(FRONTEND_DIST / "assets")), name="assets")

db = ReachBridgeDB()

# Live progress registry for background LangGraph runs
_RUN_PROGRESS_LOCK = threading.Lock()
_RUN_PROGRESS: Dict[str, Dict[str, Any]] = {}
_THREAD_RESUME_LOCKS_LOCK = threading.Lock()
_THREAD_RESUME_LOCKS: Dict[str, threading.Lock] = {}


def _thread_resume_lock(thread_id: str) -> threading.Lock:
    with _THREAD_RESUME_LOCKS_LOCK:
        return _THREAD_RESUME_LOCKS.setdefault(thread_id, threading.Lock())


class ProviderCredentials(BaseModel):
    groq: str = ""
    gemini: str = ""
    openrouter: str = ""
    huggingface: str = ""
    ollama_url: str = "http://localhost:11434"
    use_local_ollama: bool = True


class ExtractProfileRequest(BaseModel):
    url: str
    providers: ProviderCredentials = ProviderCredentials()


class StartRunRequest(BaseModel):
    profile: StartupProfile
    providers: ProviderCredentials = ProviderCredentials()
    parameters: RunParameters = RunParameters()


class ResumeRequest(BaseModel):
    decisions: List[HumanDecision]
    providers: ProviderCredentials = ProviderCredentials()


class HumanDecisionDraftsRequest(BaseModel):
    drafts: Dict[str, Dict[str, Any]]


class NegotiateRequest(BaseModel):
    run_id: str = "negotiation"
    profile: StartupProfile
    partner_name: str
    asked_flat_fee_eur: float
    asked_rev_share_pct: float
    estimated_reach: Optional[int] = None
    assumed_ctr_pct: Optional[float] = None
    assumed_signup_conv_pct: Optional[float] = None
    partner_reply_text: str = ""
    providers: ProviderCredentials = ProviderCredentials()
    parameters: RunParameters = RunParameters()


class OutcomeActuals(BaseModel):
    actual_outreach_minutes: Optional[float] = Field(default=None, ge=0, le=10080)
    actual_spend_eur: Optional[float] = Field(default=None, ge=0)
    actual_signups: Optional[int] = Field(default=None, ge=0)
    actual_clicks: Optional[int] = Field(default=None, ge=0)
    actual_impressions: Optional[int] = Field(default=None, ge=0)


class OutcomeRequest(BaseModel):
    run_id: str
    partner_id: str
    partner_name: str
    partner_key: str
    channel_type: str
    utm_campaign: str
    status: Literal["approved", "pitched", "replied", "published", "declined"] = "approved"
    signups_driven: Optional[int] = Field(default=None, ge=0)
    actuals: Optional[OutcomeActuals] = None
    notes: str = ""


class TesterRequest(BaseModel):
    tester_label: str
    startup_tested: str
    manual_mins: float = Field(gt=0, le=10080)
    agent_mins: float = Field(gt=0, le=10080)
    completed_unassisted: bool = False
    manual_completed: Optional[bool] = None
    reachbridge_completed: Optional[bool] = None
    help_received: Optional[bool] = None
    confidence_score: Optional[int] = Field(default=None, ge=1, le=5)
    unsupported_claim_found: Optional[bool] = None
    feedback: str = ""


def _make_router(creds: ProviderCredentials) -> FreeLLMRouter:
    return FreeLLMRouter(
        db=db,
        api_keys={
            "groq": creds.groq,
            "gemini": creds.gemini,
            "openrouter": creds.openrouter,
            "huggingface": creds.huggingface,
        },
        ollama_url=creds.ollama_url if creds.use_local_ollama else "",
        check_local_ollama=creds.use_local_ollama,
    )


def compute_competitor_matrix(candidates: List[Dict[str, Any]], competitors: List[str]) -> Dict[str, Dict[str, int]]:
    """Compute real observed distribution channel breakdown per competitor from fetched feeds."""
    matrix: Dict[str, Dict[str, int]] = {
        c: {"podcast": 0, "newsletter": 0, "total": 0}
        for c in competitors
    }
    for cand in candidates:
        ctype = cand.get("channel_type", "")
        overlaps = cand.get("competitor_overlap") or []
        for comp in overlaps:
            if comp in matrix and ctype in matrix[comp]:
                matrix[comp][ctype] += 1
                matrix[comp]["total"] += 1
    return matrix


def _set_progress(run_id: str, stage: str, message: str, status: str = "running", error: str = "") -> None:
    with _RUN_PROGRESS_LOCK:
        entry = _RUN_PROGRESS.setdefault(
            run_id,
            {"stage": stage, "status": status, "logs": [], "error": "", "thread_id": ""},
        )
        entry["stage"] = stage
        entry["status"] = status
        if error:
            entry["error"] = error
        if message:
            entry["logs"].append({"stage": stage, "message": message})


def _load_thread_payload(thread_id: str, run_id: str, router: FreeLLMRouter) -> Dict[str, Any]:
    graph = build_reachbridge_graph(db, router)
    snap = graph.get_state({"configurable": {"thread_id": thread_id}})
    values = dict(snap.values) if snap and snap.values else {}
    effective_run_id = values.get("run_id") or run_id
    usage = db.get_run_usage_summary(effective_run_id) if effective_run_id else {}
    run_meta = next((r for r in db.list_runs(limit=30) if r["thread_id"] == thread_id), {})
    comps = values.get("startup_profile", {}).get("competitors", [])
    comp_matrix = compute_competitor_matrix(values.get("candidates", []), comps)
    # Compute decision briefs if not already persisted in state
    briefs = dict(values.get("decision_briefs") or {})
    if not briefs and values.get("proposals") and values.get("margin_limits"):
        limits = MarginLimits.model_validate(values["margin_limits"])
        cands = {c["id"]: PartnerCandidate.model_validate(c) for c in values.get("candidates", [])}
        crits = values.get("critiques") or {}
        for cid, p_dict in values.get("proposals", {}).items():
            cand = cands.get(cid)
            if not cand:
                continue
            crit = CritiqueResult.model_validate(crits[cid]) if cid in crits else None
            briefs[cid] = build_decision_brief(
                cand, DealProposal.model_validate(p_dict), crit, limits
            ).model_dump()
        values["decision_briefs"] = briefs

    return {
        "run_id": effective_run_id,
        "thread_id": thread_id,
        "state": values,
        "human_gate_pending": bool(snap and "human_checkpoint" in (getattr(snap, "next", ()) or ())),
        "decision_drafts": db.get_human_decision_drafts(thread_id),
        "usage": usage,
        "run_meta": run_meta,
        "competitor_matrix": comp_matrix,
        "override_logs": db.list_override_logs(limit=50),
    }


@app.get("/api/health")
def healthcheck() -> Dict[str, Any]:
    return {
        "status": "ok",
        "version": app.version,
        "frontend_built": (FRONTEND_DIST / "index.html").exists(),
    }


@app.get("/")
def serve_index() -> FileResponse:
    dist_idx = FRONTEND_DIST / "index.html"
    if dist_idx.exists():
        return FileResponse(str(dist_idx))
    raise HTTPException(status_code=503, detail="Frontend bundle not built. Run 'npm run build' inside frontend/.")


@app.get("/api/bootstrap")
def bootstrap() -> Dict[str, Any]:
    creds = ProviderCredentials()
    router = _make_router(creds)
    avail = router.available_providers()
    ollama_models = list_ollama_models(creds.ollama_url)
    runs = [
        run
        for run in db.list_runs(limit=50)
        if not str(run.get("run_id", "")).startswith("run_calcom_demo")
    ][:20]
    return {
        "parameter_docs": PARAMETER_DOCS,
        "default_parameters": RunParameters().model_dump(),
        "available_providers": avail,
        "ollama_models": ollama_models,
        "past_runs": runs,
        "resume_thread_id": str(runs[0]["thread_id"]) if runs else "",
        "outcomes": db.list_outcomes(),
        "channel_learning": list(db.get_channel_learning_stats().values()),
        "override_logs": db.list_override_logs(limit=50),
        "tester_logs": db.list_tester_logs(),
    }


@app.post("/api/providers/check")
def check_providers(creds: ProviderCredentials) -> Dict[str, Any]:
    router = _make_router(creds)
    avail = router.available_providers()
    ollama_models = list_ollama_models(creds.ollama_url)
    return {
        "available_providers": avail,
        "ollama_models": ollama_models,
    }


@app.post("/api/extract-profile")
def extract_profile(req: ExtractProfileRequest) -> Dict[str, Any]:
    router = _make_router(req.providers)
    try:
        return extract_startup_from_url(req.url, db, router=router)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))


def _start_background_worker(target: Any) -> None:
    threading.Thread(target=target, daemon=True).start()


@app.post("/api/runs/start")
def start_run(req: StartRunRequest) -> Dict[str, Any]:
    router = _make_router(req.providers)
    avail = router.available_providers()

    run_id = f"run_{uuid.uuid4().hex[:8]}"
    thread_id = f"thread_{uuid.uuid4().hex[:10]}"
    db.save_run_start(run_id, thread_id, req.profile)

    if not avail:
        mode_msg = (
            f"Initialized discovery-only scan for {req.profile.name} (0 APIs connected — "
            "running live public feeds and 0-token verification only; no AI offers drafted)."
        )
    else:
        compact = router.is_compact_mode(req.parameters.quota_mode)
        mode_label = (
            "minimal single-API quota-saver mode (1 top channel)"
            if compact
            else "balanced partial-API mode"
            if len(avail) == 2 and req.parameters.quota_mode == "auto"
            else "full multi-agent mode"
        )
        mode_msg = f"Initialized mission for {req.profile.name} using {', '.join(avail)} ({mode_label})"

    with _RUN_PROGRESS_LOCK:
        _RUN_PROGRESS[run_id] = {
            "stage": "init",
            "status": "running",
            "thread_id": thread_id,
            "logs": [{"stage": "init", "message": mode_msg}],
            "error": "",
        }

    def worker() -> None:
        def on_progress(stage: str, msg: str) -> None:
            _set_progress(run_id, stage, msg, status="running")

        try:
            graph = build_reachbridge_graph(db, router, progress_cb=on_progress)
            init_state = initial_graph_state(run_id, req.profile, params=req.parameters)
            cfg = {"configurable": {"thread_id": thread_id}}
            result = graph.invoke(init_state, cfg)
            snap = graph.get_state(cfg)
            cands = result.get("candidates", [])
            active_n = sum(
                1
                for c in cands
                if c.get("status") not in ("killed_inactive", "killed_unreachable", "killed_critic")
            )
            at_human_gate = bool(snap and "human_checkpoint" in (getattr(snap, "next", ()) or ()))
            if at_human_gate:
                _set_progress(
                    run_id,
                    "checkpoint",
                    f"Ready at Human Judgment Gate ({active_n} viable / {len(cands)} total channels).",
                    status="awaiting_human",
                )
            else:
                _set_progress(
                    run_id,
                    "completed",
                    f"Live discovery complete ({active_n} viable / {len(cands)} total channels; no AI offers drafted).",
                    status="completed",
                )
        except NoLLMProviderError as exc:
            db.update_run_status(run_id, "failed_no_provider")
            _set_progress(run_id, "error", str(exc), status="failed", error=str(exc))
        except Exception as exc:
            db.update_run_status(run_id, "failed")
            _set_progress(run_id, "error", f"{type(exc).__name__}: {exc}", status="failed", error=str(exc))

    _start_background_worker(worker)
    return {"run_id": run_id, "thread_id": thread_id}


@app.get("/api/runs/{run_id}/status")
def get_run_status(run_id: str) -> Dict[str, Any]:
    with _RUN_PROGRESS_LOCK:
        prog = dict(_RUN_PROGRESS.get(run_id, {}))

    if not prog:
        run_row = next((r for r in db.list_runs(limit=30) if r["run_id"] == run_id), None)
        if not run_row:
            raise HTTPException(status_code=404, detail="Run not found")
        if run_row["status"] == "running":
            db.update_run_status(run_id, "failed")
            prog = {
                "stage": "error",
                "status": "failed",
                "thread_id": run_row["thread_id"],
                "logs": [],
                "error": "Previous scan ended before completion. Start a new scan.",
            }
        else:
            prog = {"stage": run_row["status"], "status": run_row["status"], "thread_id": run_row["thread_id"], "logs": [], "error": ""}

    payload: Dict[str, Any] = {"run_id": run_id, "progress": prog}
    if prog.get("status") in ("awaiting_human", "completed") and prog.get("thread_id"):
        router = _make_router(ProviderCredentials())
        payload["data"] = _load_thread_payload(prog["thread_id"], run_id, router)
    elif prog.get("status") == "running":
        # Stream real intermediate candidates, debates & usage live while agents are still executing
        live_cands = db.list_candidates_for_run(run_id)
        payload["live_partial"] = {
            "candidates": live_cands,
            "debates": db.list_debates_for_run(run_id),
            "usage": db.get_run_usage_summary(run_id),
        }
    return payload


@app.get("/api/runs/{run_id}/stream")
def stream_run_status(run_id: str) -> StreamingResponse:
    """Server-Sent Events stream pushing live LangGraph progress & intermediate candidates."""

    def event_gen() -> Generator[str, None, None]:
        last_sent = ""
        for tick in range(900):
            payload = get_run_status(run_id)
            serialized = json.dumps(payload)
            if serialized != last_sent:
                yield f"data: {serialized}\n\n"
                last_sent = serialized
            elif tick > 0 and tick % 20 == 0:
                yield ": keepalive\n\n"
            status = payload.get("progress", {}).get("status", "")
            if status in ("awaiting_human", "completed", "failed", "failed_no_provider"):
                return
            time.sleep(0.8)
        final_payload = get_run_status(run_id)
        yield f"data: {json.dumps(final_payload)}\n\n"

    return StreamingResponse(event_gen(), media_type="text/event-stream")


@app.get("/api/threads/{thread_id}")
def get_thread(thread_id: str) -> Dict[str, Any]:
    router = _make_router(ProviderCredentials())
    payload = _load_thread_payload(thread_id, "", router)
    if not payload["state"]:
        raise HTTPException(status_code=404, detail="Thread state not found")
    return payload


@app.put("/api/threads/{thread_id}/decision-drafts")
@app.post("/api/threads/{thread_id}/decision-drafts")
def save_decision_drafts(thread_id: str, req: HumanDecisionDraftsRequest) -> Dict[str, Any]:
    with _thread_resume_lock(thread_id):
        current = _load_thread_payload(thread_id, "", _make_router(ProviderCredentials()))
        if not current["state"]:
            raise HTTPException(status_code=404, detail="Thread state not found")
        if not current["human_gate_pending"]:
            raise HTTPException(status_code=409, detail="This founder review is no longer awaiting decisions.")

        expected_ids = set((current["state"].get("proposals") or {}).keys())
        if set(req.drafts) != expected_ids:
            raise HTTPException(status_code=422, detail="Drafts must include exactly the partners in this review queue.")

        validated_drafts: Dict[str, Dict[str, Any]] = {}
        try:
            for partner_id, raw_draft in req.drafts.items():
                payload = dict(raw_draft)
                submitted_partner_id = payload.get("partner_id")
                if submitted_partner_id and submitted_partner_id != partner_id:
                    raise HTTPException(
                        status_code=422,
                        detail="A draft partner ID does not match its review queue entry.",
                    )
                if payload.get("decision") == "":
                    payload["decision"] = None
                payload["partner_id"] = partner_id
                validated_drafts[partner_id] = HumanDecisionDraft.model_validate(payload).model_dump(mode="json")
        except HTTPException:
            raise
        except ValidationError as exc:
            raise HTTPException(status_code=422, detail=f"Unable to save review progress: {exc.errors()[0]['msg']}") from exc

        db.save_human_decision_drafts(thread_id, current["run_id"], validated_drafts)
        return {"ok": True, "saved": len(validated_drafts)}


@app.post("/api/threads/{thread_id}/resume")
def resume_thread(thread_id: str, req: ResumeRequest) -> Dict[str, Any]:
    with _thread_resume_lock(thread_id):
        router = _make_router(req.providers)
        current = _load_thread_payload(thread_id, "", router)
        if not current["state"]:
            raise HTTPException(status_code=404, detail="Thread state not found")
        if not current["human_gate_pending"]:
            raise HTTPException(status_code=409, detail="This founder review is not awaiting decisions or was already committed.")

        try:
            decisions = validate_human_decisions(current["state"], req.decisions)
        except HumanGateError as exc:
            raise HTTPException(status_code=422, detail=str(exc)) from exc

        claim_token = uuid.uuid4().hex
        if not db.claim_human_gate_resume(thread_id, claim_token):
            raise HTTPException(status_code=409, detail="Another request is already committing this founder review.")
        try:
            graph = build_reachbridge_graph(db, router)
            graph.invoke(
                Command(resume=[d.model_dump() for d in decisions]),
                {"configurable": {"thread_id": thread_id}},
            )
            run_id = current["run_id"]
            db.delete_human_decision_drafts(thread_id)
            if run_id:
                _set_progress(run_id, "completed", "Human decisions locked. Partner pack ready!", status="completed")
            payload = _load_thread_payload(thread_id, run_id, router)
            payload["outcomes"] = db.list_outcomes()
            return payload
        finally:
            db.release_human_gate_resume(thread_id, claim_token)


@app.post("/api/negotiate")
def negotiate(req: NegotiateRequest) -> Dict[str, Any]:
    router = _make_router(req.providers)
    res = evaluate_partner_quote(
        partner_name=req.partner_name,
        asked_flat_fee_eur=req.asked_flat_fee_eur,
        asked_rev_share_pct=req.asked_rev_share_pct,
        estimated_reach=req.estimated_reach,
        assumed_ctr_pct=req.assumed_ctr_pct,
        assumed_signup_conv_pct=req.assumed_signup_conv_pct,
        profile=req.profile,
        partner_reply_text=req.partner_reply_text,
        router=router if router.available_providers() else None,
        run_id=req.run_id,
        params=req.parameters,
    )
    return res.model_dump()


@app.post("/api/outcomes")
def save_outcome(req: OutcomeRequest) -> Dict[str, Any]:
    db.upsert_outcome(
        run_id=req.run_id,
        partner_id=req.partner_id,
        partner_name=req.partner_name,
        partner_key=req.partner_key,
        channel_type=req.channel_type,
        utm_campaign=req.utm_campaign,
        status=req.status,
        signups_driven=req.signups_driven,
        notes=req.notes,
        actuals=req.actuals.model_dump() if req.actuals is not None else None,
    )
    return {
        "ok": True,
        "outcomes": db.list_outcomes(),
        "channel_learning": list(db.get_channel_learning_stats().values()),
    }


@app.post("/api/testers")
def save_tester(req: TesterRequest) -> Dict[str, Any]:
    paired_fields = (req.manual_completed, req.reachbridge_completed, req.help_received)
    if any(value is not None for value in paired_fields) and any(value is None for value in paired_fields):
        raise HTTPException(
            status_code=422,
            detail="Record completion and help status for both task conditions.",
        )
    paired_unassisted = (
        req.manual_completed is True
        and req.reachbridge_completed is True
        and req.help_received is False
    )
    # Preserve compatibility with old clients, but new paired submissions are
    # judged only from the explicit condition fields above.
    completed_unassisted = (
        paired_unassisted
        if any(value is not None for value in paired_fields)
        else req.completed_unassisted
    )
    db.save_tester_log(
        tester_label=req.tester_label,
        startup_tested=req.startup_tested,
        manual_mins=req.manual_mins,
        agent_mins=req.agent_mins,
        completed_unassisted=completed_unassisted,
        feedback=req.feedback,
        manual_completed=req.manual_completed,
        reachbridge_completed=req.reachbridge_completed,
        help_received=req.help_received,
        confidence_score=req.confidence_score,
        unsupported_claim_found=req.unsupported_claim_found,
    )
    return {"ok": True, "tester_logs": db.list_tester_logs()}


@app.get("/api/threads/{thread_id}/export/{fmt}")
def export_pack(thread_id: str, fmt: str) -> Response:
    router = _make_router(ProviderCredentials())
    payload = _load_thread_payload(thread_id, "", router)
    state = payload.get("state", {})
    if not state:
        raise HTTPException(status_code=404, detail="Thread not found")

    if fmt == "disclosure":
        md = export_ai_disclosure_markdown(payload["usage"])
        return PlainTextResponse(
            md,
            media_type="text/markdown",
            headers={"Content-Disposition": 'attachment; filename="AI_Disclosure_Statement.md"'},
        )

    profile = StartupProfile.model_validate(state["startup_profile"])
    candidates = {c["id"]: PartnerCandidate.model_validate(c) for c in state.get("candidates", [])}
    proposals = {k: DealProposal.model_validate(v) for k, v in state.get("proposals", {}).items()}
    decisions = [HumanDecision.model_validate(d) for d in state.get("human_decisions", [])]

    approved = [
        (candidates[d.partner_id], proposals[d.partner_id], d)
        for d in decisions
        if d.decision in ("approve", "override_approve") and d.partner_id in candidates and d.partner_id in proposals
    ]
    if not approved:
        raise HTTPException(status_code=400, detail="No approved partners found for this thread yet.")

    slug = profile.name.lower().replace(" ", "_")
    if fmt == "md":
        content = export_pitches_markdown(profile, approved)
        return PlainTextResponse(
            content,
            media_type="text/markdown",
            headers={"Content-Disposition": f'attachment; filename="{slug}_reachbridge_pack.md"'},
        )
    if fmt == "csv":
        content = export_pipeline_csv(profile, approved)
        return PlainTextResponse(
            content,
            media_type="text/csv",
            headers={"Content-Disposition": f'attachment; filename="{slug}_pipeline.csv"'},
        )
    if fmt == "ics":
        content = export_followups_ics(profile, approved)
        return Response(
            content,
            media_type="text/calendar",
            headers={"Content-Disposition": f'attachment; filename="{slug}_followups.ics"'},
        )
    raise HTTPException(status_code=400, detail="Unsupported export format")

