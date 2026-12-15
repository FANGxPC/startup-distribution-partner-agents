# ReachBridge — As-Built Product Blueprint

> This file describes the current repository implementation, not the earlier aspirational build plan. Claims about user impact remain unverified until outside-user results are recorded. See [the HETIC evidence plan](HACKATHON_EVIDENCE_PLAN.md) before preparing a demo or submission.

## Product in one sentence

ReachBridge helps a founder turn public evidence of competitor attention into a margin-safe partner experiment that the founder reviews, approves, and later evaluates from recorded outcomes.

## The founder job

1. Enter a startup profile, competitors, unit economics, and available outreach time.
2. Find public podcast/newsletter opportunities and inspect the source evidence and activity signals.
3. Compare proposed offers against deterministic margin guardrails; review the critic’s concerns and any unknowns.
4. Decide, edit, reject, or override with a rationale at a durable human checkpoint. Approval creates a plan and receipt; it does not send anything.
5. Record observed status and available actuals later. Missing actuals remain unknown. Historical signals affect ranking only after enough resolved outcomes.

## What is implemented

- **Discovery and evidence:** Scout, deterministic filtering, evidence analysis, offer strategy, and critic review are orchestrated by LangGraph. Supported channel types are `podcast` and `newsletter`; discovery uses public podcast/RSS/newsletter and blog sources supported by the current feed tools.
- **Deterministic safeguards:** public URL/activity checks, quote grounding, unknown-reach handling, and unit-economics calculations are implemented in Python. Calculations do not fill in absent business inputs.
- **Human approval:** the graph pauses at a persisted checkpoint. The founder can approve, reject, or explicitly override; decisions and rationale are stored. No message is sent externally.
- **Outcome receipt:** approval stores a snapshot of the recommendation, evidence references, founder decision, forecast if supplied, and margin guardrails. Actual minutes, spend, signups, clicks, impressions, and observed status are recorded separately; metrics are produced only when their inputs are present.
- **Conservative learning:** only `published` and `declined` are resolved outcomes. A Beta(1, 1) smoothed channel publication rate can create a bounded ±2-point tie-break after five resolved outcomes for that channel. This is directional observational data, not causal evidence.
- **Runtime:** React frontend, FastAPI backend, LangGraph workflow, and SQLite persistence. Configured free/local provider adapters are Groq, Gemini, OpenRouter, Hugging Face, and Ollama. A deterministic extractive fallback supports zero-key operation. Availability and free-tier limits depend on provider terms at run time.

## Product boundaries

ReachBridge works with public data. It does not scrape private contact details, invent audience reach, treat a forecast as an observed result, or contact a partner without founder approval. Its supported channel types and configured providers are those present in the current code, not every integration listed in older planning documents.

## Evidence currently available

The committed live benchmark covers three startup presets and nine discovered candidates. In that run, the naive single-prompt baseline produced 18 ungrounded quotes; the full pipeline produced 26/26 verifiable claims with no fabricated quotes. However, the verifier-off and critic-off ablations also reported 26/26 verifiable claims and zero fabricated quotes. The full run took 537.64 seconds on the tested local model. This small, live-source benchmark is exploratory: it does not establish that the full stack outperforms the ablations, nor does it establish general reliability. Details and caveats are in [benchmark/results_table.md](benchmark/results_table.md).

The app's `390`-minute manual-work value is a planning default, not a measurement. An automated scan duration is system runtime, not founder time saved. No outside-user time-saving claim should be made until independent users complete the same defined task and their actual timings are recorded. Current evidence gaps and the test method are in [HACKATHON_EVIDENCE_PLAN.md](HACKATHON_EVIDENCE_PLAN.md).

## Not part of the shipped claim

Do not present the earlier proposal's YouTube or GitHub partner types, Streamlit interface, Mistral adapter, live free-tier quota guarantees, multi-gate workflow, or unmeasured 6.5-hour savings as shipped capabilities. They may appear in historical planning notes, but they are not the current product story.
