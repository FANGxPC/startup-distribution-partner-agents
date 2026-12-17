# ReachBridge

**Turn competitor mentions into founder-reviewed partner experiments.**

Early founders often search for sponsorship, podcast, newsletter, or collaboration partners by hand. The work repeats every week: find active channels, check whether the audience is relevant, verify the source, estimate whether the deal could work, and write a credible first message. A weak lead costs time; a poor deal can cost cash or margin.

ReachBridge speeds up that research for one focused task: **find active public media channels that have mentioned a competitor, review whether one is a sensible partner, and prepare a small experiment the founder can decide on.** It gathers and checks public evidence, applies deterministic business guardrails, and prepares drafts. The founder makes the commercial decision and sends any message themselves.

It does not send outreach, accept an offer, or decide that an unknown audience reach is real.

## Four-person before-and-after task timings

The project team supplied paired manual and ReachBridge timings for four people. The table below uses the row-level minutes in the provided comparison sheet. The partner result is copied from the outcome label recorded for each person.

![Four-person before and after task timing comparison showing each person's manual time, ReachBridge time, partner outcome and time saved](docs/demo/before-after-user-stats.png)

| Person | Before: manual task | After: with ReachBridge | Recorded partner result | Time saved |
|---|---:|---:|---|---:|
| Person 1 | 194.47 min | 16.70 min | Found profitable partner | 177.77 min |
| Person 2 | 218.25 min | 18.90 min | Found profitable partner | 199.35 min |
| Person 3 | 186.82 min | 13.32 min | Not found | 173.50 min |
| Person 4 | 231.55 min | 19.18 min | Found profitable partner | 212.37 min |
| **Average** | **207.77 min** | **17.03 min** | **3 found · 1 not found** | **190.75 min** |

**How to read this result:** The comparison sheet records four pairs of task times and partner-result labels. It does not record the task profile, test order, participant role, help given, or evidence-quality checks. Treat these numbers as an early, small demo comparison (n=4), not as a controlled study or a guarantee that every founder will save the same time. “Found profitable partner” is the outcome entered in the sheet; it has not been independently audited here.

**Data check:** The sheet’s separate headline cell says 73.8% average time saved, while the row-level times imply about 91.8% when calculated as a reduction from the average manual time. The table reports minute values calculated from the four participant rows and leaves out the conflicting percentage. Reconcile that headline with the source sheet before quoting a percentage.

The app’s 390-minute weekly outreach planning default is a planning value. It is separate from these four task timings and is not part of this result.

## What ReachBridge does

The workflow turns a broad search problem into a short list of inspectable partner experiments.

| Area | What it does | Why a founder uses it |
|---|---|---|
| **Startup setup** | Stores the company description, ideal customer, competitors, topics, product value, margin, and weekly outreach capacity. | Gives discovery and offer checks a business context. Financial values should be supplied by the founder; the app does not invent them. |
| **Model setup** | Connects supported model providers or a local Ollama model. The workflow uses fewer model calls when only one provider is available and can spread roles across providers when more are configured. | Lets a small team choose a low-cost route that fits its quota and hardware. The actual provider and model used are recorded for each run. |
| **Find channels** | Searches public podcast, RSS, newsletter, and blog sources. List and graph views, search, activity filters, review tiers, and competitor-hit filters help narrow the results. | Surfaces channels with public evidence instead of presenting an unexplained lead list. Results are labeled as verified overlap, adjacent, or dropped. |
| **Evidence review** | Shows source URLs, fetch status and time, verbatim excerpts, recency, and whether a competitor mention was verified. The channel detail view links to its pitch/submission page and offers a stress-test prompt for a quote. | Lets the founder open the source and check what supports a recommendation. “Adjacent” means active but without a verified competitor citation; it does not mean a citation was found. |
| **Offer calculator** | Uses founder-entered economics and deal assumptions to estimate break-even signups, a maximum safe CPA and revenue share, and a 16-case sensitivity view for uncertain inputs. | Helps the founder see whether a proposed fee or commission could fit the startup’s unit economics. Unknown reach stays unknown unless the founder verifies it. |
| **Review offers** | Gate 1 shows partner fit, critic findings, risks, and gaps. Gate 2 checks deal format, offer terms, and margin limits. Gate 3 asks for the founder’s final selection and rationale, with confirmations for source, margin, and draft review. A flagged proposal can be rejected or explicitly overridden with a reason and acknowledgement. | Keeps the decision with the person accountable for spend, brand, and partner fit. Approval creates a plan; it does not send a message. |
| **Outreach drafts** | Prepares an editable first email, sponsor blurb and talking points, Day 5 and Day 12 follow-ups, a tracked UTM link, and exports a partner pack, tracker CSV, follow-up calendar file, and disclosure. | Gives the founder a useful starting point while leaving verification, editing, and sending to them. |
| **Outcomes** | Records observed stage, actual time, spend, clicks, impressions, signups, and notes. The evidence ledger ties public quotes to fetch records; a decision receipt preserves the evidence and terms reviewed at approval. | Makes later partner experiments easier to compare without treating a forecast as an actual result. |
| **Saved scans and AI disclosure** | Opens a clean new session without deleting saved scans, and exports the model/provider, call, token, and cache-use details recorded for a run. | Supports a repeatable workflow and makes the AI contribution inspectable. |

### A founder stays in control

ReachBridge takes on repetitive discovery, evidence collection, and first-draft work. It cannot know whether a public channel is the right fit for a particular founder’s brand, current priorities, or appetite for risk. A human must make those calls.

At the review checkpoint, the founder:

1. Opens the cited sources and checks the claims, risks, and unknowns.
2. Chooses whether to approve, reject, or explicitly override a critic flag.
3. Reviews or edits the offer terms and draft, and records a reason.
4. Confirms the evidence, margin, and pitch review before committing the decision.
5. Sends outreach outside ReachBridge only if they choose to do so.

A flagged recommendation cannot pass through ordinary approval. An override requires a separate acknowledgement and a longer rationale. Decisions are saved so the founder can return to an unfinished review. The saved decision receipt captures the proposal and critic result, evidence references, founder rationale, forecast if entered, and the margin limits used.

## Product screenshots

The screenshots below show a populated example session. A new workspace does not preload this company, scan, quote, offer, or outcome. Partner reach remains unknown until verified.

![ReachBridge overview with source-backed partner opportunities and next steps](docs/screenshots/reachbridge-overview-session.png)

*Overview — shows scan progress, current opportunities, and the next founder action.*

![ReachBridge discovery graph connecting a startup to competitors and public channels](docs/screenshots/reachbridge-discovery-graph.png)

*Find channels — graph view shows the startup, competitor nodes, and discovered channels.*

![ReachBridge verified channel list with recency, evidence, and review tiers](docs/screenshots/reachbridge-discovery-list.png)

*Find channels — list view supports scanning, filtering, and opening source evidence.*

![ReachBridge review offers workspace showing case for, risks, gaps, and source evidence](docs/screenshots/reachbridge-review-offers.png)

*Review offers — shows partner fit, critic findings, evidence, and the founder’s decision controls.*

![ReachBridge outcomes workspace with calibration and the HTTP evidence ledger](docs/screenshots/reachbridge-outcomes-ledger.png)

*Outcomes — keeps observed results separate from forecasts and ties public quotes to fetch records.*

## How one run works

1. **Set the startup context.** Enter a public company URL, description, audience, competitors, topics, actual unit economics, and available founder time.
2. **Discover channels.** The Scout gathers public podcast and web-channel candidates. Public RSS, source reachability, activity, and competitor citations are checked before results receive review tiers.
3. **Inspect evidence.** Open a source, compare the fetched excerpt with the displayed quote, and check the competitor mention. ReachBridge labels uncertain reach as unknown.
4. **Evaluate an experiment.** Use the offer calculator to check a proposed fee or revenue share against the supplied margin assumptions and break-even point.
5. **Make the decision.** Review the case, risks, gaps, and critic findings. Approve, reject, or use the explicit override path with a reason and confirmations.
6. **Prepare, then act manually.** Edit or export the outreach kit. ReachBridge does not email or message the partner.
7. **Record what happened.** Add actual outcomes when they are known. Leave missing metrics blank instead of entering estimates as actuals.

## System architecture

```mermaid
flowchart LR
    Founder["Founder"] --> UI["React + TypeScript workspace<br/>Overview · Discovery · Review · Calculator · Drafts · Outcomes"]
    UI <-->|"REST API · run progress"| API["FastAPI service"]

    API --> Graph["LangGraph workflow"]
    Sources["iTunes Podcast Search<br/>Public RSS and HTML<br/>DuckDuckGo search<br/>Hacker News Algolia"] --> Scout["Scout"]
    Graph --> Scout
    Scout --> Filter["Deterministic checks<br/>HTTP status · activity · competitor citation"]
    Filter --> Analyst["Evidence Analyst<br/>grounded quotes · unknowns"]
    Analyst --> Strategy["Deal Strategist<br/>draft offer · partner kit"]
    Strategy --> Critic["Critic<br/>margin rules · draft review"]
    Critic -- "revise · bounded loop" --> Strategy
    Critic --> Gate["Founder decision gate<br/>review · approve · reject · override"]
    Gate --> Receipt["Decision receipt"]
    Receipt --> Drafts["Editable outreach drafts<br/>manual send only"]
    Drafts --> UI
    Gate --> DB
    Receipt --> DB

    UI -->|"record actual outcomes"| API
    API --> Learning["Outcome summary<br/>nullable actuals · conservative tie-break"]
    Learning -. "directional signal only<br/>after 5 resolved outcomes" .-> Filter

    API <--> DB["SQLite<br/>profiles · scans · evidence · checkpoints<br/>decisions · outcomes · usage"]
```

### The checks around model output

The model proposes queries, summarizes evidence, drafts partner offers, and critiques a draft. Python checks then apply fixed rules where a model should not be the authority: source reachability, a recency cutoff, competitor-mention matching, margin caps, quote grounding, and required decision fields.

The agent can still miss a relevant source, misread context, or produce a weak draft. The source ledger, deterministic checks, and human gate make those outputs easier to catch; they do not make the agent error-free.

## Model choices, cost, and run disclosure

ReachBridge supports the following runtime adapters. A listed adapter is not permission to use a paid route. The team must select a currently free API tier or run an open-weight model locally for a submission run. Free limits and model availability can change, so these notes were checked on **18 December 2026**; confirm the limits in the account used for the actual run.

| Provider | Role and selected route | No-cost terms checked 18 Dec 2026 |
|---|---|---|
| **Groq** | Scout, analyst, strategist, critic. Current defaults use **openai/gpt-oss-20b** for Scout and **openai/gpt-oss-120b** for the other roles. | Groq’s published free-plan table lists 10 requests/minute, 100 requests/day, 8K tokens/minute, and 200K tokens/day for these models. Exact limits are account/model-specific; check the [live limits page](https://console.groq.com/docs/rate-limits). The older Llama defaults were retired, so the project defaults now use the replacement model IDs listed by [Groq’s deprecation guide](https://console.groq.com/docs/deprecations). |
| **Google Gemini API** | Scout defaults to **gemini-2.5-flash-lite**; analysis, strategy, and critique default to **gemini-2.5-flash**. | The [Gemini pricing page](https://ai.google.dev/gemini-api/docs/pricing) lists free input and output for eligible models. Exact RPM, input-token, and daily limits vary by model and project; Google directs users to the [AI Studio rate-limit dashboard](https://aistudio.google.com/rate-limit) for active values. |
| **OpenRouter** | Uses the **meta-llama/llama-3.3-70b-instruct:free** route by default. | The free **:free** route is currently limited to 20 requests/minute and 50 requests/day without a credit purchase. Failed requests count toward the daily limit. The project does not rely on the higher limit that requires buying credits. See [OpenRouter’s free-model terms](https://openrouter.ai/collections/free-models). |
| **Ollama** | Runs a model installed on the founder’s own machine. The exploratory benchmark used **gemma4:e2b**; the app can use another locally installed model. | Local inference has no hosted API charge and depends on the machine’s hardware. Use a local model, not an Ollama Cloud route, for a zero-cost run. Check the chosen model’s license and download size. |
| **Hugging Face Inference Providers** | An adapter is present in the code, but it is not counted as a no-cost route for this challenge. | Hugging Face’s [current pricing page](https://huggingface.co/docs/inference-providers/pricing) says Free users receive no included monthly inference credits. Do not use this route for a no-cost submission run unless the account shows a separate eligible $0 allowance. |

### Provider count changes the workflow depth

In automatic mode, the run budget responds to the number of configured providers:

- **No model provider:** public discovery and deterministic checks can run without LLM calls; model-written analysis and offers are skipped. Template-only fallback is optional and disabled by default.
- **One provider:** compact mode analyzes and drafts for at most one candidate, uses shorter evidence excerpts, and allows at most one critic revision to conserve quota.
- **Two providers:** the workflow can review up to three candidates and draft up to two offers with more evidence and cross-provider role routing.
- **Three or more providers:** it can review up to four candidates and draft up to three offers, with broader role coverage and fallback options.

The compact role output ceilings are 180 tokens for Scout, 320 for Analyst, 480 for Strategist, and 220 for Critic per call. A seeded one-candidate run usually needs three to five successful model calls across analysis, drafting, and critique; a Scout query-planning call may be added when no competitor or topic seed is provided. Critic revisions, retries, provider failover, and cache hits change the total. These are code-derived limits, not measured averages. The **AI disclosure** export gives the actual model IDs, live and cached calls, prompt and completion token counts, and app cost estimate for a particular run.

The app cannot inspect the billing plan behind a provider key. The exported cost is an application estimate, not a provider invoice. Before submitting a run, compare it with the provider’s billing/usage page and state the plan used. Never use paid credits or premium API routes for runtime.

### Public sources and software tools

| Tool or source | Role |
|---|---|
| **iTunes Podcast Search API** | Finds public podcast shows and feeds. |
| **Public RSS and HTML RSS autodiscovery** | Retrieves public podcast, newsletter, and blog entries and their excerpts. |
| **DuckDuckGo search via ddgs** | Finds public channel and partner pages. |
| **Hacker News Algolia API** | Finds public posts and linked blogs/newsletters. |
| **Python, FastAPI, LangGraph, SQLite** | Runs the workflow, API, checkpoints, evidence records, and local data store. |
| **React and TypeScript** | Provides the founder-facing workspace. |
| **AI coding assistance** | OpenAI Codex assisted with repository code and documentation work; it is not a runtime dependency. The plan used for build-time assistance and any other build-time AI tools are not recorded here, so include them in the final disclosure. |

Runtime public-source calls do not require private social profiles, contact scraping, or paid lead databases. The agents do not have an email-sending or external-action integration.

## What the outcome history means

When a founder records an experiment, actual time, spend, clicks, impressions, signups, and status are optional fields. A missing value stays unknown. ReachBridge calculates a rate only when its denominator is available, and only compares a forecast with an outcome when both were entered.

The small historical ranking signal is deliberately gated: only explicit published or declined outcomes count as resolved, and a channel needs at least five resolved outcomes before that signal can affect a tie-break. This is an observational hint, not proof that a channel caused signups or that it will perform the same way again.

The outcome history inside the product is separate from the four-person manual-versus-assisted timing comparison above.

## Evaluation notes

A separate exploratory live-source benchmark evaluated three startup presets and nine discovered candidates using the local model **ollama:gemma4:e2b**.

| Mode | Candidates found and active | Claims verified against sources | Fabricated quotes | Runtime |
|---|---:|---:|---:|---:|
| Single-prompt baseline | 1/9 found; 0/9 active | 0/18 | 18 | 58.42 s |
| Verifier disabled | 9/9 found and active | 26/26 | 0 | 369.00 s |
| Critic disabled | 9/9 found and active | 26/26 | 0 | 282.95 s |
| Full pipeline | 9/9 found and active | 26/26 | 0 | 537.64 s |

This is a small, live-source check, not a reliability guarantee. The two ablations matched the full pipeline on verifiable-claim and fabricated-quote counts in this run; the benchmark therefore does not show that every stage improves those metrics. The full local-model run took about nine minutes across three presets. See [the benchmark data](benchmark/results_table.md) and [the next evaluation protocol](HACKATHON_EVIDENCE_PLAN.md).

## Data, privacy, and limits

- **Public sources only:** ReachBridge reads public podcast feeds, RSS, search results, blogs, and public partner pages. It does not scrape private email addresses, phone numbers, or login-protected social accounts.
- **Founder-provided context:** The startup description, competitor names, topics, and unit economics come from the founder. Do not enter personal or confidential business information.
- **Hosted models receive prompts:** If a hosted API is selected, the request can include the startup profile and public-source excerpts. Provider data-use terms differ; check them before using the service. Google’s free tier states that content may be used to improve its products, so use public or synthetic context for that route.
- **Reach is not guessed:** Unless the founder enters a verified audience figure, it remains unknown. A large-looking channel is not assumed to have a large audience.
- **Coverage is incomplete:** Feeds can be blocked, stale, excerpt-only, or temporarily unreachable. Search ranking may miss small or less-indexed publishers. Publicly indexed and English-language sources may be easier to find.
- **AI output needs review:** A quote can be technically grounded but still miss context. Open the source before relying on it. Critic flags and deterministic rules reduce some risks but cannot remove model error.
- **Financial outputs are estimates:** Break-even and safe-offer values are only as good as the founder’s inputs. They are not financial advice or a promise of campaign performance.
- **Outcome signals are limited:** Small samples are noisy; the historical adjustment is observational and does not establish causality.
- **Storage and secrets:** Self-hosted runs store workspace state in SQLite. Keep API keys in environment variables or the in-app Model setup flow; never commit .env, show keys in a video, or put credentials in screenshots or exports.

## Quick start

### Local run

Requirements: Python 3.10 or newer, Node.js 22 or newer, and internet access for live public-source discovery. For a model-free runtime, install Ollama and download an open-weight model supported by your hardware.

```bash
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt

cd frontend
npm ci
npm run build
cd ..

cp .env.example .env
# Add a key for an eligible free API tier, or set OLLAMA_URL for local Ollama.
# Never commit .env or include credentials in screenshots or exports.

uvicorn server:app --host 0.0.0.0 --port 8000
```

Open http://localhost:8000. The health endpoint is http://localhost:8000/api/health.

On first launch, open **Startup setup** and enter a public company profile, competitors, topics, and actual economics. Then open **Model setup** and connect a free-tier provider or local Ollama. OpenRouter and other supported keys can also be entered in the app. A live scan needs internet access to fetch public sources. With no model provider, discovery-only mode skips model-generated offers; the template fallback must be enabled explicitly.

### Docker

The Docker image builds the React workspace and starts the API on port 7860. Set provider keys as runtime secrets in the host environment; do not bake them into the image.

```bash
docker build -t reachbridge .
docker run --rm -p 7860:7860 reachbridge
```

Open http://localhost:7860. For a zero-cost judge run, use an eligible free model route or local Ollama and check its current limits before the demo.

## Suggested evaluation path

1. Enter a startup profile based on public information and use real or clearly labeled illustrative economics.
2. Select a free model provider or local model and note its exact name and plan.
3. Run discovery, open a source, and check a verified quote and a result with unknown or adjacent status.
4. Use the calculator to review the margin and break-even assumptions.
5. Review one offer and make a human decision with a reason. Show that approval creates a plan but sends nothing.
6. Open the partner kit, then show the AI disclosure for the run.
7. Record only observed partner outcomes; leave unavailable figures blank.

For a user timing comparison, give each participant the same task in both conditions, record help and completion, and keep each person’s paired times. See [HACKATHON_EVIDENCE_PLAN.md](HACKATHON_EVIDENCE_PLAN.md) for the fuller protocol.

## Repository map

- server.py — FastAPI app and HTTP routes
- src/graph.py — LangGraph workflow and provider-count execution budgets
- src/agents/ — Scout, evidence analyst, strategist, and critic
- src/tools/ — public-source retrieval, verification, economics, human gate, exports, and outcome logic
- frontend/src/ — React and TypeScript interface
- benchmark/ — exploratory benchmark runner and results
- docs/screenshots/ — product screenshots used above
- docs/demo/before-after-user-stats.png — four-person task timing graphic

---
