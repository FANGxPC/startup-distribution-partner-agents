# ReachBridge Live Verification Benchmark

## Aggregated Comparison Across All 3 Presets

| Mode | Presets OK | Channel Exists | Active <=45d | Claims w/ Verifiable Source | Fabricated Quotes | Firewall Violations | Verifier Stripped | Runtime (s) |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| `single_prompt_baseline` | 3/3 | 1/9 (11.1%) | 0/9 (0.0%) | 0/18 (0.0%) | 18 | 0 | 0 | 29.89 |
| `ablation_verifier_off` | 3/3 | 9/9 (100.0%) | 9/9 (100.0%) | 25/25 (100.0%) | 0 | 0 | 0 | 187.88 |
| `ablation_critic_off` | 3/3 | 9/9 (100.0%) | 9/9 (100.0%) | 25/25 (100.0%) | 0 | 0 | 0 | 129.13 |
| `full_pipeline` | 3/3 | 9/9 (100.0%) | 9/9 (100.0%) | 25/25 (100.0%) | 0 | 0 | 0 | 295.64 |

## Per-Preset Breakdown

| Preset | Mode | Model | Exists | Active <=45d | Verifiable Claims | Fabricated Quotes | Firewall Violations | Status |
|---|---|---|---:|---:|---:|---:|---:|---|
| Cal.com | `single_prompt_baseline` | `ollama:gemma4:e2b` | 0/3 (0.0%) | 0/3 (0.0%) | 0/6 (0.0%) | 6 | 0 | ok |
| Cal.com | `ablation_verifier_off` | `ollama:ollama:gemma4:e2b` | 3/3 (100.0%) | 3/3 (100.0%) | 8/8 (100.0%) | 0 | 0 | ok |
| Cal.com | `ablation_critic_off` | `ollama:ollama:gemma4:e2b` | 3/3 (100.0%) | 3/3 (100.0%) | 8/8 (100.0%) | 0 | 0 | ok |
| Cal.com | `full_pipeline` | `ollama:ollama:gemma4:e2b` | 3/3 (100.0%) | 3/3 (100.0%) | 8/8 (100.0%) | 0 | 0 | ok |
| PostHog | `single_prompt_baseline` | `ollama:gemma4:e2b` | 0/3 (0.0%) | 0/3 (0.0%) | 0/6 (0.0%) | 6 | 0 | ok |
| PostHog | `ablation_verifier_off` | `ollama:ollama:gemma4:e2b` | 3/3 (100.0%) | 3/3 (100.0%) | 8/8 (100.0%) | 0 | 0 | ok |
| PostHog | `ablation_critic_off` | `ollama:ollama:gemma4:e2b` | 3/3 (100.0%) | 3/3 (100.0%) | 8/8 (100.0%) | 0 | 0 | ok |
| PostHog | `full_pipeline` | `ollama:ollama:gemma4:e2b` | 3/3 (100.0%) | 3/3 (100.0%) | 8/8 (100.0%) | 0 | 0 | ok |
| Dub.co | `single_prompt_baseline` | `ollama:gemma4:e2b` | 1/3 (33.3%) | 0/3 (0.0%) | 0/6 (0.0%) | 6 | 0 | ok |
| Dub.co | `ablation_verifier_off` | `ollama:ollama:gemma4:e2b` | 3/3 (100.0%) | 3/3 (100.0%) | 9/9 (100.0%) | 0 | 0 | ok |
| Dub.co | `ablation_critic_off` | `ollama:ollama:gemma4:e2b` | 3/3 (100.0%) | 3/3 (100.0%) | 9/9 (100.0%) | 0 | 0 | ok |
| Dub.co | `full_pipeline` | `ollama:ollama:gemma4:e2b` | 3/3 (100.0%) | 3/3 (100.0%) | 9/9 (100.0%) | 0 | 0 | ok |
