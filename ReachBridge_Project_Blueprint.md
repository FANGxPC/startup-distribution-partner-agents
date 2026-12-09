# ReachBridge — Detailed Project Blueprint & Execution Guide

> **Target Hackathon:** AI Agents for Founders Challenge — HETIC 2026  
> **Tagline:** *Turn hours of weekly partner hunting into minutes of verified, margin-safe distribution.*  
> **Core Mission:** Reverse-engineer where competitors already won distribution, verify active audience owners across free public feeds, enforce founder-locked margin & brand guardrails via a stateful human checkpoint, and ship ready-to-send mutual-value partner kits—at **\$0.00 runtime AI cost**.

---

## 1. Problem Statement & Strategic Alignment

### 1.1 The Real Weekly Founder Pain
Early-stage founders and solo CMOs without €5,000/month ad budgets rely on **1-to-many distribution partnerships** (niche newsletters, podcasts, YouTube creators, and complementary non-competing SaaS products) to reach 1,000–10,000 targeted buyers in a single shot.

Every week, doing this manually burns **6–8 hours** across four fragmented chores:
1. Finding relevant channels and checking if they are still active (most directories list dead channels).
2. Reading/listening to recent content to find a genuine personalization hook (30–45 minutes per partner).
3. Figuring out a fair offer without accidentally giving away unsustainable margin or lifetime rev-share.
4. Formatting outreach, tracking UTM attribution, and handling follow-ups or sponsorship pricing counter-offers.

Generic AI wrappers fail here because they fabricate channel recommendations, write generic flattery that creators ignore, scrape no real activity timestamps, and provide zero financial guardrails.

### 1.2 Exact Alignment With HETIC 2026 Requirements

| Hackathon Requirement / Weight | How ReachBridge Satisfies It |
|---|---|
| **One Concrete Weekly Step (Req 5.1)** | Automates one cohesive weekly ritual: **Competitor-Overlap Distribution Discovery → Vetting → Offer/Margin Decision → Partner Kit & Follow-up**. |
| **Business Value & Time Saved (25%)** | Cuts ~6.5 hrs/week down to ~10 minutes; includes a built-in **Manual-vs-Agent Stopwatch** and **Outside-Tester Feedback Recorder** to generate the Devpost **Time-Saved Report**. |
| **Human Judgment by Design (20% + €150 Award)** | Uses a hard **LangGraph `interrupt()`** gate where the founder must **(1)** arbitrate Red-Team Critic rejections, **(2)** lock deal/counter-offer terms under a live **Margin Guardrail**, and **(3)** enforce a **Weekly Time Cap** with a logged strategic rationale. |
| **Agent Design & Reliability (20%)** | Multi-agent cyclic + HITL state machine (`LangGraph`), deterministic pre-filtering & ROI math, `HTTP 200` + timestamp verification, multi-provider failover, and a **15+ case `pytest` evaluation suite**. |
| **Frugality & Equal Access AI (15%)** | **100% free models** (`Groq`, `Google Gemini Flash`, `Mistral`, `Ollama` fallback), 0-token Python filters & financial math, SQLite caching, and a live **`$0.00` Quota HUD** exporting the **AI Disclosure Statement**. |
| **User Experience (10%)** | Deployed zero-setup web app with **3 built-in realistic startup presets** (judges can test end-to-end in 20 seconds without API keys) plus custom startup input. |
| **Docs & Responsible AI (10%)** | Zero private PII scraping—uses strictly public RSS/iTunes/YouTube/GitHub feeds and public `/guest`, `/sponsor`, or `/partners` pages; discloses sample-size limits and model variance honestly. |

---

## 2. End-to-End System Architecture

ReachBridge uses a **hybrid neuro-symbolic architecture**: deterministic Python handles all feed parsing, dead-channel filtering, `HTTP 200` checks, Leverage Scoring, and LTV/Margin math (**0 LLM tokens**), while free-tier LLMs focus strictly on semantic content analysis, topic-gap discovery, strategic deal framing, and cross-model adversarial critique.

