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
  Hackathon judges and outside testers who must be able to run the product
  unassisted, zero-setup and at zero API cost (see `README.md` Quick Start
  and the demo-snapshot seeding on an empty database).

## Product Purpose

ReachBridge turns hours of weekly distribution-partner hunting into minutes
of verified, margin-safe partner work. Manual partner hunting is documented
at a 390-minute (6.5-hour) weekly baseline; success means a founder can run a
scan, inspect per-partner evidence, pass the human Decision Gate, and export
ready-to-send partner kits — measurably faster than that baseline, with no
fabricated channels, quotes, reach figures, or margin-unsafe offers. The
longer-term success signal recorded in the product is outcome memory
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
- A zero-key deterministic extractive fallback keeps the product runnable
  with no API key at all.

## Operating Context

The weekly ritual the product supports:

1. **Mission setup** — startup profile, 1–2 competitors, LTV/COGS, weekly
   outreach time budget; 3 built-in presets plus custom startup input.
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
Docker/Hugging Face Spaces on port 7860 (`README.md`); on first boot with an
empty database it hydrates `data/demo_snapshot.json` so reviewers can
inspect a real `awaiting_human` run immediately. Optional free-provider keys
are supplied via environment variables, HF Space secrets, or the in-UI
provider drawer — never committed.

## Capabilities and Constraints

Confirmed capabilities (implemented in `server.py`, `src/`, and
`frontend/src/`):

- Live multi-agent verification runs with durable human-in-the-loop
  pause/resume, progress streaming, and audit-log/disclosure export.
- Deterministic dead-channel elimination (>45 days), public-path discovery
  (`/guest`, `/sponsor`, `/partners`, etc.), leverage scoring, and
  break-even/margin math.
- Evidence inspection per partner, agent debate log, Decision Gate briefs,
  partner-kit preview and exports (pitches, pipeline CSV), and weekly
  outcome/tester logging.
- Multi-provider free-tier routing with failover (Groq, Gemini, OpenRouter,
  Hugging Face, Ollama) plus the zero-key extractive fallback; per-run
  token/call telemetry exported as an AI Disclosure Statement.

Hard constraints future work must preserve:

- **$0.00 paid runtime:** free-to-access models, open-weight/local models,
  or the deterministic extractive fallback only; free-tier limits are
  disclosed, not assumed.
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
- **Descriptor:** "Distribution Partner Verification & Deal Workbench"
  (`README.md`); page title "ReachBridge | Startup Distribution Partner
  Desk" (`frontend/index.html`).
- **Tagline:** "Turn hours of weekly partner hunting into minutes of
  verified, margin-safe distribution." (`ReachBridge_Project_Blueprint.md`)
- **Voice/commitments:** evidence-first, anti-slop, and honest about
  limits; the founder retains final commercial authority; responsible-AI
  disclosures (public-only data, no fabricated reach, disclosed model
  variance and feed truncation) are part of the product, per `README.md`.
- No logo or brand-asset files exist in the repository (no image/SVG/font
  asset files outside dependencies) — do not claim an established identity
  asset set.

## Evidence on Hand

- `data/demo_snapshot.json` — authentic Cal.com verification run paused at
  `awaiting_human`, hydrated on first boot against an empty database.
- `benchmark/results_table.md` and `benchmark/results.csv` — live
  3-preset benchmark (Cal.com, PostHog, Dub.co) across baseline and ablation
  modes; the full pipeline records 9/9 channels active and 26/26 claims with
  a verifiable source and 0 fabricated quotes (`README.md` summary table).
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
- The ≥2 outside-tester timing logs are still `TODO` in `README.md` — no
  tester testimonials, time-saved results beyond the documented manual
  baseline (390 min) and measured snapshot/benchmark runtimes, customers,
  or press may be invented.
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
4. **Zero-cost equal access.** The product must run at $0.00 runtime cost —
   free tiers, local open-weight models, caching, or the extractive
   fallback — so any founder or judge can run it without a paid key.
5. **Public-only and privacy-respecting.** Discovery uses only public feeds
   and public pages; no private personal data is collected or inferred.
