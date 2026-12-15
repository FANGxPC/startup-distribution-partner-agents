# HETIC Evidence Plan

## Claim to demonstrate

ReachBridge helps a founder choose one defensible partner experiment from public competitor evidence, while keeping offer economics, uncertainty, and the final decision visible to the founder.

Do not claim a measured reduction in founder time until outside users have completed the same task in both conditions and their actual timings are recorded. The app's 390-minute value is only a planning default. A scan's runtime is system latency, not user time saved.

## Outside-user task protocol

### Participants and setup

- Test with at least two people who are not part of the build team.
- Use a dedicated test workspace or isolated database. Do not mix fixture data with real workspace records.
- Enter the real test startup profile, competitors, and economic assumptions for each test. The workspace no longer preloads a demo profile or scan.
- Use a pseudonym such as `Tester A`; do not record personal or confidential business information.
- Explain that ReachBridge will not send outreach and that the tester can reject any recommendation.

### Task

Give the tester this same task in both conditions:

> Find up to three active public podcast/newsletter partners with a traceable competitor mention. Choose one partner for a margin-safe weekly experiment, identify what remains uncertain, and explain the decision.

1. **Manual condition:** the tester works from public sources without ReachBridge. Start the timer when the task and startup profile are provided. Stop when they have recorded the chosen partner, source evidence, offer decision, and rationale—or record that they could not complete it.
2. **ReachBridge condition:** start from a clean task/run. Start the timer at the same point. Include profile entry, scan latency, evidence review, corrections, and the human decision. Stop at the same completion point—or record non-completion.
3. Counterbalance order: have one tester do manual first and the other use ReachBridge first. Do not coach them through either condition. If help is needed, record what help was given and mark the run as not unassisted.
4. Ask the tester to assess confidence (1–5) and name any unsupported or unclear claim. Keep negative feedback and incomplete attempts in the record.

### Record

Keep a separate research record for pseudonym, startup/task, elapsed minutes, completion in each condition, whether help was needed, confidence (1–5), and whether an unsupported or unclear claim was found. The founder workspace does not collect tester comparisons or calculate user time saved. Use one stable pseudonym per person and calculate a time difference only when both conditions were completed. Put the following in the separate test record:

- date, task/profile version, condition order, and whether the tester finished each condition;
- source references checked, incorrect or unsupported claims found, and any reach value that should have stayed unknown;
- whether the chosen offer respected the supplied margin limits;
- help requested, corrections made, confidence scores, and the tester's comments;
- consent to quote any feedback in the submission. Do not quote without consent.

Report both testers individually with `n=2`; treat the result as directional, not a generalizable average. Do not discard failed or assisted runs. If timing methods differ or a tester does not finish, say so and do not calculate a saving for that pair.

## Benchmark protocol to strengthen reliability evidence

The current benchmark is a live-source exploratory run over three presets and nine candidates. It is too small to establish broad reliability, and its full-pipeline and ablation output metrics are currently tied. Before making a comparative claim:

1. Freeze a versioned set of public evidence pages/RSS entries and record capture time, URLs, and hashes. Keep this evaluation fixture out of real workspace data and label it as a benchmark fixture.
2. Define claim-level checks before running: channel exists, activity date, exact quote/source match, competitor-mention support, margin-cap violation, and correct unknown handling.
3. Run baseline, ablations, and full pipeline against the same candidate/evidence set. Record model/provider, prompt/config version, latency, failures, sample counts, and every denominator.
4. Have a person who did not generate the answers adjudicate disputed claims against the frozen sources. Preserve misses and false alarms, not only successful outputs.
5. If the full pipeline does not outperform a simpler mode on a metric, report that. Do not infer causation from observational channel outcomes or claim reliability beyond the tested fixture.

## Three-minute judge demo

- **0:00–0:20:** State the founder problem and show the startup's economic/time constraints.
- **0:20–0:55:** Open one real public-source reference and show the exact evidence and freshness supporting a candidate.
- **0:55–1:25:** Show one candidate that was rejected or left uncertain, and the deterministic reason. Show margin-safe terms and unknown reach explicitly.
- **1:25–1:55:** Open the cited source, confirm evidence review, then approve or reject one partner with a reason. If a real candidate is critic-flagged, show the separate override acknowledgement. State that this records a decision and does not send outreach.
- **1:55–2:25:** Open the immutable experiment receipt. Show forecast and actuals only where they were entered; otherwise show `unknown`. If no real outcomes have been collected, say so.
- **2:25–3:00:** Show the observed benchmark/test counts, zero-paid-runtime path, limitations, and what evidence is still being collected.

Do not fill the demo workspace with invented tester results, quotes, reach, or outcomes. If a ranking replay is needed before enough real outcomes exist, label it as a benchmark-only fixture and keep it isolated from real workspace data.

## Submission checks

- Confirm the authoritative deadline on the live event page; the local challenge brief records conflicting cutoff times.
- Add the real 2–4-person team roster required by the brief.
- Make the judge path runnable at zero paid API cost and provide the public repository, architecture explanation, AI-use/provider disclosure, and demo video of no more than three minutes.
- Check current provider free-tier terms immediately before submission; do not reuse stale quota numbers from old planning notes.
- Include the two user records and benchmark limitations. Keep the 390-minute planning default separate from measured user-task results.