### 2.1 Multi-Agent LangGraph Workflow

```mermaid
flowchart TD
    A[Inputs: Startup Profile, 1-2 Competitors, LTV/COGS, Weekly Time Budget] --> B[1. Reverse-Competitor Scout<br/>Groq Llama-3.1-8B + Free Feeds]
    B --> C[2. Deterministic Filter & Public-Path Finder<br/>Python — 0 Tokens: Drop >45d inactive, HTTP 200, /partners links]
    C --> D[3. Content & Topic-Gap Analyst<br/>Google Gemini 2.5 Flash: Reads latest 3-5 episodes/posts + quotes]
    D --> E[4. Deterministic Leverage & Margin Guardrail<br/>Python — 0 Tokens: Reach/Hr Score & Max Safe Offer Cap]
    E --> F[5. Deal Strategist<br/>Groq Llama-3.3-70B: Offer Play + Plug-and-Play Partner Kit]
    F --> G[6. Red-Team Critic<br/>Mistral Free / Ollama: Cross-Model Brand, Fit & Margin Audit]
    G -->|Weak hook / Unsafe offer / Max 2 loops| F
    G -->|Passed / Flagged with reasons| H{7. LangGraph Durable Interrupt<br/>Founder Judgment Gate}
    H -->|Founder Arbitrates, Sets Margin Terms, Caps Top 3-5, Edits| I[8. Weekly Distribution Pack + UTM + .ics + Memory Ledger]
    I -.->|Partner replies later| J[Negotiation & Break-Even Counter-Offer Mode]
    I -.->|Next week| K[Outcome Tracking calibrates future Scout & Critic]
```

### 2.2 Component-by-Component Specification

#### Node 1 — Reverse-Competitor Distribution Scout (`Groq Llama-3.1-8B` + Free Tools)
* **Purpose:** Discover 15–25 candidate audience owners across 4 channel types:
  1. **Podcasts:** iTunes/Apple Podcasts Search API (free, no key required) + Podcast RSS feeds.
  2. **Newsletters / Blogs:** Substack/Ghost/RSS feeds via DuckDuckGo/web RSS discovery.
  3. **YouTube Creators:** Public YouTube channel RSS (`youtube.com/feeds/videos.xml?channel_id=...`) + search.
  4. **Complementary SaaS / Open-Source Partners:** Public GitHub/product integration directories & release feeds.
* **Reverse-Competitor Twist:** Generates targeted search queries for `"[Competitor A] podcast interview"`, `"[Competitor B] review OR sponsored"`, and `"[Niche] newsletter"` to prioritize channels that already proved interest in the buyer category.
* **Resilience:** Includes cached live snapshots for demo presets so external rate limits never stall judging.

#### Node 2 — Deterministic Activity & Public-Path Filter (`Python — 0 Tokens`)
* **Dead-Channel Elimination:** Parses latest `<pubDate>` / `<updated>` timestamps across RSS/XML feeds. Any channel inactive for **>45 days** is deterministically marked `Killed (Inactive)` before spending LLM tokens.
* **Reachability & Public Submission Discovery:** Checks `HTTP 200` on channel homepages and scans standard public paths (`/guest`, `/sponsor`, `/advertise`, `/partners`, `/about`) so the founder knows *where* to submit legitimately without scraping private personal emails.
* **Deduplication:** Cross-checks SQLite `partners` history to skip channels already pitched within the cooldown window.

#### Node 3 — Content & Topic-Gap Analyst (`Google Gemini 2.5 Flash`)
* **Purpose:** Reads the latest **3–5 real titles, show notes, or article excerpts** for each surviving candidate.
* **Structured Output (`Pydantic`):**
  * `verified_competitor_mentions`: Exact episode/article title, date, URL, and quote if Competitor A/B was covered.
  * `audience_summary`: Who actually consumes this channel.
  * `topic_gaps`: 1–2 specific angles their audience has *not* heard yet that fit the founder's startup.
  * `evidence_quotes`: Verbatim quotes with clickable URLs (strictly validated against fetched feed text—ungrounded quotes are stripped).

