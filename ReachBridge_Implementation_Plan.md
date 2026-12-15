# ReachBridge — Detailed Engineering Implementation Plan

> **Historical proposal:** This plan predates the shipped React/FastAPI product and contains aspirational integrations and behaviors that are not implemented. Use [ReachBridge_Project_Blueprint.md](ReachBridge_Project_Blueprint.md) for the as-built scope and [README.md](README.md) for current setup and evidence. Do not present this file's proposals as shipped capabilities.

> **Engineering Mandate:**
> 1. **Zero Hallucination:** Every channel, URL, episode/article title, publish date, quote, and `/partners` link must come from a live fetched response and pass deterministic verification before display.
> 2. **Zero Mock / Fake Data:** Production code contains **no** hardcoded mock channels, synthetic partner lists, or pre-baked demo results. Quick-fill demo presets populate **only** real startup input fields (e.g., actual public startup descriptions & real competitors) and trigger genuine live execution every time.
> 3. **Zero AI Slop:** Deterministic anti-slop filters + cross-model Red-Team Critic reject generic flattery, unverified claims, and margin-unsafe offers.
> 4. **Intelligent Free-Tier Design:** Real `LangGraph` cyclic + durable `interrupt()/resume()` workflow using dynamic model discovery and cross-provider failover across free tiers (`Groq`, `Google AI Studio`, `Mistral`, `Ollama`).

---

## 1. Environment & Verified Tech Stack

Current workspace environment verified: `Python 3.10.12`, `node`, `npm`, `pip3`.

### Recommended Stack (Fastest Reliable Build Before Dec 18)
* **Language & Runtime:** Python `3.10+` (`venv`)
* **Agent Orchestration:** `langgraph`, `langgraph-checkpoint-sqlite`, `pydantic>=2.0`
* **Free LLM Providers (No Paid Keys):**
  * `groq` (fast open-weight Llama models, e.g., `llama-3.1-8b-instant`, `llama-3.3-70b-versatile`)
  * `google-genai` (Google AI Studio free tier; dynamic model check/config so deprecated model IDs never break)
  * `mistralai` (Mistral API free mode)
  * `ollama` / `httpx` (local open-weight fallback)
* **Live Data Ingestion (100% Free Public APIs & Feeds):**
  * `httpx` (async/sync HTTP with strict timeouts & `HTTP 200` checks)
  * `feedparser` (Podcast RSS, Substack/Blog RSS, YouTube channel Atom feeds)
  * `beautifulsoup4` (extracting `<link rel="alternate" type="application/rss+xml">` & public `/guest`, `/sponsor`, `/partners` paths)
  * `ddgs` (DuckDuckGo web search for reverse-competitor mentions)
  * iTunes Search API (`https://itunes.apple.com/search`) — unauthenticated public JSON
  * Hacker News Algolia API (`https://hn.algolia.com/api/v1/search_by_date`) — unauthenticated public JSON
  * GitHub Public REST API (`https://api.github.com/search/repositories`, `/releases`) — public JSON
* **Persistence & Exports:** `sqlite3` (WAL mode), `icalendar` (`.ics` follow-up reminders), standard `csv`
* **Frontend & Visual Graph:** `streamlit`, `plotly`, `streamlit-agraph` (interactive Competitor-to-Partner Overlap Graph + clean 5-tab UI, deployable free on Streamlit Cloud / Hugging Face Spaces)
* **Automated Testing:** `pytest`, `respx` *(used strictly inside `tests/` to simulate HTTP 403/429 edge cases—never in app code)*

---

## 2. Hard Anti-Hallucination & Anti-Slop Guardrails (Design Core)

Before writing agent prompts, build these three deterministic gates in pure Python so LLMs **cannot** fabricate or produce generic fluff:

1. **Citation Grounding Gate (`src/tools/grounding.py`):**
   * Every quote emitted by the Content Analyst LLM is normalized (lowercase, collapsed whitespace) and checked against the actual fetched RSS/HTML text (`EvidenceItem.raw_excerpt`).
   * If a quote does not pass exact substring or `>= 85%` token-sequence match against the real fetched source text, it is **stripped and marked `unverified_removed`**.
   * Every displayed URL must have an observed `HTTP 200–299` status stored in the DB. If a site returns `403`/`429`/`timeout`, it is explicitly labeled `Fetch Blocked (HTTP 403)`—never guessed.
