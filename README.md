---
title: ReachBridge
emoji: 🌉
colorFrom: green
colorTo: red
sdk: docker
app_port: 7860
---

# ReachBridge — Distribution Partner Verification & Deal Workbench

**ReachBridge** helps early-stage startup founders verify high-intent podcast and newsletter distribution partners—combining **LangGraph** durable human-in-the-loop checkpoints, deterministic HTTP/recency verification, word-boundary competitor citation detection, unit-economics break-even modeling, and a modular **React + React Flow + Tailwind** workbench built on a strict **zero-paid-API** stack.

> **Pre-loaded Real Snapshot & Live Audits:** On first boot with an empty SQLite database, ReachBridge hydrates `data/demo_snapshot.json` (an authentic `Cal.com` verification run paused at `awaiting_human`) so reviewers can inspect evidence cards, Decision Gate briefs, and Break-Even modeling immediately—or click **Run Verification Scan** for a live HTTP/RSS crawl on any startup URL.

---

## System Architecture

```mermaid
flowchart LR
    A["01. Scout<br/>iTunes · Substack/RSS · HN Blogs"] --> B["02. Firewall (0 Tokens)<br/>HTTP 200 · ≤45d Recency · Paths"]
    B --> C["03. Analyst<br/>Verbatim Quote & Citation Verify"]
    C --> D["04. Strategist<br/>Margin-Capped Offers & Kits"]
    D --> E["05. Red-Team Critic<br/>Anti-Slop · LTV Margin Ceiling"]
    E -- "Revise (max 2 rounds)" --> D
    E --> F["06. Human Judgment Gate<br/>Case For / Against / Unverified Briefs"]
    F --> G["Partner Kits · UTM Links · Audit Log"]
```

---

## Live 3-Preset Verification Benchmark (Post-Step-5, `ollama:gemma4:e2b`)

Evaluated live across `Cal.com` (vs. `Calendly`, `SavvyCal`), `PostHog` (vs. `Mixpanel`, `Amplitude`), and `Dub.co` (vs. `Bitly`, `Short.io`) in [`benchmark/results_table.md`](benchmark/results_table.md) and [`benchmark/results.csv`](benchmark/results.csv):

| Mode | Presets OK | Channel Exists | Active ≤45d | Claims w/ Verifiable Source | Fabricated Quotes | Firewall Violations | Runtime (s) |
|---|---:|---:|---:|---:|---:|---:|---:|
| `single_prompt_baseline` | 3/3 | 1/9 (11.1%) | 0/9 (0.0%) | 0/18 (0.0%) | **18** | 1 | 58.42 |
| `ablation_verifier_off` | 3/3 | 9/9 (100.0%) | 9/9 (100.0%) | 26/26 (100.0%) | 0 | 1 | 369.00 |
| `ablation_critic_off` | 3/3 | 9/9 (100.0%) | 9/9 (100.0%) | 26/26 (100.0%) | 0 | 1 | 282.95 |
| `full_pipeline` | 3/3 | **9/9 (100.0%)** | **9/9 (100.0%)** | **26/26 (100.0%)** | **0** | 2 | 537.64 |

Run reproducibly anytime:
```bash
.venv/bin/python -m benchmark.run_benchmark --top-k 3
```

---

## AI Disclosure Statement (Equal Access AI Policy Compliance)

ReachBridge runs **100% on free-to-access models or Zero-Key Extractive NLP fallback** at `$0.00` API spend:

| Role | Provider Priority Order | Default Free Models | Documented Free-Tier Access & Limits |
|---|---|---|---|
| **Scout / Query Planner** | Groq -> Gemini -> OpenRouter -> HF -> Ollama -> Extractive | `llama-3.1-8b-instant` / `gemini-2.5-flash-lite` | Groq Free Tier (~30 RPM, daily token caps, no card); Gemini Free Tier |
| **Evidence Analyst** | Gemini -> Groq -> OpenRouter -> HF -> Ollama -> Extractive | `gemini-2.5-flash` / `llama-3.3-70b-versatile` | Google AI Studio Free Tier (RPM/RPD per Flash tier) |
| **Deal Strategist** | Groq -> OpenRouter -> Gemini -> HF -> Ollama -> Extractive | `llama-3.3-70b-versatile` / `:free` | OpenRouter `:free` models (zero-cost tier with daily request limits) |
| **Red-Team Critic** | OpenRouter -> Gemini -> Groq -> HF -> Ollama -> Extractive | `:free` / `gemini-2.5-flash` / `qwen2.5:7b` | Ollama local open-weight models (`gemma4:e2b`, `llama3.1:8b`, `qwen2.5:7b`) |
| **Zero-Key Fallback** | Built-in Deterministic BM25 + RSS/HTML Extractor | Zero-token extractive NLP | Always enabled offline/no-key; zero hallucinated quotes |