#### Node 4 — Deterministic Leverage & Margin Guardrail (`Python — 0 Tokens`)
* **Input:** Founder's `LTV (€)`, `COGS / Gross Margin %`, `Estimated Conversion Rate %`, and `Weekly Time Budget (hours)`.
* **Formulas:**
  * `Max Safe CPA (€) = (LTV × Gross Margin %) × Risk Buffer (0.35)`
  * `Max Safe Affiliate Rev-Share (%) = min(30%, Gross Margin % × 0.4)`
  * `Estimated Audience Leverage Score = f(Publish Cadence, Competitor Overlap Bonus, Topic Fit, Channel Reach Tier)`
* **Hard Enforcement:** Flags any candidate deal violating `Max Safe CPA` or `Max Safe Rev-Share` in red.

#### Node 5 — Deal Strategist (`Groq Llama-3.3-70B`)
* **Purpose:** Matches each partner to the optimal low-friction partnership play:
  * **Newsletter / Audience Swap** (€0 cash cost)
  * **Podcast Guest / Founder Deep-Dive** (high trust, €0 cash)
  * **Capped Affiliate / Performance Bounty** (strictly ≤ `Max Safe CPA`)
  * **Co-Marketing / Product Integration Bundle** (for complementary SaaS)
* **Outputs:**
  1. Concise **Proof-of-Homework Pitch** (referencing 2 specific recent episodes/issues + 1 topic gap).
  2. **Plug-and-Play Partner Kit:** 50-word newsletter blurb, 3 interview talking points, and unique UTM tracking link.
  3. **Day-5 & Day-12 Gentle Follow-Up Drafts**.

#### Node 6 — Adversarial Red-Team Critic (`Mistral AI` Free Tier / `Ollama` Fallback)
* **Cross-Model Skepticism:** Uses a *different model family* from the Strategist to audit every proposed partnership against 4 strict rules:
  1. **Audience-ICP Mismatch:** Flags if the channel serves enterprise executives while the startup targets solo creators/students.
  2. **Generic Flattery / AI Slop:** Rejects generic compliments (*"Love your amazing content!"*) and forces a rewrite citing concrete episode/issue evidence (max 2 cyclic loops).
  3. **Margin Violation:** Blocks any deal exceeding the deterministic `Max Safe Offer`.
  4. **Overclaim Check:** Rejects claims missing from the startup's verified Product Summary.
* **Visible Debate Log:** Every critique, rewrite, and kill reason is logged verbatim for the Human Checkpoint UI.

#### Node 7 — LangGraph Durable Human Checkpoint (`interrupt()` & `resume()`)
Execution **physically pauses** and persists graph state in SQLite until the founder completes 3 strategic decisions (details in Section 4).

---

## 3. Free-Tier AI Stack & Frugality Engineering (`$0.00` Policy)

### 3.1 Model Routing & Failover Chain

| Role | Primary Free Model | Automatic Failover | Why This Model |
|---|---|---|---|
| **Scout Query & Categorizer** | Groq `llama-3.1-8b-instant` | Mistral Small / Gemini Flash-Lite / Ollama | Ultra-fast, lightweight filtering & query generation |
| **Content & Topic-Gap Analyst** | Google AI Studio `gemini-2.5-flash` | Groq `llama-3.3-70b-versatile` / Ollama | Strong long-context summarization over multiple RSS items |
| **Deal & Kit Strategist** | Groq `llama-3.3-70b-versatile` | Gemini 2.5 Flash / OpenRouter Free | High-quality structured persuasion & concise copy |
| **Red-Team Critic** | Mistral AI Free Tier (`mistral-small-latest`) | Local Ollama (`qwen2.5` / `llama3.1`) / Gemini | Cross-model independence prevents self-grading bias |