2. **Anti-Slop Pitch Validator (`src/tools/grounding.py`):**
   * Rejects any draft exceeding `145` words or containing banned generic clichés (`"hope this finds you well"`, `"game-changer"`, `"revolutionize"`, `"synergy"`, `"crushing it"`, `"amazing content"` without naming a real episode/post).
   * Enforces that **at least one actual fetched episode/post title** from `evidence_items` appears in the draft, and **zero unverified product features** outside `StartupProfile.verified_capabilities` are claimed.
3. **Unit-Economics Margin Gate (`src/tools/deterministic.py`):**
   * Deterministically computes `Max Safe CPA (€)` and `Max Safe Rev-Share (%)` from the founder's `LTV`, `Gross Margin %`, and `Risk Buffer (0.35)`.
   * Physically blocks any proposed offer exceeding these caps before reaching the founder—and checks pasted sponsor quotes in Negotiation Mode against exact break-even math.

---

## 3. Repository & Module Structure

```text
reachbridge/
├── app.py                           # Streamlit 5-tab UI + live pipeline trace + HITL resume
├── requirements.txt
├── .env.example                     # Optional env keys (GROQ_API_KEY, GEMINI_API_KEY, MISTRAL_API_KEY, OLLAMA_URL)
├── README.md                        # Setup, architecture, AI disclosure, Time-Saved & Eval docs
├── src/
│   ├── config.py                    # Configurable model registry, dynamic model discovery, free-tier limits
│   ├── schemas.py                   # Strict Pydantic v2 contracts for every node & DB record
│   ├── db.py                        # SQLite manager (WAL mode, real HTTP cache, runs, partners, memory, tester logs)
│   ├── llm_router.py                # Multi-provider adapter (Groq, Gemini, Mistral, Ollama) + failover + token HUD
│   ├── tools/
│   │   ├── feeds.py                 # Live iTunes, RSS/Substack, YouTube Atom, GitHub, HN Algolia, DuckDuckGo fetchers
│   │   ├── deterministic.py         # >45d dead-channel filter, /partners link finder, Leverage Score, Margin math
│   │   ├── grounding.py             # Quote substring verifier + Anti-Slop regex/citation validator
│   │   ├── negotiation.py           # Break-even ROI calculator for pasted partner sponsor/affiliate quotes
│   │   └── exporters.py             # Plug-and-Play Partner Kit HTML/MD, UTM builder, CSV tracker, .ics reminders
│   ├── agents/
│   │   ├── scout.py                 # Reverse-competitor query generator & candidate orchestrator
│   │   ├── analyst.py               # Content & topic-gap extractor over real fetched RSS/HTML text
│   │   ├── strategist.py            # Deal format matcher + concise pitch & Partner Kit writer
│   │   └── critic.py                # Cross-model Red-Team Critic (runs on a different provider than Strategist)
│   └── graph.py                     # LangGraph StateGraph + cyclic Critic loop + SqliteSaver interrupt()/resume()
└── tests/
    ├── test_deterministic.py        # Cutoff math, public path discovery, leverage scoring, break-even ROI
    ├── test_grounding_antislop.py   # Quote hallucination stripping, banned cliché rejection, overclaim blocking
    ├── test_llm_router.py           # 429 rate-limit failover & strict Pydantic JSON recovery
    └── test_graph_hitl.py           # Durable interrupt(), state persistence across reload, Command(resume=...)
```

---

## 4. SQLite Schema (`src/db.py`)

Use SQLite in `WAL` mode (`check_same_thread=False`) for both LangGraph checkpoints (`SqliteSaver`) and application state. Note: `http_cache` caches **only genuinely fetched responses** (with `fetched_at` & `ttl_seconds`) to protect free-tier quotas during repeat tests—never mock data.

