---
title: ReachBridge
emoji: 🌉
colorFrom: green
colorTo: red
sdk: docker
app_port: 7860
---

# ReachBridge — Founder-Controlled Partner Experiments

**ReachBridge** helps small founders find media partners for collaborations or sponsorships by searching public sources for competitor mentions. It checks the evidence, helps assess a margin-safe experiment, and prepares drafts for founder review; it does not send outreach. The workflow records real outcomes so founders can learn which channels merit another test.

> **Live-first startup:** No company profile, scan, quote, or outcome is preloaded. Enter your own verified startup details, connect a free-tier model provider or local Ollama, and run a live scan against public sources. The template-only fallback is off unless you explicitly enable it in model settings.

## Product Screenshots

ReachBridge starts without a profile, scan, quote, or outcome. These captures show a populated Amazon.in example session to illustrate the interface; those results are not preloaded into a new workspace. Partner reach stays unknown until it is verified.

![ReachBridge overview with source-backed partner opportunities and three offers awaiting founder review](docs/screenshots/reachbridge-overview-session.png)

*Overview — source-backed opportunities and a clear handoff to founder review.*

![ReachBridge discovery graph connecting Amazon.in to competitors and public channels](docs/screenshots/reachbridge-discovery-graph.png)

*Find channels — graph view distinguishes competitor overlap, adjacent channels, and dropped results.*

![ReachBridge verified channel list with recency, evidence, and review tiers](docs/screenshots/reachbridge-discovery-list.png)

*Find channels — list view makes source evidence and review status easy to scan.*

![ReachBridge review offers workspace showing case for, risks, gaps, and linked public-source evidence](docs/screenshots/reachbridge-review-offers.png)

*Review offers — the founder checks fit, risks, unknowns, and source evidence before choosing a verdict.*

![ReachBridge outcomes workspace with outcome calibration and the HTTP evidence ledger](docs/screenshots/reachbridge-outcomes-ledger.png)

*Outcomes — calibration remains empty until partner experiments are recorded; the evidence ledger keeps quotes tied to fetch records.*

### Three-Minute Judge Walkthrough

1. **Start at Overview:** Run a live search, then review the strongest active partner matches, verified competitor mentions, source links, and any draft offer.
2. **Review offers:** Check the evidence, margin limits, unknown reach, and proposed terms. Record your reason when you approve or decline; approval creates an experiment plan and never sends outreach.
3. **Open Audit & Outcomes:** Inspect the immutable decision receipt, record only observed results, then review the forecast comparison and channel sample gate. Rankings stay unchanged until a channel has five resolved outcomes.
4. **Show the proof limits:** Open AI disclosure from the sidebar. Outside-tester comparisons are collected separately for the demo; report them only after real people complete the same task in both conditions. The current benchmark is exploratory, and user time saved is not yet measured.

---

## System Architecture

```mermaid
flowchart LR
    Founder["Founder"] --> UI["React + TypeScript Studio<br/>Overview · Discovery · Review · Calculator · Outcomes"]
    UI <-->|"REST · scan progress stream"| API["FastAPI<br/>profile · runs · review · exports"]

    API --> Scout["Scout<br/>search public channels"]
    Sources["iTunes Podcasts<br/>RSS / newsletter feeds<br/>HN Algolia + public blogs"] --> Scout
    Scout --> Filter["Deterministic filters<br/>reachability · recency · overlap · margin caps"]
    Filter --> Analyst["Evidence Analyst<br/>ground quotes in fetched text"]
    Analyst --> Strategist["Deal Strategist<br/>draft capped offers + partner kits"]
    Strategist --> Critic["Red-Team Critic<br/>margin rules · anti-slop review"]
    Critic -- "revise · max 2 rounds" --> Strategist
    Critic -- "complete or flagged" --> Gate["Durable founder checkpoint<br/>LangGraph interrupt · approve / reject / override"]
    Critic -- "no proposals" --> Finalize["Finalize scan + approved decisions<br/>save receipts when applicable"]
    Gate --> Finalize
    Finalize --> Drafts["Founder-reviewed drafts + exports<br/>no outreach is sent"]

    UI -->|"record observed results"| API
    API --> Outcomes["Outcome learning<br/>nullable actuals · conservative tie-break"]
    Outcomes -->|"after ≥5 resolved outcomes"| Filter

    API <--> DB["SQLite<br/>graph checkpoints · runs · evidence · decisions<br/>outcomes · caches · usage · override log"]
    Filter <--> DB
    Analyst <--> DB
    Gate <--> DB
    Finalize <--> DB
```

---

## Exploratory Live Verification Benchmark (`ollama:gemma4:e2b`)

Evaluated live across `Cal.com` (vs. `Calendly`, `SavvyCal`), `PostHog` (vs. `Mixpanel`, `Amplitude`), and `Dub.co` (vs. `Bitly`, `Short.io`) in [`benchmark/results_table.md`](benchmark/results_table.md) and [`benchmark/results.csv`](benchmark/results.csv):