### 3.2 Cost & Quota Protection
1. **Funnel Shaping:** Python filters 25 raw candidates down to ~8–10 active channels *before* any LLM call; only Top 5–6 reach Strategist & Critic.
2. **SQLite Response Cache:** Identical RSS URLs and LLM calls within 24 hours are served from cache (**0 tokens** on demo replays).
3. **Bounded Loops:** Critic-to-Strategist revision is hard-capped at **2 retries** per partner.
4. **Live `$0.00` Quota & AI Disclosure HUD:** Tracks exact `prompt_tokens`, `completion_tokens`, `api_calls`, `cache_hits`, and `failovers` per provider—with a **1-click export** formatted directly for the Devpost **AI Disclosure Statement**.

---

## 4. Core UI Screens & Demonstrable Features

The web app uses a clean 5-tab workflow designed so a judge understands everything in seconds:

### Screen 1: Mission Setup & Live Scan
* **3 Instant Zero-Key Demo Presets:**
  1. *StudyFlow AI* (B2C/EdTech AI study copilot for university students — great for HETIC student context)
  2. *InvoicePing* (B2B SaaS for freelancers & small agencies)
  3. *TraceLite* (Open-source dev observability tool)
* **Custom Mode:** Enter any startup URL/summary, 1–2 competitors, LTV/COGS, and weekly outreach time budget.
* **Dual Key Mode:** Works immediately out of the box via server-side free/cached demo mode **or** user-supplied free keys (`Groq`, `Gemini`, `Mistral`, or local `Ollama` URL).

### Screen 2: Interactive Distribution Overlap Graph & Evidence Cards
* **Visual Network Graph (`PyVis` / `Plotly` / `React Flow`):**
  * Center nodes: **Your Startup**, **Competitor A**, **Competitor B**.
  * Outer nodes: Discovered podcasts, newsletters, YouTube creators, and SaaS partners.
  * **Color coding:**
    * **Green:** Active (`≤45d`), verified competitor overlap or high niche fit.
    * **Amber:** Active adjacent channel — needs founder fit judgment.
    * **Red:** Auto-killed (`Inactive >45d`, off-brand Critic veto, or margin unsafe).
* **Click-to-Inspect Evidence Drawer:** Shows latest 3 episodes/articles, exact date, `HTTP 200` status, verbatim competitor quote, topic gap, Leverage Score, and public `/guest` or `/partners` URL.

### Screen 3: Agent Debate Log & The 3-Gate Human Checkpoint
Displays the live **Strategist ↔ Critic Debate Transcript** alongside three mandatory human controls:
1. **Gate 1 — Audit Critic Rejections & Fit:** Inspect why channels were flagged Amber/Red; override with a 1-click justification or confirm rejection.
2. **Gate 2 — Unit-Economics Offer & Margin Lock:** Adjust offer type (*Zero-Cash Audience Swap*, *Capped Rev-Share*, *Free Pro Accounts*, *Performance Bounty*) while watching the live **Safe Margin Gauge** stay green.
3. **Gate 3 — Weekly Time-Budget Cap & Hook Edit:** Enter weekly hours (e.g., `2.0 hrs`), select only the **Top 3–5 partners** that fit inside that budget, edit the opening hook inline, and enter a **1-line strategic rationale** (required to unlock Resume/Export).

### Screen 4: Plug-and-Play Partner Kit, Negotiation Simulator & Exports
* **Visual 1-Page Partner Kit Preview:** Clean card preview of the custom guest/sponsor pitch, 50-word newsletter blurb, 3 talking points, and unique **UTM link** (`?utm_source=reachbridge&utm_campaign=...`).
* **Reply & Break-Even Counter-Offer Mode:**
  * Paste a partner's reply (e.g., *"We charge €400 flat for a newsletter sponsorship, or 35% recurring"*).
  * Deterministic Python computes exact break-even conversion & max safe flat fee from your LTV/COGS (e.g., *"At 2% conversion on 4,000 subscribers, €400 loses €160; Safe Cap = €180 flat or €25/paid signup"*).
  * Generates a respectful, data-backed **counter-offer draft** requiring founder approval.
