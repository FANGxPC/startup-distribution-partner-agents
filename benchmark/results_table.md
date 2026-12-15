# ReachBridge Exploratory Live Verification Benchmark

This report records one small, live-source evaluation across three presets and
nine discovered candidates. It is an observed run, not a representative
estimate of general reliability.

## Aggregated Comparison Across All 3 Presets

| Mode | Presets OK | Channel Exists | Active <=45d | Claims w/ Verifiable Source | Fabricated Quotes | Firewall Violations | Verifier Stripped | Runtime (s) |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| `single_prompt_baseline` | 3/3 | 1/9 (11.1%) | 0/9 (0.0%) | 0/18 (0.0%) | 18 | 1 | 0 | 58.42 |
| `ablation_verifier_off` | 3/3 | 9/9 (100.0%) | 9/9 (100.0%) | 26/26 (100.0%) | 0 | 1 | 0 | 369.0 |
| `ablation_critic_off` | 3/3 | 9/9 (100.0%) | 9/9 (100.0%) | 26/26 (100.0%) | 0 | 1 | 0 | 282.95 |
| `full_pipeline` | 3/3 | 9/9 (100.0%) | 9/9 (100.0%) | 26/26 (100.0%) | 0 | 2 | 0 | 537.64 |

## Per-Preset Breakdown

| Preset | Mode | Model | Exists | Active <=45d | Verifiable Claims | Fabricated Quotes | Firewall Violations | Status |
|---|---|---|---:|---:|---:|---:|---:|---|
| Cal.com | `single_prompt_baseline` | `ollama:gemma4:e2b` | 0/3 (0.0%) | 0/3 (0.0%) | 0/6 (0.0%) | 6 | 0 | ok |
| Cal.com | `ablation_verifier_off` | `ollama:gemma4:e2b` | 3/3 (100.0%) | 3/3 (100.0%) | 9/9 (100.0%) | 0 | 1 | ok |
| Cal.com | `ablation_critic_off` | `ollama:gemma4:e2b` | 3/3 (100.0%) | 3/3 (100.0%) | 9/9 (100.0%) | 0 | 1 | ok |
| Cal.com | `full_pipeline` | `ollama:gemma4:e2b` | 3/3 (100.0%) | 3/3 (100.0%) | 9/9 (100.0%) | 0 | 1 | ok |
| PostHog | `single_prompt_baseline` | `ollama:gemma4:e2b` | 0/3 (0.0%) | 0/3 (0.0%) | 0/6 (0.0%) | 6 | 0 | ok |
| PostHog | `ablation_verifier_off` | `ollama:gemma4:e2b` | 3/3 (100.0%) | 3/3 (100.0%) | 9/9 (100.0%) | 0 | 0 | ok |
| PostHog | `ablation_critic_off` | `ollama:gemma4:e2b` | 3/3 (100.0%) | 3/3 (100.0%) | 9/9 (100.0%) | 0 | 0 | ok |
| PostHog | `full_pipeline` | `ollama:gemma4:e2b` | 3/3 (100.0%) | 3/3 (100.0%) | 9/9 (100.0%) | 0 | 1 | ok |
| Dub.co | `single_prompt_baseline` | `ollama:gemma4:e2b` | 1/3 (33.3%) | 0/3 (0.0%) | 0/6 (0.0%) | 6 | 1 | ok |
| Dub.co | `ablation_verifier_off` | `ollama:gemma4:e2b` | 3/3 (100.0%) | 3/3 (100.0%) | 8/8 (100.0%) | 0 | 0 | ok |
| Dub.co | `ablation_critic_off` | `ollama:gemma4:e2b` | 3/3 (100.0%) | 3/3 (100.0%) | 8/8 (100.0%) | 0 | 0 | ok |
| Dub.co | `full_pipeline` | `ollama:gemma4:e2b` | 3/3 (100.0%) | 3/3 (100.0%) | 8/8 (100.0%) | 0 | 0 | ok |

## Interpretation and Limits

- In this run the single-prompt baseline produced 18 ungrounded claims; all
  three multi-step modes reported zero fabricated quotes and all audited
  claims verifiable against the fetched evidence.
- The two ablations reported the same aggregate verifiability and fabricated-
  quote counts as the full pipeline. This run therefore does not demonstrate
  that the critic or verifier improves final metrics over the ablations.
- The full pipeline recorded two firewall violations versus one for each
  ablation and took 537.64 seconds across the three presets. Do not describe it
  as the most reliable or fastest mode based on these results.
- Sources were fetched live, and the sample is small. Feed changes, model
  variance, and the limited candidate count constrain what can be concluded.
- No outside-user task timings are represented here. Model/system runtime is
  not founder time saved. See [HACKATHON_EVIDENCE_PLAN.md](../HACKATHON_EVIDENCE_PLAN.md)
  for the user-test protocol and the next benchmark design.