| Mode | Presets OK | Channel Exists | Active ≤45d | Claims w/ Verifiable Source | Fabricated Quotes | Firewall Violations | Runtime (s) |
|---|---:|---:|---:|---:|---:|---:|---:|
| `single_prompt_baseline` | 3/3 | 1/9 (11.1%) | 0/9 (0.0%) | 0/18 (0.0%) | **18** | 1 | 58.42 |
| `ablation_verifier_off` | 3/3 | 9/9 (100.0%) | 9/9 (100.0%) | 26/26 (100.0%) | 0 | 1 | 369.00 |
| `ablation_critic_off` | 3/3 | 9/9 (100.0%) | 9/9 (100.0%) | 26/26 (100.0%) | 0 | 1 | 282.95 |
| `full_pipeline` | 3/3 | 9/9 (100.0%) | 9/9 (100.0%) | 26/26 (100.0%) | 0 | 2 | 537.64 |

This is a small exploratory live-source run: three presets and nine discovered candidates. It shows that the single-prompt baseline produced ungrounded claims in this run, but it does **not** show an incremental reliability gain from the full pipeline: both ablations also recorded 26/26 verifiable claims and zero fabricated quotes. The full local-model run took 537.64 seconds. Treat these results as a bounded benchmark observation, not a general reliability or speed claim. See [the evidence plan](HACKATHON_EVIDENCE_PLAN.md) for the next evaluation protocol.

Run the same benchmark procedure (live source results may vary):
```bash
.venv/bin/python -m benchmark.run_benchmark --top-k 3
```

---

## AI Disclosure Statement (Equal Access AI Policy Compliance)

ReachBridge uses configured free-tier model providers or local Ollama. Live scans require a model by default; the deterministic template fallback is opt-in and does not provide model reasoning. Use only providers and routes covered by a free plan for the hackathon:

| Role | Provider Priority Order | Default Models | Access and cost note |
|---|---|---|---|
| **Scout / Query Planner** | Groq -> Gemini -> OpenRouter -> HF -> Ollama | `llama-3.1-8b-instant` / `gemini-2.5-flash-lite` | Hosted free access and quotas vary; verify current provider terms before the demo. |
| **Evidence Analyst** | Gemini -> Groq -> OpenRouter -> HF -> Ollama | `gemini-2.5-flash` / `llama-3.3-70b-versatile` | Hosted free access and quotas vary; verify current provider terms before the demo. |
| **Deal Strategist** | Groq -> OpenRouter -> Gemini -> HF -> Ollama | `llama-3.3-70b-versatile` / `:free` | Hosted free access and quotas vary; verify current provider terms before the demo. |
| **Red-Team Critic** | OpenRouter -> Gemini -> Groq -> HF -> Ollama | `:free` / `gemini-2.5-flash` / `qwen2.5:7b` | Hosted free access and quotas vary; local Ollama uses local compute. |
| **Optional fallback** | Built-in query rules, source extraction, and draft templates | Zero-token, no LLM | Disabled by default. Enable only when you explicitly want template-mode output. |

- **Caching & Frugality:** Identical HTTP/RSS fetches are cached in SQLite (`http_cache`, 6h TTL) and identical prompt hashes in `llm_cache` (24h TTL) to conserve free quotas. Every run exports its provider and model-use disclosure from **AI disclosure** in the sidebar (`/api/threads/{thread_id}/export/disclosure`).
- **AI Coding Assistance Disclosure:** AI coding assistance was used to implement modular Python backend adapters, pytest verification tests, and React/Tailwind frontend components during the hackathon build window; all architecture, guardrails, visual QA, and benchmark evaluations were verified directly in this workspace.
- **Zero Committed Secrets:** No API keys are stored in git, `.env.example`, or Docker images. Production HF Spaces deployments pass optional provider keys via Space Secrets or the UI **Model setup** panel.

---

## Human Judgment by Design

Agents automate high-friction discovery and adversarial verification; the **founder retains final commercial authority** at the durable LangGraph `interrupt()` checkpoint (**Decision Gate**):

1. **Automated by Agents:** Crawling iTunes Podcast API + RSS/Substack feeds + HN Algolia blogs, pruning channels dead >45 days (`0` LLM tokens), matching word-boundary competitor citations, stripping ungrounded quotes, computing `max_safe_cpa_eur` and `max_safe_rev_share_pct`, and red-teaming draft outreach for clichés or margin violations.
2. **Reserved for the Human Founder:**
   - Auditing per-partner **Case For / Case Against / Unverified or Unknown** briefs alongside linked public sources, fetched excerpts, and grounded quotes.
   - Deciding whether to approve, veto (`reject`), or explicitly **Override AI** (`override_approve`) flagged channels—persisted in SQLite `override_logs`.
   - Entering verified partner audience reach (kept strictly as `"unknown"` until manually confirmed) and deciding negotiation counters using the **Break-Even Desk** & 16-cell sensitivity matrix.
   - Allocating weekly outreach minutes within `weekly_hours * 60` and optionally recording a forecast (`predicted_outcome`, `predicted_signups`) for later comparison. A blank forecast stays unknown.
   - Explicitly confirming source/evidence review for each verdict. Approvals also require the founder to confirm offer/margin review and pitch review; critic overrides require a separate risk acknowledgement and a clear reason.
   - Decision drafts and review acknowledgements save to SQLite as the founder works and restore when the checkpoint is reopened. The API and graph both require one valid decision per proposal, reject critic flags unless explicitly overridden, enforce the weekly time cap, and refuse replayed or incomplete commits.

