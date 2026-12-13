# SUTRA — core engineering restructure
Authority: SUTRA_Core_Engineering_Plan.pdf, 2026-12-13, pages 5–11, as amended by the owner: no hiring, recruitment, outreach, pilot participant or human-testing tasks. This replaces every earlier execution checklist. Earlier progress and checklists are historical evidence only. Reuse the active V3 application and existing shared packages; no new frontend or runtime rewrite.

Baseline: main `4444a6be10182fadb9eeecaf6dbe3deb8344bb97`; isolated branch `feat/sutra-core-restructure`. Open PRs #91 (public inference), #92 (required peer), #80 (living outcomes) are reference candidates, not approved merges. Verify deployment identity and baseline commands before changing production code. No status is considered passed merely because an earlier revision passed.

## Work orders
| ID | Priority | Dependencies | Work and exit criterion | Status |
|---|---|---|---|---|
| T01 | P0 | — | Capture current source/build identity, pending branches, automated build/test baseline and automated browser journeys for Local/Public/BYOK, demos, studio, networks, briefs, revision and export. Record unavailable prerequisites. | IN_PROGRESS |
| T02 | P0 | T01 | Repair route state and recovery in existing consumer shell. Separate selection, availability, readiness and active run; local example works without keys, draft preserved, no stale callback or automatic dispatch. | OPEN |
| T03 | P0 | T02 | Preserve all registered BYOK providers, permitted endpoint/model, hosted authorization, disconnect, native adapters, catalog, pools, paid opt-in and limits. Synthetic coverage for all; distinct live evidence. | OPEN |
| T04 | P0 | T01 | Qualify existing publisher route and quota/admission/expiry/cancel contract. Real default response and tool call without visitor key, otherwise BLOCKED; no visitor fallback. | OPEN |
| T05 | P0 | T02,T03 | Isolated immutable A/B plan; same task, rubric, fixed route/model, root graph; isolated histories, controllers and tool state; shared budget, cancellation, no silent fallback. Mark missing arms or route drift incomplete. | OPEN |
| T06 | P0 | T05 | Reuse existing approved peer path for exactly one required named peer, pinned artifacts, validated completion, denial and change handling; preserve normal optional and nested behavior. | OPEN |
| T07 | P0 | T06 | Emit bounded run-linked read receipts from successful declared peer reads; separate discovery, valid empty data and failures; redact arguments and keep raw records temporary. | OPEN |
| T08 | P0 | T07 | Deterministic 28-day UTC deadline-window checks against a common frozen board response after both arms; deduplicate, score missing/ambiguous as unknown; translation date December 20, 2026 constraint. No stylistic human evaluation. | OPEN |
| T09 | P0 | T05,T08 | Responsive side-by-side output with facts, conflicts, source, observed read, actual route, timing, tokens and logical calls; neutral delta and unknowns; accessible automated 360/1280px checks. | OPEN |
| T10 | P0 | T07,T08 | Versioned comparison metadata and opt-in public fixture export; offline deterministic replay, digest mismatch and legacy record compatibility; no credentials or raw private content. | OPEN |
| T11 | P0 | T09,T10 | Find deadlines, Use my key, Try locally, general composer; concise approval and model display; editable local plan example and clearly labeled synthetic demos. | OPEN |
| T12 | P1 | T10 | Optional reusable offline evaluation kit using shared check functions, public synthetic sample, expected results, version, license and quick start. No participant recruitment or external testing. | OPEN |
| T13 | P0 | T02–T11 | Automated unit, regression, Chromium and build tests, including stale status, missing usage, errors and cancellation. No production calls in normal CI. | OPEN |
| T14 | P0 | T04,T13 | Identifiable candidate, preview verification, inventory, rollback; automated hosted verification when authorized. Separate local, preview, live default, BYOK and production evidence. No production promotion without release authority. | OPEN |

## Invariants
- Keep `apps/sutra-v2/`, current consumer shell, `executeSession`, `runNetwork`, and existing runtime, inference, consent, workspace and knowledge packages. Extend rather than duplicate; ordinary sessions remain compatible.
- Preserve both published networks, general workspace, local Core, Public AI and all BYOK controls. No disabled route treated as runnable. No secret exposure, unapproved paid inference, private data transfer or replacement of live responses with fixtures.
- Comparison: one approved peer, two sequential isolated arms, up to eight model and six tool calls per arm and twelve shared model calls; apply stricter limits first. No automatic whole-pair retry. Count actual route, participation and reads; unknown usage is unknown.
- Automated verification only. No hiring, recruiting, outreach, interviews, human testing or human evaluation deliverables. Keep commercial assumptions explicitly unvalidated; submission and production authorization remain external boundaries rather than engineering tasks.
- Prioritize P0; drop optional packaging first. Continue unblocked fixture-backed engineering if live entitlement or partner availability is missing.

## Baseline and release evidence
Run from repository root using the pinned toolchain: `npm run build:pages`, `npm run test:knowledge`, `npm run test:investigation-browser`, and changed package CI; after T13, `node --test apps/sutra-v2/test/comparison.test.mjs`.
Record exact revision, environment, commands/counts, fixture or live status, expected/actual, redacted evidence and rollback. Keep failed assertions in denominator. Product usability does not prove competition readiness. Do not infer public-service entitlement from a developer call.

## Initial observations
- Source main pinned above; open PR #91 and #92 require diff review before porting.
- Existing `apps/sutra-v2/index.html` initially checks Public AI. Existing `main.mjs` only refreshes status in public mode; T02 requires an automated regression and a coherent state fix, not a speculative rewrite.
- Production build identity and baseline test execution not yet verified.
