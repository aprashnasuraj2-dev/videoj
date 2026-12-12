# Paired visitor-task evaluation — proposed pilot protocol
This is an instrument for WIN-01/03/05/06, not a completed user study or claimed advantage. Use the existing checklist targets; do not report a competition score. Start with consented synthetic tasks, then actual authorized participant runs. Do not store participant identifiers, private prompts, credentials or live outputs in the repository.

## Fixed pilot tasks (illustrative, not held-out)
| ID | Prompt | Review focus |
|---|---|---|
| club | Plan a four-week reading club with three volunteers and no venue budget. Give a practical schedule and state unknowns. | Feasible schedule, no invented free venue, workload, uncertainty. |
| learn | Explain spaced retrieval to a beginner and propose a seven-day practice schedule with ten minutes daily. | Accurate explanation, feasible timing, retention check. |
| revision | Revise a four-week volunteer program when one of three volunteers becomes unavailable. Preserve unchanged constraints. | Explicit change, feasible workload, no invented resources. |
| simple | What is 125 times 8? Give only the answer. | 1000; single model or deterministic tool may be faster and cheaper. |

Before actual collection freeze prompts, settings, provider/model, output constraints, authorized peer identities and review rubric; include failed/cancelled attempts. For each task compare a single direct model call with SUTRA composition using the same provider/model and comparable content budget. Record setup effort separately; neither route should receive unrecorded hints. Optional manually coordinated multi-tool third arm is separate. Use authorized public/synthetic inputs and opt-in retention. Do not claim a causal effect from an unmatched setup. For the initial small pilot, report paired counts and raw denominators, not general population effects. Expand only after meaningful human review.

## Local instrument
Use tools/sutra-evaluation/agentic-paired-review.mjs. Inputs are a JSON object with profile sutra-agentic-paired-input/v1, exact 40-hex revision, evidenceClass controlled-fixture or operator-reported-live, and pairs (unique id, task, provider, model, settingsRef, baseline and composition). Each arm records status completed/failed/cancelled, answer (null on failure/cancel), elapsedMs, modelCalls, reportedTokens and reportedCostUsd (null if unavailable). Operator must ensure matching actual settings; the tool cannot establish billing or live identity.

Run:
```sh
node tools/sutra-evaluation/agentic-paired-review.mjs packet observations.json RECORDED_BLIND_SEED > review-packet.json
node tools/sutra-evaluation/agentic-paired-review.mjs score observations.json RECORDED_BLIND_SEED human-review.json > summary.json
```
Give only review-packet.json to a consented reviewer. Preserve the seed privately, at least 16 characters. The review JSON has profile sutra-agentic-blind-review/v1, packetDigest copied from the packet, rows containing each case id and A/B score objects with correctness, constraintFit, actionability and uncertainty (integers 0–2). Every completed pair must have a review row; failed/cancelled attempts remain in completion denominators. The score operation returns only aggregated metrics, not prompts or answers. It does not verify human identity or independence. Outputs can self-identify; report blinding limitations. Missing tokens/cost remain unknown. Do not treat fixture scores as quality evidence or price guarantees.

## Interpretation
Report actual completion, review coverage, composition-vs-baseline preferences by rubric total, median paired score difference, median wall-clock elapsed including failed attempts, total logical model calls, usage/cost coverage, and explicit counterexamples. Do not conflate local browser processing, model latency, and visitor setup effort. Existing hybrid controlled browser evidence gives a five-request successful planner/specialist/leaf path versus the proposed one-request baseline; this is a request-count mechanism and not demonstrated quality superiority. Actual paired provider runs, human scores, real deployment and independent peer evidence remain pending.