- **Caching & Frugality:** Identical HTTP/RSS fetches are cached in SQLite (`http_cache`, 6h TTL) and identical prompt hashes in `llm_cache` (24h TTL) to conserve free quotas. Every run exports an exact token/call breakdown via **Audit & Outcomes -> AI Telemetry Disclosure** (`/api/threads/{thread_id}/export/disclosure`).
- **AI Coding Assistance Disclosure:** AI coding assistance was used to implement modular Python backend adapters, pytest verification tests, and React/Tailwind frontend components during the hackathon build window; all architecture, guardrails, visual QA, and benchmark evaluations were verified directly in this workspace.
- **Zero Committed Secrets:** No API keys are stored in git, `.env.example`, or Docker images. Production HF Spaces deployments pass optional `GROQ_API_KEY` / `GEMINI_API_KEY` via Space Secrets or the UI **Configure Free Providers** drawer.

---

## Human Judgment by Design

Agents automate high-friction discovery and adversarial verification; the **founder retains final commercial authority** at the durable LangGraph `interrupt()` checkpoint (**Decision Gate**):

1. **Automated by Agents:** Crawling iTunes Podcast API + RSS/Substack feeds + HN Algolia blogs, pruning channels dead >45 days (`0` LLM tokens), matching word-boundary competitor citations, stripping ungrounded quotes, computing `max_safe_cpa_eur` and `max_safe_rev_share_pct`, and red-teaming draft outreach for clichés or margin violations.
2. **Reserved for the Human Founder:**
   - Auditing per-partner **Case For / Case Against / Unverified or Unknown** briefs.
   - Deciding whether to approve, veto (`reject`), or explicitly **Override AI** (`override_approve`) flagged channels—persisted in SQLite `override_logs`.
   - Entering verified partner audience reach (kept strictly as `"unknown"` until manually confirmed) and deciding negotiation counters using the **Break-Even Desk** & 16-cell sensitivity matrix.
   - Allocating weekly outreach minutes within `weekly_hours * 60` and locking outcome predictions (`predicted_outcome`, `predicted_signups`) to calibrate against real outcomes over time.

---

## Responsible AI & Known Limitations

- **Public Metadata Only (Zero PII):** Scans only public RSS feeds, podcast/newsletter directories, HN public posts, and public `/guest`, `/sponsor`, or `/partners` pages. No private email/phone scraping or social login walls.
- **No Fabricated Reach Metrics:** Unless the founder supplies a partner's audience figure, ReachBridge displays `unknown` and computes exact break-even required paid signups rather than guessing subscriber counts.
- **Quote Verification & Failure Disclosure:** Unverified LLM assertions are stripped (`stripped_claims_count` tracked visibly in UI); cached HTTP fallbacks (`cached_live`) and unreachable sources (`killed_unreachable`) are surfaced explicitly.
- **Known Limitations:** Feeds behind strict bot challenges or truncated excerpt-only RSS feeds may return partial episode descriptions (`Partial Feed` / fewer verbatim claims); single local 4GB-VRAM Ollama runs take ~4–6 minutes vs. seconds on Groq/Gemini free tiers.

---

## Time-Saved & Outside-Tester Log

- **Manual Baseline Default:** `390` minutes (`6.5 hours`) across hunting candidate podcasts/newsletters, checking dead links/dates, reading episodes for competitor mentions, computing sponsorship margin limits, and writing bespoke outreach kits (`PARAMETER_DOCS["manual_baseline_mins"]`).
- **Measured Snapshot Runtime:** `41.5s` end-to-end crawl + deterministic verification + kit drafting (`data/demo_snapshot.json`, Zero-Key Extractive NLP Mode); `537.64s` total across all 3 live presets on local `ollama:gemma4:e2b` in [`benchmark/results_table.md`](benchmark/results_table.md).
- **Team Roster (HETIC 2–4 Members Required):**
  - `[TODO: Member 1 Name — Role]`
  - `[TODO: Member 2 Name — Role]`
- **Unassisted Outside-Tester Timing Logs (`>=2` Outside Testers Required):**
  - `[TODO: Tester #1 — Startup tested, Manual mins vs ReachBridge mins, Unassisted notes (log inside Audit & Outcomes tab or POST /api/testers)]`
  - `[TODO: Tester #2 — Startup tested, Manual mins vs ReachBridge mins, Unassisted notes]`

---

## Quick Start (Local & Hugging Face Spaces)

### Option 1: Local Python + Built React Studio

```bash
cd reachbridge
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env   # Optional: add GROQ_API_KEY, GEMINI_API_KEY, etc.
uvicorn server:app --host 0.0.0.0 --port 8000
```

Open `http://localhost:8000` (health check: `GET /api/health`).

### Option 2: Docker / Hugging Face Spaces (`sdk: docker`)

Build and run identically to Hugging Face Spaces (`port 7860`):
```bash
docker build -t reachbridge .
docker run -p 7860:7860 reachbridge
```
Add `GROQ_API_KEY` or `GEMINI_API_KEY` in Space Settings -> **Variables and secrets** (never commit keys), or let judges run with Zero-Key Extractive Mode + their own free key via **Configure Free Providers**.

---

## Automated Verification Suite

```bash
.venv/bin/pytest -v
```