* **1-Click Action Exports:** `partner_pitches.md`, `pipeline_tracker.csv`, and `followups.ics` (Day-5 & Day-12 calendar reminders).

### Screen 5: Weekly Memory, Outside-Tester Stopwatch & Evaluation Receipts
* **Weekly Outcome Memory:** Log partner statuses (`Pitched → Replied → Published → Signups Driven`) to re-weight next week's Scout & Critic priorities.
* **Built-In Time-Saved Stopwatch:** Tracks manual baseline vs. ReachBridge session time; includes a quick **Tester Feedback Form** for your ≥2 outside testers to export the Devpost **Time-Saved Report**.
* **Live Frugality & Disclosure HUD:** Exports model calls, tokens, cache savings, and current free-tier limits.

---

## 5. Recommended Tech Stack & Repository Structure

### 5.1 Recommended Stack (Fastest Reliable Delivery Before Dec 18)
* **Option A (Fastest Shipping — Recommended for 10-Day Timeline):**
  * **Orchestration:** `Python 3.11+`, `LangGraph`, `Pydantic v2`
  * **Ingestion & Math:** `httpx`, `feedparser`, `beautifulsoup4`, `duckduckgo-search`, `icalendar`
  * **Persistence:** `SQLite` (LangGraph checkpointer + cache + outcome memory)
  * **Frontend & Graph:** `Streamlit` + `streamlit-agraph` / `Plotly` (deployable free on **Streamlit Community Cloud** or **Hugging Face Spaces**)
* **Option B (Maximum UI Polish):** `FastAPI` + `LangGraph` backend + `Next.js / React Flow / Tailwind` frontend (Vercel + Render free tier).

### 5.2 Clean Modular Repository Structure

```text
reachbridge/
├── README.md                        # Setup, architecture, AI disclosure, Time-Saved & Eval summary
├── requirements.txt
├── .env.example                     # Sample env vars (NO real API keys committed)
├── app.py                           # Streamlit UI (5-tab workflow + HITL pause/resume)
├── src/
│   ├── config.py                    # Free-tier model registry, quota limits, failover order
│   ├── schemas.py                   # Pydantic models (StartupProfile, PartnerCandidate, Critique, DealPlan)
│   ├── db.py                        # SQLite persistence (runs, cache, decision ledger, outcomes, tester logs)
│   ├── llm_router.py                # Multi-provider wrapper (Groq, Gemini, Mistral, Ollama) + token/quota HUD
│   ├── tools/
│   │   ├── feeds.py                 # iTunes Podcast API, Substack/Blog RSS, YouTube RSS, GitHub/Web search
│   │   ├── deterministic.py         # >45d dead-channel filter, HTTP 200 & /partners finder, Leverage & Margin math
│   │   └── exporters.py             # UTM builder, Partner Kit HTML/MD, CSV tracker, .ics follow-up generator
│   ├── agents/
│   │   ├── scout.py                 # Query generation & reverse-competitor channel discovery
│   │   ├── analyst.py               # Content reader, competitor overlap & topic-gap extraction
│   │   ├── strategist.py            # Offer matching, pitch drafting, Plug-and-Play Kit & counter-offers
│   │   └── critic.py                # Cross-model adversarial Red-Team Critic
│   └── graph.py                     # LangGraph StateGraph with cyclic critic edge & durable interrupt()
├── data/
│   └── presets.json                 # 3 realistic startup presets + cached fallback feed snapshots
└── tests/
    ├── test_deterministic.py        # Dead-channel cutoff, HTTP checks, margin math, break-even counter-offers
    ├── test_critic_guardrails.py    # 15+ adversarial cases (unverified quotes, margin violations, AI slop)
    └── test_graph_hitl.py           # LangGraph pause/resume state persistence & failover tests
```

