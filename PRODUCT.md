# Product

<!-- impeccable:product-schema 1 -->

> Provenance: Written in a subagent `init` session from repository evidence
> (`README.md`, `ReachBridge_Project_Blueprint.md`,
> `ReachBridge_Implementation_Plan.md`, `server.py`, `frontend/`, `src/`,
> `benchmark/`, `tests/`). No live interview answer was received in this
> session — the interview was substituted with this repo-evidenced record per
> the impeccable subagent rule. Facts below are either recorded in those
> sources or explicitly marked open/undecided; do not treat open items as
> confirmed.

## Platform

web

## Users

- **Primary:** Early-stage startup founders and solo/small-team marketing
  owners who have no large ad budget and do their own weekly distribution
  work. Their situation: they have a startup profile (URL/one-liner, target
  ICP), 1–2 named competitors, unit economics (LTV, gross margin/COGS), and a
  small weekly time budget. Their job: find podcasts, newsletters, and other
  distribution partners where competitors already won attention, verify those
  partners are still active and credible, decide a margin-safe offer, and
  send outreach they can defend.
- **Evaluation audience (confirmed in repo docs, not the primary user):**
  Hackathon judges and outside testers who need a reproducible live scan at
  zero paid runtime cost. The workspace starts empty; a free-tier provider
  key or local Ollama model is required for model-generated analysis.

## Product Purpose

ReachBridge helps small founders find media partners for collaborations,
sponsorships, or cross-promotion by finding public channels where competitors
are mentioned. It verifies evidence, helps assess a margin-safe experiment,
prepares founder-controlled drafts, and records actual outcomes for later
review. The app's 390-minute (6.5-hour) manual-work value is a planning
default, not a measured user baseline. Product success requires outside users
to complete the same defined task faster without sacrificing evidence quality;
that comparison has not yet been established. The product must not claim
measured time saved until those observations exist. It must avoid fabricated
channels, quotes, reach figures, and margin-unsafe offers. The longer-term
success signal recorded in the product is outcome memory
calibrating future weeks (pitched → replied → published → signups driven),
not merely producing a list of leads.

## Positioning

Reverse-competitor verification with a durable human gate, at $0.00 runtime
AI cost. The mechanism a neighboring generic lead-gen or outreach tool could
not truthfully copy as a bundle:

- Discovery starts from where competitors were already cited/featured
  (iTunes/podcast RSS, Substack/newsletter RSS, HN blogs), not from invented
  prospect lists.
- A deterministic, zero-LLM-token firewall runs first: HTTP 200 checks,
  ≤45-day recency, and word-boundary competitor-citation detection.
- Every displayed quote is grounded against fetched source text; ungrounded
  assertions are stripped and counted (`stripped_claims_count`), never
  shown as fact.
- Deterministic unit economics compute `max_safe_cpa_eur` and
  `max_safe_rev_share_pct` before any offer is drafted, and a cross-model
  Red-Team Critic (max 2 revision loops) rejects generic flattery and
  margin violations.
- Execution physically pauses at a LangGraph `interrupt()` Decision Gate;
  the founder approves, vetoes, or explicitly overrides the AI, and that
  judgment is persisted in SQLite.
- A deterministic extractive/template fallback is available only by explicit
  opt-in; it does not provide LLM reasoning and is disabled for live scans by
  default.

## Operating Context

The weekly ritual the product supports:

1. **Mission setup** — founder enters their startup profile, competitors,
   LTV/gross margin, and weekly outreach time. No profile or financial values
   are prefilled.
2. **Automated pipeline** — Scout → deterministic Firewall → Evidence
   Analyst (verbatim quote/citation verification) → Deal Strategist
   (margin-capped offers and partner kits) → Red-Team Critic, looping back
   to the Strategist at most twice.
3. **Human Decision Gate** — the founder audits per-partner Case For /
   Case Against / Unverified-or-Unknown briefs, approves/vetoes/overrides,
   enters verified audience reach, allocates weekly outreach minutes, and
   locks outcome predictions.
4. **Outputs and follow-through** — partner kits, UTM links, pipeline/audit
   exports, a break-even negotiation desk for partner counter-quotes
   (16-cell sensitivity), and outcome logging that feeds later weeks.

Operating facts: SQLite-backed state and caches (HTTP cache 6h TTL, LLM
cache 24h TTL); runs locally via `uvicorn server:app` on port 8000 or via
Docker/Hugging Face Spaces on port 7860 (`README.md`). A blank workspace is
shown when there are no saved live runs. Free-tier provider keys are supplied
via environment variables, HF Space secrets, or the in-UI provider drawer —
never committed. The old Cal.com snapshot is not loaded into the workspace.

## Capabilities and Constraints

Confirmed capabilities (implemented in `server.py`, `src/`, and
`frontend/src/`):

- Live multi-agent verification runs with durable human-in-the-loop
  pause/resume, progress streaming, and audit-log/disclosure export.
- Founder review is a server-enforced gate with linked source evidence shown
  beside the brief: each proposal needs one unique verdict, evidence review is confirmed for every decision, approvals require
  offer/margin and pitch review, and critic-flag overrides require an explicit
  risk acknowledgement and rationale. Draft decisions persist in SQLite across
  reloads; incomplete, duplicate, out-of-queue, and replayed commits are
  rejected.
- Deterministic dead-channel elimination (>45 days), public-path discovery
  (`/guest`, `/sponsor`, `/partners`, etc.), leverage scoring, and
  break-even/margin math.
- Evidence inspection per partner, agent debate log, Decision Gate briefs,
  partner-kit preview and exports (pitches, pipeline CSV), and weekly
  founder-recorded outcome tracking. Outside-tester usability comparisons are
  collected separately for the hackathon demo, not inside the founder workspace.