---

## Outcome Learning & Its Limits

- **Approval creates a plan, not a sent pitch.** A partner stays `approved` until the founder records that outreach was actually sent. ReachBridge does not send messages or take external action.
- **Human approval is fail-closed.** A run cannot resume until every proposal has a unique founder verdict and its required review confirmations. A flagged recommendation cannot pass through the ordinary Approve action; overriding it requires a critic-risk acknowledgement and a longer rationale. Draft decisions survive browser reloads and are discarded after a successful commit.
- **Decision receipts are snapshots.** At approval, the app stores the agent's proposal, critic result, evidence URLs and verified quote references, founder verdict and rationale, entered forecast (or `unknown`), and the margin limits used. Later outcome edits do not rewrite that snapshot.
- **Observed data stays nullable.** Founders can record actual outreach minutes, spend/fee, signups, clicks, impressions, and status. A rate is shown only when its denominator is recorded: signups/clicks and clicks/impressions. CPA is spend/signups only when signups are greater than zero; the margin check compares that observed CPA with the saved safe-CPA cap. Missing values remain `unknown`.
- **Forecast and plan comparisons require both values.** Forecast error is actual signups minus forecast signups only when both are present. Time variance compares actual outreach minutes with the approved allocation; it is not presented as measured time saved.
- **Historical ranking signal is deliberately small.** Only explicit `published` and `declined` outcomes count as resolved. ReachBridge uses a Beta(1, 1) smoothed publication rate, compares it with the pooled portfolio rate, and applies `round((channel rate − portfolio rate) × 10)` as a tie-break adjustment clamped to `−2…+2` points. A channel needs at least **5 resolved outcomes** before any adjustment applies. Smaller samples remain informational. The signal is observational, not causal, and does not replace verified competitor overlap or source evidence.
- **Legacy records are treated conservatively.** Older default signup zeroes are not imported as observed zero-signup results, and older prefilled forecasts without a decision snapshot are shown as unknown.

---

## Responsible AI & Known Limitations

- **Public Metadata Only (Zero PII):** Scans only public RSS feeds, podcast/newsletter directories, HN public posts, and public `/guest`, `/sponsor`, or `/partners` pages. No private email/phone scraping or social login walls.
- **No Fabricated Reach Metrics:** Unless the founder supplies a partner's audience figure, ReachBridge displays `unknown` and computes exact break-even required paid signups rather than guessing subscriber counts.
- **Quote Verification & Failure Disclosure:** Unverified LLM assertions are stripped (`stripped_claims_count` tracked visibly in UI); cached HTTP fallbacks (`cached_live`) and unreachable sources (`killed_unreachable`) are surfaced explicitly.
- **Known Limitations:** Feeds behind strict bot challenges or truncated excerpt-only RSS feeds may return partial episode descriptions (`Partial Feed` / fewer verbatim claims); single local 4GB-VRAM Ollama runs take ~4–6 minutes vs. seconds on Groq/Gemini free tiers.

---

## Timing Evidence & Outside-Tester Log

- **Planning baseline only:** `390` minutes (`6.5 hours`) is the app's default planning estimate, not an outside-user measurement. Do not describe it as time saved.
- **System runtime:** the exploratory three-profile local-model benchmark took `537.64s`. This is system runtime, not user-task duration or measured time savings.
- **Test method:** use [HACKATHON_EVIDENCE_PLAN.md](HACKATHON_EVIDENCE_PLAN.md) to run the same founder task with at least two outside users. Keep completion, assistance, confidence, and claim feedback in a separate research record for the demo; the product workspace does not collect tester comparisons or calculate user time saved.
- **Team Roster (HETIC 2–4 Members Required):**
  - `[TODO: Member 1 Name — Role]`
  - `[TODO: Member 2 Name — Role]`
- **Unassisted Outside-Tester Timing Logs (`>=2` Outside Testers Required):**
  - `[TODO: Tester #1 — task/profile, condition order, completion, timings, assistance, notes]`
  - `[TODO: Tester #2 — task/profile, condition order, completion, timings, assistance, notes]`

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

On first launch, enter your startup details and actual unit economics under **Startup setup**. Then add and verify a free-tier provider key under **Model setup**, or run a local Ollama model. A live scan needs internet access to fetch public sources. Without a connected model, the scan is blocked unless you deliberately enable deterministic template mode.

### Option 2: Docker / Hugging Face Spaces (`sdk: docker`)

Build and run identically to Hugging Face Spaces (`port 7860`):
```bash
docker build -t reachbridge .
docker run -p 7860:7860 reachbridge
```
Add a currently free-tier provider key in Space Settings -> **Variables and secrets** (never commit keys), or configure a local Ollama model. Model-less template mode remains off unless explicitly enabled in the UI.

---

## Automated Verification Suite

```bash
.venv/bin/pytest -v
```