---

## 6. Reliability Benchmarks & Responsible AI Controls

### 6.1 Automated `pytest` Verification Suite (20 Test Cases)
Run before submission to prove reliability with concrete receipts:
1. **Dead-Channel Rejection (4 cases):** Verifies channels inactive >45 days are deterministically dropped at 0 token cost.
2. **Margin & Break-Even Guardrails (5 cases):** Verifies affiliate offers exceeding `Max Safe Rev-Share` and flat sponsor fees exceeding LTV break-even are blocked cleanly.
3. **Citation & Anti-Hallucination Integrity (5 cases):** Injects fabricated episode titles/URLs and confirms the deterministic verifier strips ungrounded quotes.
4. **Critic Anti-Slop Loop & Failover (4 cases):** Verifies template flattery triggers a cyclic rewrite (capped at 2 loops) and simulated `429 Rate Limit` triggers clean provider failover.
5. **HITL Interrupt & Resume (2 cases):** Verifies graph halts cleanly at Node 7 and resumes with modified founder terms persisted to SQLite.

### 6.2 Responsible AI & Data Rules (Req 10.9 & Rule 15)
* **Zero Third-Party PII:** ReachBridge explicitly does **not** scrape personal emails, phone numbers, or private social profiles. It discovers strictly public RSS feeds, podcast/YouTube metadata, and public `/guest`, `/sponsor`, or `/partners` pages.
* **Transparency & Limitations Disclosed in UI:**
  * Audience size and conversion estimates in Negotiation Mode are explicitly labeled as **founder-adjustable estimates**, never guaranteed forecasts.
  * RSS feeds vary by platform (some Substack/blogs truncate full text); when full text is unavailable, ReachBridge flags `Partial Feed — Review Episode Link` instead of guessing.
  * Rate limits on free APIs can change; cached preset fallback ensures reproducibility.

---

## 7. Beat-by-Beat 3-Minute Demo Video Script

*Target duration: **2:45 – 2:55** (strictly under 3:00, hosted on YouTube or Vimeo).*

* **0:00 – 0:30 | Hook & Manual Baseline**
  * Show the problem: founders without ad budgets spend **6–8 hours/week** hunting podcasts/newsletters, hitting dead links, reading episodes, and drafting ignored pitches.
  * Select the **`StudyFlow AI`** preset (plus 2 real competitors, `LTV = €90`, `Weekly Time Cap = 2 hrs`).
* **0:30 – 1:15 | Live Scan & Distribution Overlap Graph**
  * Click **Run Weekly Scan**. Show the live agent trace (`Scout → Deterministic Filter → Content Analyst`).
  * Point out the **Interactive Overlap Graph**: 5 inactive/dead channels automatically turned **Red (`0 tokens`)**; click a **Green** node to display real episode quotes where it featured a competitor plus its `/guest` URL.
* **1:15 – 1:55 | Cross-Model Red-Team Debate & Human Checkpoint**
  * Open the **Debate Log** where **Mistral Critic** rejected an off-brand enterprise channel and flagged an unsafe `40% rev-share` draft from **Groq Strategist**.
  * Walk through the **3-Gate Checkpoint**: review an Amber node, lock Top 4 partners inside the 2-hour cap under the green **Margin Guardrail**, edit one opening hook referencing Episode #42, and type a 1-line rationale to unlock Resume.
* **1:55 – 2:35 | Partner Kit & Break-Even Negotiation Mode**
  * Preview the visual **Plug-and-Play Partner Kit** (blurb + talking points + UTM link) and export the `.ics`/CSV pack.
  * Open **Negotiation Mode**: paste a mock *"€400 flat sponsorship"* reply → show Python flagging `Break-Even Risk` and drafting a safe **`€175 + €20/signup` counter-offer**.