| Table | Key Columns | Purpose |
|---|---|---|
| `http_cache` | `url_hash PK, url, status_code, raw_body, fetched_at, ttl_seconds` | Caches genuine HTTP/RSS responses (default 6h TTL) |
| `runs` | `run_id PK, thread_id, startup_json, competitors_json, status, manual_baseline_mins, started_at, completed_at` | Tracks every audit run & stopwatch timing |
| `partner_candidates` | `id PK, run_id, name, channel_type, feed_url, homepage_url, submission_url, last_pub_at, days_inactive, leverage_score, status, kill_reason` | Stores live discovered channels & deterministic/critic status |
| `evidence_items` | `id PK, partner_id, source_url, title, published_at, raw_excerpt, verified_quote, quote_verified_bool, competitor_mentioned` | Stores raw fetched text & verified citations |
| `agent_debates` | `id PK, run_id, partner_id, iteration, strategist_model, critic_model, issues_json, passed` | Full Strategist ↔ Critic trace shown in UI |
| `human_decisions` | `id PK, run_id, partner_id, decision, offer_type, offer_value, edited_pitch, rationale, decided_at` | Persists checkpoint overrides, terms & rationales |
| `outcomes` | `id PK, partner_id, partner_key, channel_type, utm_campaign, status, signups_driven, updated_at` | Closed-loop weekly learning memory across runs |
| `llm_usage_logs` | `id PK, run_id, provider, model, node_name, prompt_tokens, completion_tokens, cached, failover_from, created_at` | Live `$0.00` Frugality HUD & auto-generated AI Disclosure |
| `tester_logs` | `id PK, tester_label, manual_mins, agent_mins, completed_unassisted, feedback, created_at` | Built-in outside-founder testing log (Build Step 5) |

---

## 5. Phased Implementation Plan

### Phase 1 — Core Contracts, Config & SQLite Layer
**Files:** `src/config.py`, `src/schemas.py`, `src/db.py`
* Define `StartupProfile` (`name`, `url`, `one_liner`, `target_icp`, `verified_capabilities: list[str]`, `competitors: list[str]`, `ltv_eur: float`, `gross_margin_pct: float`, `weekly_hours: float`).
* Define `PartnerCandidate`, `EvidenceItem`, `DealProposal`, `CritiqueResult`, and `HumanDecision` in Pydantic v2 with strict validators (e.g., `offer_rev_share_pct <= 100`, `word_count` bounds).
* Implement dynamic model discovery helper in `src/config.py`: fetches `/models` from configured providers (or falls back to configurable env vars `REACHBRIDGE_SCOUT_MODEL`, `REACHBRIDGE_ANALYST_MODEL`, `REACHBRIDGE_STRATEGIST_MODEL`, `REACHBRIDGE_CRITIC_MODEL`) so model deprecations never break the app.
* **Verify:** Unit test DB schema creation, WAL mode, cache hit/expiry logic.

### Phase 2 — Live Data Ingestion & Zero-Token Deterministic Engine
**Files:** `src/tools/feeds.py`, `src/tools/deterministic.py`
* **Live Channel Discovery (`feeds.py`):**
  1. **Podcasts:** Query `https://itunes.apple.com/search?term={query}&entity=podcast&limit=8` → extract `feedUrl` → parse RSS via `feedparser` for real episodes, `<pubDate>`, and `<description>`.
  2. **Newsletters & Blogs:** Query `ddgs` for `site:substack.com {niche}` / `"{competitor}" newsletter` / `"{niche}" blog` → probe `<link rel="alternate" type="application/rss+xml">` or `/feed` → parse via `feedparser`.
  3. **YouTube Creators:** Query `ddgs` for `site:youtube.com "{competitor}" OR "{niche}"` → resolve channel ID → fetch `https://www.youtube.com/feeds/videos.xml?channel_id={id}`.
  4. **Complementary SaaS / OSS Partners:** Query GitHub REST API (`/search/repositories`) & Hacker News Algolia API (`/api/v1/search_by_date`) for non-competing complementary tools in the same stack.
  * *Error Handling:* Wrap every HTTP call with `timeout=8.0`, clean retry (`1x` on transient error), and explicit `FetchStatus(ok, status_code, error_reason)`. Never invent fallback records on failure.
