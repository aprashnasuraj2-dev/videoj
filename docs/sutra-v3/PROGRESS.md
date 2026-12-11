# SUTRA V3 consumer rebuild — progress register
Date: 2026-12-11. Source baseline videoj 85b8c56b9651db81eeff620e7f482762a043fbd4; llmwork 4df5a26ecdaa7bd598f733a9cc8458f131b6ef33. Branch feat/sutra-consumer-rebuild.
Authority: MASTER-CHECKLIST.md. All unlisted IDs NOT_STARTED. No release or conformance qualification yet.
| ID | State | Evidence / next action |
|---|---|---|
| MIG-01 | IN_PROGRESS | User reports main input no response; source entry/build inspected, exact production reproduction pending. |
| MIG-02 | IMPLEMENTED_UNVERIFIED | index.html replaced, consumer entry/styles; old UI no longer loaded by index. Legacy source remains until safe dependency cleanup. |
| MIG-03 | IN_PROGRESS | Build identity guard adapted; build, legacy CI, cache and rollback checks pending. |
| INF-03 | IN_PROGRESS | Bounded discovery normalization and strict pricing hints in src/consumer/catalog.mjs; transport integration pending. |
| INF-07 | IN_PROGRESS | Pure score and eligibility functions, no live routing yet. |
| INF-11 | IN_PROGRESS | UI uses existing same-origin status/SSE investigation client; no new gateway or public keys configured. |
| INF-13 | IN_PROGRESS | Session-only BYOK uses existing adapter and one user-selected model; discovery and streaming qualification pending. |
| INF-18 | IN_PROGRESS | Source pinned; MIT notice included for adapted discovery/scoring. |
| UX-01 | IMPLEMENTED_UNVERIFIED | New homepage and three selectable modes. |
| UX-02 | IN_PROGRESS | Explicit mode controls and visible errors; live availability unverified. |
| UX-03 | IN_PROGRESS | Runtime event log/counters; full graph visualization and real provider identity pending. |
| UX-05 | IN_PROGRESS | Two-plan exact minor-unit comparison, user inputs; canonical Core integration pending. |
| UX-06 | IN_PROGRESS | Bounded two-term arithmetic starter; expanded Core integration pending. |
| UX-09 | IN_PROGRESS | Local inputs and explicit unsupported request response; offline and provider-network assertions pending. |
| QA-01 | NOT_STARTED | Four pure unit tests passed on byte-identical source blobs (see session evidence below); full build/browser and integration tests pending. |
| REL-01 | BLOCKED | Must qualify live publisher route, spec and all P0 gates. |
## Session 001
Created branch and initial replacement slice plus plan. No production deployment, no secrets supplied, no claim that live routes work. The current investigation graph produces a candidate plan/critique, not live research. Public mode currently relies on the existing configured route; if none, show failure and local mode option. BYOK currently single-provider per run; real multi-provider council routing remains INF-15. Source pruning deferred to preserve independent runtime/test assets; old entry is not mounted.
Next: reproduce baseline failure, run npm ci/build and new tests; fix build/browser regressions. Confirm server deployment topology and provision approved free-tier keys through secret manager; then implement actual provider discovery/routing and use canonical Core for comparison/replay. 
## Evidence entry template
Date | ID | revision | status | command/result or public artifact | blocker | next action.

### Session 001 local unit evidence
2026-12-11 | QA-01 partial | 4a3f5aac403f3773c9cdf583bcec3145cf5c995a | Node v22.16.0 | node --test local.test.mjs | 4 pass, 0 fail. The three files were reconstructed from connector output and git hash-object matched committed blob IDs exactly: local.mjs 921515d113862fa4d9b5c6b96768c41ab363c791; catalog.mjs 94f2d8eaa1730674de158673e85387a4fc8f4074; local.test.mjs 597d1aa3fa7dab359f2573d7f3a2b6b325d09b8e. Full git checkout blocked by DNS (Could not resolve host: github.com). No browser, live-provider, build or conformance pass claimed. Follow-up clarifies comparison defaults are examples, not extracted data; final counters include observed model calls.

## Session 002 — hard frontend reset
Parent a63251b7e74c87ea247c2ce5b04b975f458c385b. Owner explicitly prohibits all old frontend logic in the new deployment. Replaced initial starter visual layout with new composer, constellation, observed work conversation and counters. Removed import of legacy browser-investigation.js; new session.mjs uses package APIs directly, and a new published consumer graph offers candidate answers, not merely plans. Added Vite emitted-module guard, activity reducer tests and IMMERSIVE-UI.md. MIG-02, UX-12: IMPLEMENTED_UNVERIFIED (initial slice); UX-13, UX-14, MIG-06, MIG-07: IN_PROGRESS. No full checkout, new tests, browser or deployment run in this session. Old frontend files and public worker/offline shell remain in repository/build inputs; they are explicitly forbidden in final new deployment and retirement is pending. Real specialist output messages, served-model identity, full routing and animated parent edges remain pending. Do not mark release ready.
Follow-up: build removes the retired root PWA shell and identifies the release as v3-consumer. Dedicated branch CI definition added; no build or workflow result observed yet. MIG-06 remains IN_PROGRESS: no fresh deployment created, and production is unchanged. Old source retirement remains open; the new active entry must not import it.

## Session 003 — Devpost alignment
Reviewed official rules, overview and both launch/current specification blobs. Launch pin confirmed via history. Added DP-01–14 and WIN-01–08 (22 tasks); revised sequence to conformance-first, flagship consumer decision journey and judging-period availability. DEVPOST-ALIGNMENT.md contains source crosswalk, gap evidence and video plan. DP-02 IN_PROGRESS (pins verified, runtime conformance not proven); DP-03/04/05/07/08/12 BLOCKED on release build and missing flagship wiring/route; remaining DP/WIN tasks NOT_STARTED unless evidence later supplied. QA-01 IN_PROGRESS: GitHub Actions run 48762208190 on a76bd1f2c69b8163b3305564359cf0101a91e66c completed unit tests, syntax and npm ci, failed at build, skipped artifact checks. Run 48762208196 failed publication checker; operator/browser/ingress builds also failed. Root cause not known from job summary. Record logs and fix next; do not turn off tests simply to green CI. No implementation or deployment change in this documentation session. Revised plan retains all three modes and clean UI reset.