- Multi-provider routing with failover (Groq, Gemini, OpenRouter, Hugging
  Face, Ollama); model-less runs are blocked unless the founder explicitly
  enables the deterministic template fallback. Per-run token/call telemetry
  is exported as an AI Disclosure Statement.
- Approval records an immutable experiment receipt with the agent proposal,
  critic findings, evidence references, human verdict and rationale, forecast
  (unknown until entered), and margin guardrails. Approval is not a sent pitch.
- Founders can log observed outreach time, spend, signups, clicks, impressions,
  and status. Rates require recorded denominators; CPA requires spend and a
  positive signup count. Missing actuals remain unknown.
- Future candidate ranking uses a bounded, sample-gated publication signal:
  only resolved `published`/`declined` outcomes count, a Beta(1, 1) smoothed
  channel rate is compared with the pooled rate, and a ±2-point tie-break is
  enabled only after five resolved outcomes per channel. This is directional,
  observational evidence, not a causal claim.

Hard constraints future work must preserve:

- **$0.00 paid runtime:** configure only currently free-to-access models,
  open-weight/local models, or explicitly opt into the deterministic template
  fallback; free-tier limits are disclosed, not assumed.
- **Public data only, zero PII:** public RSS/podcast/newsletter directories,
  HN posts, and public web pages only — no private email/phone scraping or
  social-login-walled data.
- **No fabricated metrics:** audience reach stays `"unknown"` until the
  founder supplies a verified figure; unverified quotes are stripped and
  surfaced; cached/unreachable/partial-feed states are labeled explicitly
  (`cached_live`, `killed_unreachable`, `Partial Feed`).
- **Founder authority:** no external action (send, offer, contract) happens
  without the human gate; overrides are logged with rationale.
- **No committed secrets** in the repo, docs, or demo material.
- Known limitations (documented, must stay disclosed): bot-challenged or
  excerpt-only feeds may yield partial evidence; local small-model Ollama
  runs are minutes-long versus seconds on hosted free tiers.

Open/undecided (inferred gaps — not confirmed facts):

- No accessibility standard or target level (e.g. a WCAG level) is recorded
  in repo docs; existing frontend code has isolated `aria-label`/dialog
  labelling but no stated compliance claim. Treat the target as undecided.
- Post-hackathon customers, pricing, licensing, and roadmap are not
  confirmed anywhere in the repo — do not invent them.
- Whether the primary-user scope stays founder-only or extends to broader
  marketing teams/agencies is undecided in the sources.

## Brand Commitments

- **Name:** ReachBridge.
- **Descriptor:** "Founder-Controlled Partner Experiments"
  (`README.md`); page title "ReachBridge | Startup Distribution Partner
  Desk" (`frontend/index.html`).
- **Product statement:** "Turn public competitor evidence into a founder-
  approved, margin-safe partner experiment, then record outcomes for later
  review." (`README.md`)
- **Voice/commitments:** evidence-first, anti-slop, and honest about
  limits; the founder retains final commercial authority; responsible-AI
  disclosures (public-only data, no fabricated reach, disclosed model
  variance and feed truncation) are part of the product, per `README.md`.
- No logo or brand-asset files exist in the repository (no image/SVG/font
  asset files outside dependencies) — do not claim an established identity
  asset set.

## Evidence on Hand

- `data/demo_snapshot.json` — retained historical public-source snapshot;
  it is not loaded or displayed by the app.
- `benchmark/results_table.md` and `benchmark/results.csv` — one exploratory
  live 3-preset run (Cal.com, PostHog, Dub.co). The single-prompt baseline had
  18 ungrounded claims; full and ablation modes tied on verifiable claims and
  fabricated-quote count. The run does not establish an incremental advantage
  for the full pipeline.
- `tests/` — pytest suites covering deterministic filters, grounding/
  anti-slop, LLM-router failover, graph human-in-the-loop behaviour, the
  server API, and the benchmark.
- `README.md`, `ReachBridge_Project_Blueprint.md`,
  `ReachBridge_Implementation_Plan.md`, and
  `AI_Agents_for_Founders_Challenge_HETIC_2026.md` — product, architecture,
  engineering-mandate, and challenge-constraint documentation.

Absences future work must not fabricate:

- Team roster names/roles are still `TODO` placeholders in `README.md`
  (challenge requires 2–4 members).
- The ≥2 outside-tester timing records are still `TODO` in `README.md` — no
  outside-user time-saving result has been measured. Collect these separately
  for the demo; they are not part of the founder workspace. The 390-minute
  planning default and measured system runtimes are not user-time evidence.
  No tester testimonials, customer claims, or press may be invented.
- The 390-minute manual baseline is an application default for planning. It is
  not external-user evidence and must not be reported as measured time saved.
- No verified audience-reach figures for partners exist unless a founder
  enters them; the product's own rule is to display `unknown`.

## Product Principles

1. **The founder keeps final commercial authority.** Agents automate
   discovery and adversarial verification; humans decide fit, terms, time
   allocation, and overrides at the durable gate.
2. **Evidence over assertion.** If a quote, date, URL, or reach figure was
   not fetched and verified, it is stripped or labelled unknown — never
   presented as fact.
3. **Margin-safe by construction.** Deterministic unit economics cap every
   offer before drafting; negotiation answers come from break-even math,
   not persuasion alone.
4. **Zero-cost equal access.** Runtime must use a currently free provider
   tier or local open-weight model. The deterministic fallback is optional
   and visibly disclosed; paid runtime is out of scope.
5. **Public-only and privacy-respecting.** Discovery uses only public feeds
   and public pages; no private personal data is collected or inferred.
