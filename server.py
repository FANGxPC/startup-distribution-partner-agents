"""ReachBridge FastAPI Backend — Live Multi-Agent Execution, HITL Resume & Exports."""

from __future__ import annotations

import json
import threading
import time
import uuid
from pathlib import Path
from typing import Any, Dict, Generator, List, Optional

from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException
from fastapi.responses import FileResponse, PlainTextResponse, Response, StreamingResponse
from fastapi.staticfiles import StaticFiles
from langgraph.types import Command
from pydantic import BaseModel

from src.config import PARAMETER_DOCS, QUICK_FILL_INPUTS
from src.db import ReachBridgeDB
from src.graph import build_reachbridge_graph, initial_graph_state
from src.llm_router import FreeLLMRouter, NoLLMProviderError, list_ollama_models
from src.schemas import CritiqueResult, DealProposal, HumanDecision, MarginLimits, PartnerCandidate, RunParameters, StartupProfile
from src.tools.deterministic import build_decision_brief
from src.tools.exporters import (
    export_ai_disclosure_markdown,
    export_pipeline_csv,
    export_pitches_markdown,
)
from src.tools.negotiation import evaluate_partner_quote
from src.tools.profile_extractor import extract_startup_from_url

load_dotenv()

FRONTEND_DIST = Path(__file__).resolve().parent / "frontend" / "dist"
DEMO_SNAPSHOT_PATH = Path(__file__).resolve().parent / "data" / "demo_snapshot.json"
app = FastAPI(title="ReachBridge API", version="2.1.0")
if (FRONTEND_DIST / "assets").exists():
    app.mount("/assets", StaticFiles(directory=str(FRONTEND_DIST / "assets")), name="assets")

db = ReachBridgeDB()

# Live progress registry for background LangGraph runs
_RUN_PROGRESS_LOCK = threading.Lock()
_RUN_PROGRESS: Dict[str, Dict[str, Any]] = {}


class ProviderCredentials(BaseModel):
    groq: str = ""
    gemini: str = ""
    openrouter: str = ""
    huggingface: str = ""
    ollama_url: str = "http://localhost:11434"
    use_local_ollama: bool = True
    allow_zero_key_fallback: bool = True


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


class NegotiateRequest(BaseModel):
    run_id: str = "negotiation"
    profile: StartupProfile
    partner_name: str
    asked_flat_fee_eur: float
    asked_rev_share_pct: float = 0.0
    estimated_reach: Optional[int] = None
    assumed_ctr_pct: float = 2.0
    assumed_signup_conv_pct: float = 2.5
    partner_reply_text: str = ""
    providers: ProviderCredentials = ProviderCredentials()
    parameters: RunParameters = RunParameters()


class OutcomeRequest(BaseModel):
    run_id: str
    partner_id: str
    partner_name: str
    partner_key: str
    channel_type: str
    utm_campaign: str
    status: str
    signups_driven: int = 0
    notes: str = ""


class TesterRequest(BaseModel):
    tester_label: str
    startup_tested: str
    manual_mins: float
    agent_mins: float
    completed_unassisted: bool = True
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
        allow_deterministic_fallback=creds.allow_zero_key_fallback,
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
        "usage": usage,
        "run_meta": run_meta,
        "competitor_matrix": comp_matrix,
        "override_logs": db.list_override_logs(limit=50),
    }


def _seed_demo_snapshot(target_db: ReachBridgeDB, snapshot_path: Path = DEMO_SNAPSHOT_PATH) -> Optional[str]:
    """Hydrate one verified real-feed Cal.com snapshot into an empty SQLite DB on cold start."""
    if target_db.list_runs(limit=1) or not snapshot_path.exists():
        return None
    try:
        payload = json.loads(snapshot_path.read_text(encoding="utf-8"))
        run_id = str(payload["run_id"])
        thread_id = str(payload["thread_id"])
        state_vals = dict(payload["state"])
        state_vals["elapsed_secs"] = float(payload.get("agent_duration_secs", 0.0))
        profile = StartupProfile.model_validate(state_vals["startup_profile"])
        target_db.save_run_start(run_id, thread_id, profile)
        target_db.update_run_status(
            run_id,
            status="awaiting_human",
            agent_duration_secs=float(payload.get("agent_duration_secs", 0.0)),
            manual_baseline_mins=float(payload.get("manual_baseline_mins", 390.0)),
        )
        cands = [PartnerCandidate.model_validate(c) for c in state_vals.get("candidates", [])]
        if cands:
            target_db.save_candidates(run_id, cands)
        for d in state_vals.get("debate_history", []):
            target_db.save_debate(run_id, CritiqueResult.model_validate(d))
        for u in payload.get("usage_logs", []):
            from src.schemas import LLMUsageRecord

            target_db.log_llm_usage(run_id, LLMUsageRecord.model_validate(u))

        router = _make_router(ProviderCredentials(use_local_ollama=False, allow_zero_key_fallback=True))
        graph = build_reachbridge_graph(target_db, router)
        cfg = {"configurable": {"thread_id": thread_id}}
        graph.update_state(cfg, state_vals, as_node="critic")
        for _ in graph.stream(None, cfg):
            pass
        return thread_id
    except Exception:
        return None


_seed_demo_snapshot(db)


