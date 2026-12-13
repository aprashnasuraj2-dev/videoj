# SUTRA core restructure — qualification record

Date: 2026-12-13  
Implementation candidate: `173837d19bb3cd3233fd357c6d5d2950a681b8d6`  
Base: `4444a6be10182fadb9eeecaf6dbe3deb8344bb97`  
Branch: `feat/sutra-core-restructure`  
Review: draft PR #98  
Production: unchanged

This record closes the engineering implementation scope T01–T14 without converting unavailable external evidence into a pass. Documentation-only commits after the implementation candidate do not change the application/runtime tree.

## Executive result

The restructure is implemented on the existing V3/runtime architecture. SUTRA can now create a controlled two-arm comparison using the same task and fixed route/model, guarantee one selected peer runs, distinguish peer discovery from a validated same-origin MCP read, score both answers locally against one frozen board result, render a neutral side-by-side result, export redacted metadata plus a digest-pinned public fixture, and replay that fixture offline.

The remaining release blockers are operational evidence, not missing substitute features: the public default must be demonstrably admitted and live on the candidate, and the exact candidate CI must finish successfully before promotion. Production is deliberately untouched.

## Task evidence

| Task | Implemented evidence | Current boundary |
|---|---|---|
| T01 | Baseline/main/PR identities, starting source defects and unavailable local toolchain recorded. | Complete baseline; production identity was not mutated merely to inspect it. |
| T02 | `route-state.mjs`; local default; manual Public selection triggers status; stale callback fenced; browser regression updated. | CI result pending. |
| T03 | Existing connections/account architecture retained; provider registry regression covers Otari, Otari EU, OpenRouter, OpenAI, Anthropic, Gemini, Groq, NVIDIA, Cerebras and custom endpoints. | Live accounts are never required by normal CI. |
| T04 | NVIDIA public backend/admission/sealed-credential support ported; UTC admission fix retained; visitor fallback prohibited. | **BLOCKED_LIVE:** no authorized candidate public-default run was performed. |
| T05 | `run-coordinator.mjs`; immutable plan, sequential isolated arms, cancellation, fixed route/model, real runtime total-call ceiling and shared remaining budget. | CI pending. |
| T06 | Required exact peer URL/pins invoked before root synthesis; existing consent, cycle, context and digest validation retained. | CI pending. |
| T07 | Successful peer MCP `tools/call` emits bounded SHA-256 receipt; discovery is separate; raw projected result is opt-in and run-local only. | CI pending. |
| T08 | Shared workspace evaluator supports observed Deadline Desk `structuredContent.calls[]`, ISO offsets, 28-day half-open window, duplicates/expired/ambiguous cases and Dec 20 2026 constraint. | Publisher accuracy is not inferred. |
| T09 | Responsive comparison panels, neutral outcome, source/read/route/usage/calls; built-browser fixture asserts no horizontal overflow at 360 and 1280 and retains screenshots. | CI pending. |
| T10 | `sutra-comparison-record/v1`; fixture pack canonical digest; browser downloads; fresh-browser offline re-evaluation with zero model/network calls; changed fixture refused. | Metadata-only record intentionally cannot reconstruct model answers. |
| T11 | Top actions and general composer retained; Find deadlines prepares but does not contact Deadline Desk until inspection/approval; built-browser fixture drives the full A/B path. | **LIVE PUBLIC EVIDENCE BLOCKED** with T04. |
| T12 | Existing detached Workspace Kit extended with exact shared evaluation modules, synthetic fixture/expected answer, integrity verification and zero-network example. | Optional packaging implemented; no publication/certification claim. |
| T13 | New tests wired into `Validate SUTRA workspace browser`; workspace paths trigger it; controlled browser fixture is mandatory and produces JSON/screenshots. | Exact-head Actions are pending/queued; do not call them passed early. |
| T14 | Candidate isolated in draft PR, application diff inventoried, production untouched, rollback path defined. | **BLOCKED** on exact-head CI plus authorized live-default evidence. |

## Controlled browser acceptance

`apps/sutra-v2/test/comparison-browser.mjs` exercises the built application, not a second frontend:

- starts local-first;
- selects Find deadlines and obtains a synthetic admitted same-origin Public route;
- inspects the exact Deadline Desk URL through the real peer UI and consent boundary;
- loads a synthetic peer manifest/graph and same-origin declared MCP `find_open_calls`;
- runs SUTRA-alone first and the same task with the required peer second;
- observes exactly one MCP board read;
- scores the baseline and peer answer against that one read;
- renders `1 additional record matched`;
- asserts 360px one-column and 1280px multi-column reflow with no horizontal overflow;
- downloads redacted comparison metadata and a public fixture pack;
- asserts the metadata does not contain the QNX answer/source row or a synthetic credential;
- writes `test-output/controlled-comparison-browser.json` and 360/1280 screenshots.

Every external route in this fixture is intercepted. It is **controlled synthetic evidence**, not proof that Deadline Desk or the Public provider is currently live.

## Resource and security mechanisms

- Pair ceiling: 12 total model+tool calls shared by A and B; each arm is also bounded by at most 8 model and 6 tool calls.
- Stop propagates into queued/active arms and existing runtime controllers.
- BYOK comparison refuses automatic routing, role overrides or fallback; route identity pins account ID, provider and model.
- Public comparison pins the admission contract ID and model.
- Read receipt excludes arguments and content; raw board data is only supplied to the local evaluator when explicitly requested by comparison mode.
- Reported token total is numeric only when all constituent model responses report valid usage; otherwise it is `null` / displayed as Unavailable.
- No visitor account is a public fallback and no paid fallback was added.

## CI state at qualification drafting

The prior implementation head `0f77044ce5b0c2c9322cd15fbe62804652355c6e` started the normal PR workflow set, but the GitHub connector reported those runs still queued at the observation points. The final comparison-browser commits supersede that head, so those queued results cannot qualify this candidate.

T13 is therefore **implemented but not yet evidenced as passed** in this record. The release decision must use checks attached to the exact application candidate (or a later documentation-only head with the identical application tree) and keep failures in the denominator.

## Live-vs-fixture release matrix

| Evidence row | Fixture/local | Historical live | Current candidate live |
|---|---:|---:|---:|
| Local plan/computation | implemented | n/a | available without inference |
| BYOK architecture | implemented | earlier separate evidence exists | no credential used in this restructure qualification |
| Required independent peer | controlled built-browser + runtime tests | Dec 13 historical Deadline Desk/BacaJelas observations | not re-contacted |
| Validated peer board read | controlled same-origin MCP fixture | historical Deadline Desk read | not re-contacted |
| Public default inference | synthetic admitted same-origin fixture | separate earlier routes/evidence | **BLOCKED / not claimed** |
| Production deployment | none | existing production only | **not authorized** |

## Rollback

No production rollback is presently required because no deployment, DNS change or merge was performed. Before merge, rollback is simply to close/abandon PR #98 or reset the feature branch. If a future authorized deployment promotes this work, record the prior deployment/build identity first; rollback must restore that compatible deployment and its bindings rather than reusing stale public-funding admission.

## Release decision

**Engineering implementation:** complete for T01–T13 and candidate assembly for T14.  
**Automated qualification:** pending exact-candidate CI.  
**Public-default live qualification:** blocked external prerequisite.  
**Production promotion:** not authorized and not performed.

A green build alone must not clear the live-default blocker. Conversely, an unavailable Public route must not invalidate the working Local/BYOK/product implementation; these are separate readiness decisions by design.