* **Deterministic Filters & Math (`deterministic.py`):**
  * **Activity Gate:** Parse latest publish timestamp; compute `days_inactive`. If `> 45` days (or unparseable/empty feed), mark `killed_inactive` (`0` LLM tokens).
  * **Public Submission Path Finder:** Check `HTTP 200` on homepage and probe `["/guest", "/sponsor", "/advertise", "/partners", "/write-for-us", "/about"]` + homepage anchor links containing those keywords. Never extract personal emails from arbitrary third-party individuals.
  * **Margin Guardrail:**
    * `max_safe_cpa_eur = round(ltv_eur * (gross_margin_pct / 100.0) * 0.35, 2)`
    * `max_safe_rev_share_pct = round(min(30.0, gross_margin_pct * 0.40), 1)`
  * **Leverage Score (`0–100`):** Deterministic weighted sum of:
    * Freshness (`<=7d`: +25, `<=21d`: +15, `<=45d`: +5)
    * Verified Competitor Overlap (`+30` if competitor keyword/domain found in fetched episodes/posts)
    * Cadence (`>=2 posts/mo`: +20)
    * Public Submission Path Found (`+15`)
    * Historical Outcome Boost (`+10` if channel type previously converted in SQLite `outcomes` table)
* **Verify:** `pytest tests/test_deterministic.py` confirming cutoff, path matching, leverage math, and margin caps.

### Phase 3 — Free-Tier Multi-Model Router & Grounding Firewall
**Files:** `src/llm_router.py`, `src/tools/grounding.py`
* **`llm_router.py`:**
  * Unified `call_structured(role, system_prompt, user_prompt, schema_cls, run_id)` supporting **Groq**, **Google GenAI**, **Mistral**, and **Ollama**.
  * Uses **prompt-hash SQLite caching** (`cached=True` on exact repeat calls) + exponential backoff + automatic failover along the provider chain if `429` / `503` / auth error occurs.
  * Logs exact `prompt_tokens`, `completion_tokens`, latency, and `failover_from` to `llm_usage_logs`.
* **`grounding.py`:**
  * `verify_quotes(extracted_items, raw_excerpts)`: strips any quote not genuinely grounded in the fetched feed text.
  * `validate_anti_slop(pitch_text, verified_titles, verified_capabilities, proposed_offer, margin_caps)`: returns structured list of violations (`CLICHE_DETECTED`, `MISSING_REAL_EPISODE_CITATION`, `OVER_WORD_LIMIT`, `MARGIN_CAP_EXCEEDED`, `UNVERIFIED_FEATURE_CLAIM`).
* **Verify:** `pytest tests/test_grounding_antislop.py` and `tests/test_llm_router.py`.

### Phase 4 — LangGraph Cyclic Debate & Durable HITL State Machine
**Files:** `src/agents/scout.py`, `src/agents/analyst.py`, `src/agents/strategist.py`, `src/agents/critic.py`, `src/graph.py`
* **State (`GraphState`):** `run_id`, `startup_profile`, `raw_candidates`, `active_candidates`, `evidence_map`, `proposals`, `critiques`, `revision_count`, `human_decisions`, `final_pack`.
* **Nodes:**
  1. `scout_node`: Runs `Groq 8B` to craft 4–6 precise search queries from `StartupProfile` + `competitors` + past `outcomes` learnings → invokes `feeds.py` concurrently (`ThreadPoolExecutor`).
  2. `filter_node`: Pure Python (`deterministic.py`) drops inactive/unreachable channels and ranks Top 8–10 by Leverage Score.
  3. `analyst_node`: Runs `Google Gemini Flash` (only on Top 8–10 survivors!) to extract audience profile, verified competitor overlap, and 1–2 concrete topic gaps → immediately runs `grounding.verify_quotes()` to purge any ungrounded quote.
  4. `strategist_node`: Runs `Groq 70B` on Top 5–6 candidates to match deal format (`Audience Swap` / `Podcast Guest` / `Capped Affiliate` / `Co-Marketing`), draft the `<140`-word Proof-of-Homework pitch, and build the Plug-and-Play Partner Kit (`50-word blurb`, `3 talking points`).
  5. `critic_node`: Runs **cross-model** (`Mistral` free tier or `Ollama` if Strategist used `Groq`) + `grounding.validate_anti_slop()`. Checks audience-ICP fit, cliché absence, real episode citation, and margin caps.
     * **Conditional Edge:** If any candidate fails with `revision_count < 2`, routes back to `strategist_node` with exact violation feedback; otherwise transitions to `human_checkpoint_node`.
  6. `human_checkpoint_node`: Calls LangGraph `interrupt({...})` with full debate logs, Amber/Red rejections, Green recommendations, and Margin Guard bounds. Resumes cleanly via `Command(resume=decisions)`.
  7. `finalize_pack_node`: Persists `human_decisions`, attaches UTM links, generates final exports, and opens `outcomes` tracking rows.