@app.get("/api/health")
def healthcheck() -> Dict[str, Any]:
    return {
        "status": "ok",
        "version": app.version,
        "frontend_built": (FRONTEND_DIST / "index.html").exists(),
        "demo_snapshot_available": DEMO_SNAPSHOT_PATH.exists(),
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
    runs = db.list_runs(limit=20)
    demo_thread_id = next(
        (str(r["thread_id"]) for r in runs if str(r.get("run_id", "")).startswith("run_calcom_demo")),
        str(runs[0]["thread_id"]) if runs else "",
    )
    return {
        "presets": QUICK_FILL_INPUTS,
        "parameter_docs": PARAMETER_DOCS,
        "default_parameters": RunParameters().model_dump(),
        "available_providers": avail,
        "ollama_models": ollama_models,
        "past_runs": runs,
        "demo_thread_id": demo_thread_id,
        "outcomes": db.list_outcomes(),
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


@app.post("/api/runs/start")
def start_run(req: StartRunRequest) -> Dict[str, Any]:
    router = _make_router(req.providers)
    avail = router.available_providers()
    if not avail and not req.providers.allow_zero_key_fallback:
        raise HTTPException(
            status_code=400,
            detail="No free LLM provider is configured or reachable. Enable Zero-Key Extractive Mode or add a free API key.",
        )

    run_id = f"run_{uuid.uuid4().hex[:8]}"
    thread_id = f"thread_{uuid.uuid4().hex[:10]}"
    db.save_run_start(run_id, thread_id, req.profile)

    mode_msg = (
        f"Initialized mission for {req.profile.name} using {', '.join(avail)}"
        if avail
        else f"Initialized mission for {req.profile.name} in Zero-Key Extractive NLP Mode (live feeds + deterministic BM25)"
    )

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
            result = graph.invoke(init_state, {"configurable": {"thread_id": thread_id}})
            cands = result.get("candidates", [])
            active_n = sum(
                1
                for c in cands
                if c.get("status") not in ("killed_inactive", "killed_unreachable", "killed_critic")
            )
            _set_progress(
                run_id,
                "checkpoint",
                f"Ready at Human Judgment Gate ({active_n} viable / {len(cands)} total channels).",
                status="awaiting_human",
            )
        except NoLLMProviderError as exc:
            db.update_run_status(run_id, "failed_no_provider")
            _set_progress(run_id, "error", str(exc), status="failed", error=str(exc))
        except Exception as exc:
            db.update_run_status(run_id, "failed")
            _set_progress(run_id, "error", f"{type(exc).__name__}: {exc}", status="failed", error=str(exc))

    threading.Thread(target=worker, daemon=True).start()
    return {"run_id": run_id, "thread_id": thread_id}


@app.get("/api/runs/{run_id}/status")
def get_run_status(run_id: str) -> Dict[str, Any]:
    with _RUN_PROGRESS_LOCK:
        prog = dict(_RUN_PROGRESS.get(run_id, {}))

    if not prog:
        run_row = next((r for r in db.list_runs(limit=30) if r["run_id"] == run_id), None)
        if not run_row:
            raise HTTPException(status_code=404, detail="Run not found")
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
        for _ in range(180):
            payload = get_run_status(run_id)
            serialized = json.dumps(payload)
            if serialized != last_sent:
                yield f"data: {serialized}\n\n"
                last_sent = serialized
            status = payload.get("progress", {}).get("status", "")
            if status in ("awaiting_human", "completed", "failed"):
                break
            time.sleep(0.8)

    return StreamingResponse(event_gen(), media_type="text/event-stream")


@app.get("/api/threads/{thread_id}")
def get_thread(thread_id: str) -> Dict[str, Any]:
    router = _make_router(ProviderCredentials())
    payload = _load_thread_payload(thread_id, "", router)
    if not payload["state"]:
        raise HTTPException(status_code=404, detail="Thread state not found")
    return payload


@app.post("/api/threads/{thread_id}/resume")
def resume_thread(thread_id: str, req: ResumeRequest) -> Dict[str, Any]:
    router = _make_router(req.providers)
    current = _load_thread_payload(thread_id, "", router)
    if not current["state"]:
        raise HTTPException(status_code=404, detail="Thread state not found")

    profile = StartupProfile.model_validate(current["state"]["startup_profile"])
    total_mins = sum(d.allocated_minutes for d in req.decisions if d.decision != "reject")
    budget_mins = int(profile.weekly_hours * 60)
    if total_mins > budget_mins:
        raise HTTPException(
            status_code=400,
            detail=f"Weekly focus cap exceeded: selected partners require {total_mins} mins > {budget_mins} min budget.",
        )

    graph = build_reachbridge_graph(db, router)
    graph.invoke(
        Command(resume=[d.model_dump() for d in req.decisions]),
        {"configurable": {"thread_id": thread_id}},
    )
    run_id = current["run_id"]
    if run_id:
        _set_progress(run_id, "completed", "Human decisions locked. Partner pack ready!", status="completed")
    payload = _load_thread_payload(thread_id, run_id, router)
    payload["outcomes"] = db.list_outcomes()
    return payload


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
    )
    return {"ok": True, "outcomes": db.list_outcomes()}


@app.post("/api/testers")
def save_tester(req: TesterRequest) -> Dict[str, Any]:
    db.save_tester_log(
        tester_label=req.tester_label,
        startup_tested=req.startup_tested,
        manual_mins=req.manual_mins,
        agent_mins=req.agent_mins,
        completed_unassisted=req.completed_unassisted,
        feedback=req.feedback,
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
    raise HTTPException(status_code=400, detail="Unsupported export format")

