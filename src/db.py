"""SQLite persistence layer for real HTTP/LLM response caching, runs, evidence, debates, and memory."""

from __future__ import annotations

from datetime import datetime, timezone
import hashlib
import json
import sqlite3
import time
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

from src.config import DEFAULT_DB_PATH, HTTP_CACHE_TTL_SECONDS, LLM_CACHE_TTL_SECONDS
from src.schemas import (
    CritiqueResult,
    HumanDecision,
    LLMUsageRecord,
    PartnerCandidate,
    StartupProfile,
    utc_now_iso,
)


def sha256_text(value: str) -> str:
    return hashlib.sha256(value.encode("utf-8")).hexdigest()


class ReachBridgeDB:
    """Thread-safe SQLite manager using WAL mode."""

    def __init__(self, db_path: Optional[Path | str] = None) -> None:
        self.db_path = Path(db_path) if db_path else DEFAULT_DB_PATH
        self.db_path.parent.mkdir(parents=True, exist_ok=True)
        self._init_schema()

    def connect(self) -> sqlite3.Connection:
        conn = sqlite3.connect(str(self.db_path), check_same_thread=False)
        conn.row_factory = sqlite3.Row
        conn.execute("PRAGMA journal_mode=WAL;")
        conn.execute("PRAGMA foreign_keys=ON;")
        return conn

    def _init_schema(self) -> None:
        with self.connect() as conn:
            conn.executescript(
                """
                CREATE TABLE IF NOT EXISTS http_cache (
                    url_hash TEXT PRIMARY KEY,
                    url TEXT NOT NULL,
                    status_code INTEGER NOT NULL,
                    raw_body TEXT NOT NULL,
                    fetched_at REAL NOT NULL,
                    ttl_seconds INTEGER NOT NULL
                );

                CREATE TABLE IF NOT EXISTS llm_cache (
                    prompt_hash TEXT PRIMARY KEY,
                    provider TEXT NOT NULL,
                    model TEXT NOT NULL,
                    response_json TEXT NOT NULL,
                    prompt_tokens INTEGER NOT NULL DEFAULT 0,
                    completion_tokens INTEGER NOT NULL DEFAULT 0,
                    created_at REAL NOT NULL,
                    ttl_seconds INTEGER NOT NULL
                );

                CREATE TABLE IF NOT EXISTS runs (
                    run_id TEXT PRIMARY KEY,
                    thread_id TEXT NOT NULL,
                    startup_name TEXT NOT NULL,
                    startup_json TEXT NOT NULL,
                    status TEXT NOT NULL,
                    manual_baseline_mins REAL DEFAULT 0.0,
                    agent_duration_secs REAL DEFAULT 0.0,
                    started_at TEXT NOT NULL,
                    completed_at TEXT DEFAULT ''
                );

                CREATE TABLE IF NOT EXISTS partner_candidates (
                    id TEXT PRIMARY KEY,
                    run_id TEXT NOT NULL,
                    name TEXT NOT NULL,
                    channel_type TEXT NOT NULL,
                    feed_url TEXT DEFAULT '',
                    homepage_url TEXT DEFAULT '',
                    submission_url TEXT DEFAULT '',
                    fetch_status TEXT DEFAULT '',
                    http_status INTEGER DEFAULT 0,
                    last_published_at TEXT DEFAULT '',
                    days_inactive INTEGER,
                    leverage_score REAL DEFAULT 0.0,
                    status TEXT NOT NULL,
                    kill_reason TEXT DEFAULT '',
                    candidate_json TEXT NOT NULL
                );

                CREATE TABLE IF NOT EXISTS evidence_items (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    partner_id TEXT NOT NULL,
                    run_id TEXT NOT NULL,
                    source_url TEXT NOT NULL,
                    title TEXT NOT NULL,
                    published_at TEXT DEFAULT '',
                    raw_excerpt TEXT DEFAULT '',
                    verified_quote TEXT DEFAULT '',
                    quote_verified INTEGER DEFAULT 0,
                    competitor_mentioned TEXT DEFAULT '',
                    http_status INTEGER DEFAULT 0,
                    fetched_at TEXT DEFAULT '',
                    fetch_source TEXT DEFAULT 'live'
                );

                CREATE TABLE IF NOT EXISTS agent_debates (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    run_id TEXT NOT NULL,
                    partner_id TEXT NOT NULL,
                    iteration INTEGER NOT NULL,
                    strategist_model TEXT DEFAULT '',
                    critic_model TEXT DEFAULT '',
                    deterministic_violations_json TEXT DEFAULT '[]',
                    critic_issues_json TEXT DEFAULT '[]',
                    passed INTEGER NOT NULL,
                    created_at TEXT NOT NULL
                );

                CREATE TABLE IF NOT EXISTS human_decisions (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    run_id TEXT NOT NULL,
                    partner_id TEXT NOT NULL,
                    decision TEXT NOT NULL,
                    deal_format TEXT NOT NULL,
                    offer_type TEXT NOT NULL,
                    offer_value TEXT NOT NULL,
                    edited_pitch TEXT NOT NULL,
                    rationale TEXT NOT NULL,
                    allocated_minutes INTEGER NOT NULL,
                    decided_at TEXT NOT NULL
                );

                CREATE TABLE IF NOT EXISTS outcomes (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    run_id TEXT NOT NULL,
                    partner_id TEXT NOT NULL,
                    partner_name TEXT NOT NULL,
                    partner_key TEXT NOT NULL,
                    channel_type TEXT NOT NULL,
                    utm_campaign TEXT NOT NULL,
                    status TEXT NOT NULL DEFAULT 'pitched',
                    signups_driven INTEGER NOT NULL DEFAULT 0,
                    predicted_outcome TEXT DEFAULT '',
                    predicted_signups INTEGER DEFAULT 0,
                    notes TEXT DEFAULT '',
                    updated_at TEXT NOT NULL
                );

                CREATE TABLE IF NOT EXISTS override_logs (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    run_id TEXT NOT NULL,
                    partner_id TEXT NOT NULL,
                    partner_name TEXT NOT NULL,
                    ai_verdict TEXT NOT NULL,
                    flagged_issues_json TEXT DEFAULT '[]',
                    founder_action TEXT NOT NULL,
                    rationale TEXT NOT NULL,
                    created_at TEXT NOT NULL
                );

                CREATE TABLE IF NOT EXISTS llm_usage_logs (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    run_id TEXT NOT NULL,
                    provider TEXT NOT NULL,
                    model TEXT NOT NULL,
                    node_name TEXT NOT NULL,
                    prompt_tokens INTEGER NOT NULL DEFAULT 0,
                    completion_tokens INTEGER NOT NULL DEFAULT 0,
                    cached INTEGER NOT NULL DEFAULT 0,
                    failover_from TEXT DEFAULT '',
                    latency_ms INTEGER NOT NULL DEFAULT 0,
                    created_at TEXT NOT NULL
                );

                CREATE TABLE IF NOT EXISTS tester_logs (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    tester_label TEXT NOT NULL,
                    startup_tested TEXT NOT NULL,
                    manual_mins REAL NOT NULL,
                    agent_mins REAL NOT NULL,
                    completed_unassisted INTEGER NOT NULL,
                    feedback TEXT DEFAULT '',
                    created_at TEXT NOT NULL
                );
                """
            )
            # Safe idempotent migration for existing SQLite DBs
            cols = {r["name"] for r in conn.execute("PRAGMA table_info(evidence_items)").fetchall()}
            if "fetched_at" not in cols:
                conn.execute("ALTER TABLE evidence_items ADD COLUMN fetched_at TEXT DEFAULT ''")
            if "fetch_source" not in cols:
                conn.execute("ALTER TABLE evidence_items ADD COLUMN fetch_source TEXT DEFAULT 'live'")
            hd_cols = {r["name"] for r in conn.execute("PRAGMA table_info(human_decisions)").fetchall()}
            if "predicted_outcome" not in hd_cols:
                conn.execute("ALTER TABLE human_decisions ADD COLUMN predicted_outcome TEXT DEFAULT 'replied'")
            if "predicted_signups" not in hd_cols:
                conn.execute("ALTER TABLE human_decisions ADD COLUMN predicted_signups INTEGER DEFAULT 0")
            if "prediction_notes" not in hd_cols:
                conn.execute("ALTER TABLE human_decisions ADD COLUMN prediction_notes TEXT DEFAULT ''")
            out_cols = {r["name"] for r in conn.execute("PRAGMA table_info(outcomes)").fetchall()}
            if "predicted_outcome" not in out_cols:
                conn.execute("ALTER TABLE outcomes ADD COLUMN predicted_outcome TEXT DEFAULT ''")
            if "predicted_signups" not in out_cols:
                conn.execute("ALTER TABLE outcomes ADD COLUMN predicted_signups INTEGER DEFAULT 0")

    # --- Real HTTP response cache ---
    def get_http_cache(self, url: str) -> Optional[Tuple[int, str]]:
        res = self.get_http_cache_with_meta(url)
        if res is None:
            return None
        return res[0], res[1]

    def get_http_cache_with_meta(self, url: str) -> Optional[Tuple[int, str, str]]:
        url_hash = sha256_text(url)
        now = time.time()
        with self.connect() as conn:
            row = conn.execute(
                "SELECT status_code, raw_body, fetched_at, ttl_seconds FROM http_cache WHERE url_hash = ?",
                (url_hash,),
            ).fetchone()
            if row and (now - row["fetched_at"]) < row["ttl_seconds"]:
                iso = datetime.fromtimestamp(float(row["fetched_at"]), tz=timezone.utc).isoformat()
                return int(row["status_code"]), str(row["raw_body"]), iso
        return None

    def set_http_cache(
        self, url: str, status_code: int, raw_body: str, ttl_seconds: int = HTTP_CACHE_TTL_SECONDS
    ) -> None:
        url_hash = sha256_text(url)
        with self.connect() as conn:
            conn.execute(
                """
                INSERT OR REPLACE INTO http_cache (url_hash, url, status_code, raw_body, fetched_at, ttl_seconds)
                VALUES (?, ?, ?, ?, ?, ?)
                """,
                (url_hash, url, status_code, raw_body, time.time(), ttl_seconds),
            )

    # --- Real LLM response cache ---
    def get_llm_cache(self, prompt_key: str) -> Optional[Dict[str, Any]]:
        prompt_hash = sha256_text(prompt_key)
        now = time.time()
        with self.connect() as conn:
            row = conn.execute(
                "SELECT provider, model, response_json, prompt_tokens, completion_tokens, created_at, ttl_seconds FROM llm_cache WHERE prompt_hash = ?",
                (prompt_hash,),
            ).fetchone()
            if row and (now - row["created_at"]) < row["ttl_seconds"]:
                return {
                    "provider": row["provider"],
                    "model": row["model"],
                    "response_json": row["response_json"],
                    "prompt_tokens": int(row["prompt_tokens"]),
                    "completion_tokens": int(row["completion_tokens"]),
                }
        return None

    def set_llm_cache(
        self,
        prompt_key: str,
        provider: str,
        model: str,
        response_json: str,
        prompt_tokens: int,
        completion_tokens: int,
        ttl_seconds: int = LLM_CACHE_TTL_SECONDS,
    ) -> None:
        prompt_hash = sha256_text(prompt_key)
        with self.connect() as conn:
            conn.execute(
                """
                INSERT OR REPLACE INTO llm_cache
                (prompt_hash, provider, model, response_json, prompt_tokens, completion_tokens, created_at, ttl_seconds)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    prompt_hash,
                    provider,
                    model,
                    response_json,
                    prompt_tokens,
                    completion_tokens,
                    time.time(),
                    ttl_seconds,
                ),
            )

    # --- Runs & Stopwatch ---
    def save_run_start(self, run_id: str, thread_id: str, profile: StartupProfile) -> None:
        with self.connect() as conn:
            conn.execute(
                """
                INSERT OR REPLACE INTO runs (run_id, thread_id, startup_name, startup_json, status, started_at)
                VALUES (?, ?, ?, ?, ?, ?)
                """,
                (run_id, thread_id, profile.name, profile.model_dump_json(), "running", utc_now_iso()),
            )

    def update_run_status(
        self,
        run_id: str,
        status: str,
        agent_duration_secs: Optional[float] = None,
        manual_baseline_mins: Optional[float] = None,
    ) -> None:
        with self.connect() as conn:
            if agent_duration_secs is not None and manual_baseline_mins is not None:
                conn.execute(
                    """
                    UPDATE runs SET status = ?, agent_duration_secs = ?, manual_baseline_mins = ?, completed_at = ?
                    WHERE run_id = ?
                    """,
                    (status, agent_duration_secs, manual_baseline_mins, utc_now_iso(), run_id),
                )
            else:
                conn.execute("UPDATE runs SET status = ? WHERE run_id = ?", (status, run_id))

    def list_runs(self, limit: int = 20) -> List[Dict[str, Any]]:
        with self.connect() as conn:
            rows = conn.execute(
                "SELECT * FROM runs ORDER BY started_at DESC LIMIT ?", (limit,)
            ).fetchall()
            return [dict(r) for r in rows]

    # --- Partners & Evidence ---
    def save_candidates(self, run_id: str, candidates: List[PartnerCandidate]) -> None:
        with self.connect() as conn:
            for c in candidates:
                conn.execute(
                    """
                    INSERT OR REPLACE INTO partner_candidates
                    (id, run_id, name, channel_type, feed_url, homepage_url, submission_url,
                     fetch_status, http_status, last_published_at, days_inactive, leverage_score,
                     status, kill_reason, candidate_json)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    (
                        c.id,
                        run_id,
                        c.name,
                        c.channel_type,
                        c.feed_url,
                        c.homepage_url,
                        c.submission_url,
                        c.fetch_status,
                        c.http_status,
                        c.last_published_at,
                        c.days_inactive,
                        float(c.signal_breakdown.verified_competitor_overlap_count),
                        c.status,
                        c.kill_reason,
                        c.model_dump_json(),
                    ),
                )
                conn.execute("DELETE FROM evidence_items WHERE partner_id = ?", (c.id,))
                for ev in c.evidence_items:
                    conn.execute(
                        """
                        INSERT INTO evidence_items
                        (partner_id, run_id, source_url, title, published_at, raw_excerpt,
                         verified_quote, quote_verified, competitor_mentioned, http_status,
                         fetched_at, fetch_source)
                        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                        """,
                        (
                            c.id,
                            run_id,
                            ev.source_url,
                            ev.title,
                            ev.published_at,
                            ev.raw_excerpt,
                            ev.verified_quote,
                            1 if ev.quote_verified else 0,
                            ev.competitor_mentioned or "",
                            ev.http_status,
                            ev.fetched_at,
                            ev.fetch_source,
                        ),
                    )

    def save_debate(self, run_id: str, critique: CritiqueResult) -> None:
        with self.connect() as conn:
            conn.execute(
                """
                INSERT INTO agent_debates
                (run_id, partner_id, iteration, strategist_model, critic_model,
                 deterministic_violations_json, critic_issues_json, passed, created_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    run_id,
                    critique.partner_id,
                    critique.iteration,
                    critique.strategist_model,
                    critique.critic_model,
                    json.dumps(critique.deterministic_violations),
                    json.dumps(critique.critic_issues),
                    1 if critique.passed else 0,
                    utc_now_iso(),
                ),
            )

    def list_candidates_for_run(self, run_id: str) -> List[Dict[str, Any]]:
        with self.connect() as conn:
            rows = conn.execute(
                "SELECT candidate_json FROM partner_candidates WHERE run_id = ?", (run_id,)
            ).fetchall()
            return [json.loads(r["candidate_json"]) for r in rows]

    def list_debates_for_run(self, run_id: str) -> List[Dict[str, Any]]:
        with self.connect() as conn:
            rows = conn.execute(
                "SELECT * FROM agent_debates WHERE run_id = ? ORDER BY id ASC", (run_id,)
            ).fetchall()
            out: List[Dict[str, Any]] = []
            for r in rows:
                out.append(
                    {
                        "partner_id": r["partner_id"],
                        "iteration": r["iteration"],
                        "strategist_model": r["strategist_model"],
                        "critic_model": r["critic_model"],
                        "deterministic_violations": json.loads(r["deterministic_violations_json"]),
                        "critic_issues": json.loads(r["critic_issues_json"]),
                        "passed": bool(r["passed"]),
                    }
                )
            return out

    def save_human_decisions(self, run_id: str, decisions: List[HumanDecision]) -> None:
        with self.connect() as conn:
            for d in decisions:
                conn.execute(
                    """
                    INSERT INTO human_decisions
                    (run_id, partner_id, decision, deal_format, offer_type, offer_value,
                     edited_pitch, rationale, allocated_minutes, predicted_outcome,
                     predicted_signups, prediction_notes, decided_at)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    (
                        run_id,
                        d.partner_id,
                        d.decision,
                        d.deal_format,
                        d.offer_type,
                        d.offer_value,
                        d.edited_pitch,
                        d.rationale,
                        d.allocated_minutes,
                        d.predicted_outcome,
                        d.predicted_signups,
                        d.prediction_notes,
                        utc_now_iso(),
                    ),
                )

    def save_override_log(
        self,
        run_id: str,
        partner_id: str,
        partner_name: str,
        ai_verdict: str,
        flagged_issues: List[str],
        founder_action: str,
        rationale: str,
    ) -> None:
        with self.connect() as conn:
            conn.execute(
                """
                INSERT INTO override_logs
                (run_id, partner_id, partner_name, ai_verdict, flagged_issues_json,
                 founder_action, rationale, created_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    run_id,
                    partner_id,
                    partner_name,
                    ai_verdict,
                    json.dumps(flagged_issues),
                    founder_action,
                    rationale,
                    utc_now_iso(),
                ),
            )

    def list_override_logs(self, limit: int = 50) -> List[Dict[str, Any]]:
        with self.connect() as conn:
            rows = conn.execute(
                "SELECT * FROM override_logs ORDER BY id DESC LIMIT ?", (limit,)
            ).fetchall()
            out: List[Dict[str, Any]] = []
            for r in rows:
                d = dict(r)
                d["flagged_issues"] = json.loads(d.pop("flagged_issues_json", "[]") or "[]")
                out.append(d)
            return out

    def upsert_outcome(
        self,
        run_id: str,
        partner_id: str,
        partner_name: str,
        partner_key: str,
        channel_type: str,
        utm_campaign: str,
        status: str = "pitched",
        signups_driven: int = 0,
        notes: str = "",
        predicted_outcome: Optional[str] = None,
        predicted_signups: Optional[int] = None,
    ) -> None:
        with self.connect() as conn:
            existing = conn.execute(
                "SELECT id, predicted_outcome, predicted_signups FROM outcomes WHERE partner_id = ?",
                (partner_id,),
            ).fetchone()
            if existing:
                pred_out = predicted_outcome if predicted_outcome is not None else existing["predicted_outcome"]
                pred_sig = predicted_signups if predicted_signups is not None else existing["predicted_signups"]
                conn.execute(
                    """
                    UPDATE outcomes
                    SET status = ?, signups_driven = ?, notes = ?, predicted_outcome = ?, predicted_signups = ?, updated_at = ?
                    WHERE partner_id = ?
                    """,
                    (status, signups_driven, notes, pred_out, pred_sig, utc_now_iso(), partner_id),
                )
            else:
                conn.execute(
                    """
                    INSERT INTO outcomes
                    (run_id, partner_id, partner_name, partner_key, channel_type, utm_campaign,
                     status, signups_driven, predicted_outcome, predicted_signups, notes, updated_at)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    (
                        run_id,
                        partner_id,
                        partner_name,
                        partner_key,
                        channel_type,
                        utm_campaign,
                        status,
                        signups_driven,
                        predicted_outcome or "",
                        predicted_signups or 0,
                        notes,
                        utc_now_iso(),
                    ),
                )

    def list_outcomes(self) -> List[Dict[str, Any]]:
        with self.connect() as conn:
            rows = conn.execute("SELECT * FROM outcomes ORDER BY updated_at DESC").fetchall()
            return [dict(r) for r in rows]

    def get_previously_pitched_keys(self) -> set[str]:
        with self.connect() as conn:
            rows = conn.execute("SELECT DISTINCT partner_key FROM outcomes").fetchall()
            return {str(r["partner_key"]).lower() for r in rows}

    def get_channel_conversion_boosts(self) -> Dict[str, float]:
        """Compute historical conversion boost (0 to 10 pts) per channel type from real logged outcomes."""
        with self.connect() as conn:
            rows = conn.execute(
                """
                SELECT channel_type,
                       COUNT(*) as total,
                       SUM(CASE WHEN status IN ('replied', 'published') OR signups_driven > 0 THEN 1 ELSE 0 END) as wins
                FROM outcomes
                GROUP BY channel_type
                """
            ).fetchall()
            boosts: Dict[str, float] = {}
            for r in rows:
                total = int(r["total"])
                wins = int(r["wins"] or 0)
                if total > 0:
                    boosts[str(r["channel_type"])] = round((wins / total) * 10.0, 1)
            return boosts

    # --- LLM Usage HUD ---
    def log_llm_usage(self, run_id: str, rec: LLMUsageRecord) -> None:
        with self.connect() as conn:
            conn.execute(
                """
                INSERT INTO llm_usage_logs
                (run_id, provider, model, node_name, prompt_tokens, completion_tokens,
                 cached, failover_from, latency_ms, created_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    run_id,
                    rec.provider,
                    rec.model,
                    rec.node_name,
                    rec.prompt_tokens,
                    rec.completion_tokens,
                    1 if rec.cached else 0,
                    rec.failover_from,
                    rec.latency_ms,
                    rec.created_at,
                ),
            )

    def get_run_usage_summary(self, run_id: str) -> Dict[str, Any]:
        with self.connect() as conn:
            rows = conn.execute(
                "SELECT * FROM llm_usage_logs WHERE run_id = ? ORDER BY id ASC", (run_id,)
            ).fetchall()
            logs = [dict(r) for r in rows]
            total_prompt = sum(r["prompt_tokens"] for r in logs if not r["cached"])
            total_completion = sum(r["completion_tokens"] for r in logs if not r["cached"])
            cache_hits = sum(1 for r in logs if r["cached"])
            failovers = [r["failover_from"] + "->" + r["provider"] for r in logs if r["failover_from"]]
            by_model: Dict[str, Dict[str, int]] = {}
            for r in logs:
                key = f"{r['provider']}:{r['model']}"
                entry = by_model.setdefault(key, {"calls": 0, "prompt_tokens": 0, "completion_tokens": 0, "cached_calls": 0})
                entry["calls"] += 1
                if r["cached"]:
                    entry["cached_calls"] += 1
                else:
                    entry["prompt_tokens"] += r["prompt_tokens"]
                    entry["completion_tokens"] += r["completion_tokens"]
            return {
                "total_calls": len(logs),
                "live_calls": len(logs) - cache_hits,
                "cache_hits": cache_hits,
                "prompt_tokens": total_prompt,
                "completion_tokens": total_completion,
                "total_tokens": total_prompt + total_completion,
                "estimated_cost_usd": 0.0,
                "failovers": failovers,
                "by_model": by_model,
                "logs": logs,
            }

    # --- Outside Tester Logs ---
    def save_tester_log(
        self,
        tester_label: str,
        startup_tested: str,
        manual_mins: float,
        agent_mins: float,
        completed_unassisted: bool,
        feedback: str,
    ) -> None:
        with self.connect() as conn:
            conn.execute(
                """
                INSERT INTO tester_logs
                (tester_label, startup_tested, manual_mins, agent_mins, completed_unassisted, feedback, created_at)
                VALUES (?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    tester_label,
                    startup_tested,
                    manual_mins,
                    agent_mins,
                    1 if completed_unassisted else 0,
                    feedback,
                    utc_now_iso(),
                ),
            )

    def list_tester_logs(self) -> List[Dict[str, Any]]:
        with self.connect() as conn:
            rows = conn.execute("SELECT * FROM tester_logs ORDER BY id DESC").fetchall()
            return [dict(r) for r in rows]