* **Verify:** `pytest tests/test_graph_hitl.py` ensuring state pauses in SQLite, survives simulated restart, and resumes cleanly.

### Phase 5 — Negotiation Counter-Offer Engine & Exporters
**Files:** `src/tools/negotiation.py`, `src/tools/exporters.py`
* **Break-Even Negotiation Calculator (`negotiation.py`):**
  * Inputs: Partner's pasted reply + partner estimated reach + founder's LTV & gross margin + adjustable conversion assumptions (`1%` conservative / `2%` base).
  * Deterministic Python computes expected signups, expected gross profit, and **Max Safe Flat Fee** (explicitly marking assumptions as adjustable estimates!).
  * Strategist LLM drafts a polite, numbers-backed counter-offer (e.g., *lower flat fee + performance bounty per paid signup*) bounded by the Margin Guard.
* **Exporters (`exporters.py`):**
  * Renders visual HTML/Markdown **1-Page Partner Kit Card**, generates clean UTM URLs (`?utm_source=reachbridge&utm_medium=partner&utm_campaign={slug}`), builds `pipeline_tracker.csv`, and generates `followups.ics` (Day-5 and Day-12 reminders).

### Phase 6 — Streamlit 5-Tab Interactive UI (`app.py`)
1. **Tab 1 — Mission & Live Scan:** 3 real Quick-Fill startup profile buttons (populating only real URLs & real competitors—live scan runs fresh!), custom startup form, BYO free API key sidebar (or server-configured free demo keys), live stage progress bar, and **Manual-vs-Agent Stopwatch**.
2. **Tab 2 — Distribution Overlap Graph & Evidence:** Interactive `streamlit-agraph` / `Plotly` network map (**Green** verified overlap, **Amber** needs review, **Red** auto-killed) + click-to-inspect Evidence Drawer showing real episode titles, dates, `HTTP 200` badges, verified quotes, and `/guest` / `/partners` links.
3. **Tab 3 — Agent Debate & 3-Gate Human Checkpoint:** Side-by-side Strategist vs. Critic debate log + 3 mandatory gates (Override/Confirm rejections, Lock Offer Terms under Margin Gauge, Select Top 3–5 inside Weekly Hours Cap + Inline Edit + Required 1-Line Rationale) → **Approve & Generate Pack**.
4. **Tab 4 — Partner Kit, Negotiation Mode & Exports:** Visual Partner Kit card preview, live Break-Even Counter-Offer simulator for pasted replies, and 1-click downloads (`partner_pitches.md`, `pipeline_tracker.csv`, `followups.ics`).
5. **Tab 5 — Weekly Memory, Outside-Tester Log & `$0.00` Disclosure HUD:** Log weekly partner outcomes (`Replied / Published / Signups`), record ≥2 outside testers' unassisted runs & timings, and export ready-to-paste **Time-Saved Report** + **AI Disclosure Statement**.

### Phase 7 — Verification, Outside-User Testing & Deployment
1. Run `pytest -v` across all deterministic, grounding, failover, and HITL tests (target `100%` pass).
2. Deploy cleanly (Streamlit Community Cloud or Hugging Face Spaces) with zero committed secrets (`.env` excluded via `.gitignore`).
3. Conduct unassisted testing with **≥2 people outside the team**, recording real manual baseline vs. ReachBridge times in Tab 5.
4. Record ≤3-minute demo video showing **live feed ingestion, real quote citations, cross-model Critic debate, `interrupt()/resume()` human checkpoint, Break-Even Negotiation mode, and `$0.00` Frugality HUD**.

---

## 6. Execution Order & Immediate Next Step
1. Initialize `reachbridge/` repo, virtual environment, `.gitignore`, `.env.example`, and `requirements.txt`.
2. Build & unit-test **Phase 1 + Phase 2** (`schemas.py`, `db.py`, `feeds.py`, `deterministic.py`) first so real live feeds and zero-token math work cleanly before wiring LLMs.
3. Wire **Phase 3 + Phase 4** (`llm_router.py`, `grounding.py`, 4 agents + LangGraph `SqliteSaver` interrupt/resume).
4. Build **Phase 5 + Phase 6** (exporters, negotiation mode, 5-tab UI + Overlap Graph) and run **Phase 7** (`pytest`, live deploy, ≥2 outside testers, video, Devpost submission).

