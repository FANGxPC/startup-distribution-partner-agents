"""ReachBridge FastAPI Backend — Live Multi-Agent Execution, HITL Resume & Exports."""

from __future__ import annotations

import threading
import uuid
from pathlib import Path
from typing import Any, Dict, List, Optional

from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException
from fastapi.responses import FileResponse, PlainTextResponse, Response
from fastapi.staticfiles import StaticFiles
from langgraph.types import Command
from pydantic import BaseModel

from src.config import QUICK_FILL_INPUTS
from src.db import ReachBridgeDB
from src.graph import build_reachbridge_graph, initial_graph_state
from src.llm_router import FreeLLMRouter, NoLLMProviderError, list_ollama_models
from src.schemas import DealProposal, HumanDecision, PartnerCandidate, StartupProfile
from src.tools.exporters import (
    export_ai_disclosure_markdown,
    export_followup_ics,
    export_pipeline_csv,
    export_pitches_markdown,
)
from src.tools.negotiation import evaluate_partner_quote
from src.tools.profile_extractor import extract_startup_from_url

load_dotenv()

WEB_DIR = Path(__file__).resolve().parent / "web"
app = FastAPI(title="ReachBridge API", version="2.0.0")
app.mount("/static", StaticFiles(directory=str(WEB_DIR)), name="static")

db = ReachBridgeDB()

# Live progress registry for background LangGraph runs
_RUN_PROGRESS_LOCK = threading.Lock()
_RUN_PROGRESS: Dict[str, Dict[str, Any]] = {}


class ProviderCredentials(BaseModel):
    groq: str = ""
    gemini: str = ""
    mistral: str = ""
    ollama_url: str = "http://localhost:11434"


class ExtractProfileRequest(BaseModel):
    url: str
    providers: ProviderCredentials = ProviderCredentials()


class StartRunRequest(BaseModel):
    profile: StartupProfile
    providers: ProviderCredentials = ProviderCredentials()


class ResumeRequest(BaseModel):
    decisions: List[HumanDecision]
    providers: ProviderCredentials = ProviderCredentials()


class NegotiateRequest(BaseModel):
    run_id: str = "negotiation"
    profile: StartupProfile
    partner_name: str
    asked_flat_fee_eur: float
    asked_rev_share_pct: float = 0.0
    estimated_reach: int = 4000
    assumed_ctr_pct: float = 2.0
    assumed_signup_conv_pct: float = 2.5
    partner_reply_text: str = ""
    providers: ProviderCredentials = ProviderCredentials()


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
            "mistral": creds.mistral,
        },
        ollama_url=creds.ollama_url,
    )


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
    return {
        "run_id": effective_run_id,
        "thread_id": thread_id,
        "state": values,
        "usage": usage,
        "run_meta": run_meta,
    }


@app.get("/")
def serve_index() -> FileResponse:
    return FileResponse(str(WEB_DIR / "index.html"))


@app.get("/api/bootstrap")
def bootstrap() -> Dict[str, Any]:
    creds = ProviderCredentials()
    router = _make_router(creds)
    avail = router.available_providers()
    ollama_models = list_ollama_models(creds.ollama_url)
    return {
        "presets": QUICK_FILL_INPUTS,
        "available_providers": avail,
        "ollama_models": ollama_models,
        "past_runs": db.list_runs(limit=20),
        "outcomes": db.list_outcomes(),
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
    if not router.available_providers():
        raise HTTPException(
            status_code=400,
            detail="No free LLM provider is configured or reachable. Add a free Groq/Gemini/Mistral key or ensure Ollama is running.",
        )

    run_id = f"run_{uuid.uuid4().hex[:8]}"
    thread_id = f"thread_{uuid.uuid4().hex[:10]}"
    db.save_run_start(run_id, thread_id, req.profile)

    with _RUN_PROGRESS_LOCK:
        _RUN_PROGRESS[run_id] = {
            "stage": "init",
            "status": "running",
            "thread_id": thread_id,
            "logs": [{"stage": "init", "message": f"Initialized mission for {req.profile.name}"}],
            "error": "",
        }

    def worker() -> None:
        def on_progress(stage: str, msg: str) -> None:
            _set_progress(run_id, stage, msg, status="running")

        try:
            graph = build_reachbridge_graph(db, router, progress_cb=on_progress)
            init_state = initial_graph_state(run_id, req.profile)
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
        payload["live_partial"] = {
            "candidates": db.list_candidates_for_run(run_id),
            "debates": db.list_debates_for_run(run_id),
            "usage": db.get_run_usage_summary(run_id),
        }
    return payload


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
    return _load_thread_payload(thread_id, run_id, router)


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
    if fmt == "ics":
        ics_bytes = export_followup_ics(approved)
        return Response(
            content=ics_bytes,
            media_type="text/calendar",
            headers={"Content-Disposition": f'attachment; filename="{slug}_followups.ics"'},
        )
    raise HTTPException(status_code=400, detail="Unsupported export format")