* **2:35 – 2:55 | Receipts & Frugality Close**
  * Show **Weekly Outcome Memory**, the **`pytest` 20/20 pass output**, and the live **`$0.00 | Groq + Gemini + Mistral | Cache Hits`** Frugality HUD.

---

## 8. 10-Day Execution Plan (Dec 8 – Dec 18, 2026)

> [!IMPORTANT]
> Confirm the authoritative submission cutoff between **18 Dec 2026, 5:00 PM CET (Paris)** and **19 Dec 2026, 3:30 AM IST** on the live Devpost submission page. Target finishing **all code and video by Dec 16** to leave buffer time.

| Days | Milestone | Key Deliverables |
|---|---|---|
| **Dec 8–9** | **Core Ingestion & Deterministic Engine** | `feeds.py` (iTunes API, RSS, YouTube feeds, web search), `deterministic.py` (>45d filter, `HTTP 200`, Leverage & Margin math), `presets.json`, SQLite `db.py`. |
| **Dec 10–11** | **Multi-Agent LangGraph Pipeline** | `llm_router.py` (Groq, Gemini, Mistral, Ollama failover + token tracker), Scout, Analyst, Strategist, Red-Team Critic cyclic loop, and durable `interrupt()/resume()`. |
| **Dec 12–13** | **Interactive UI & Negotiation Mode** | 5-tab Streamlit UI, interactive Overlap Graph, 3-Gate Checkpoint screen, visual Partner Kit previewer, Break-Even Negotiation calculator, CSV/`.ics` exporters. |
| **Dec 14** | **Testing, Deploy & Eval Suite** | Write and run 20 `pytest` cases; deploy live app (Streamlit Cloud / HF Spaces) with zero-key preset mode; verify no secrets in repo. |
| **Dec 15–16** | **Outside-User Testing (Req Build Step 5)** | Have **≥2 founders/students outside the team** run ReachBridge unassisted; time manual baseline vs. ReachBridge; collect feedback and polish UX friction. |
| **Dec 17** | **Architecture Diagram, Video & Devpost Draft** | Export Excalidraw architecture diagram; record & upload ≤3 min YouTube/Vimeo demo; generate exact **AI Disclosure Statement**, **Time-Saved Report**, **Human Judgment**, and **Responsible AI** sections. |
| **Dec 18 (Early)** | **Final Audit & Submit** | Run pre-submission checklist (public repo, zero API keys, English Devpost page, live test link) and submit well before the cutoff. |

---

## 9. Devpost Submission Section Templates (Pre-Mapped)

When filling out the English Devpost submission page, include these exact 4 required sections:
1. **AI Disclosure Statement:** Auto-exported directly from ReachBridge's HUD—listing `Groq (llama-3.1-8b-instant, llama-3.3-70b-versatile)`, `Google AI Studio (gemini-2.5-flash)`, `Mistral AI (mistral-small-latest)`, and `Ollama` fallback, their exact roles, current verified free-tier limits, estimated tokens/calls per run, plus declared AI coding tools used during development.
2. **Time-Saved Report:** Manual baseline timing from your timed run + ≥2 outside testers (e.g., manual hunting, vetting, content reading, margin calculation, and drafting across 10 channels) compared directly against ReachBridge's measured session time + outside-tester logs.
3. **Human Judgment Section:** Documents what the multi-agent pipeline automates (feed scanning, dead-channel filtering, content summarization, initial offer framing, adversarial critique) vs. what the founder strictly decides at the 3-gate `interrupt()` checkpoint (borderline fit overrides, margin/rev-share risk caps, weekly time allocation, and negotiation counter-offers) and why humans retain final commercial authority.
4. **Responsible AI Section:** Documents public-only RSS/media data sources (zero private PII), synthetic preset data, deterministic quote/URL verification to curb hallucinations, explicit disclosure of partial RSS feed truncation and conversion-estimate assumptions, and known failure cases (rate-limited sites or non-RSS channels falling back to cached snapshots/paste input).

