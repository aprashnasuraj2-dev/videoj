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

## Session 004 — CI recovery and consumer qualification
Date: 2026-12-11. Starting PR head 09d19cc7ea4ec20b5c73f091f5514f4a18b9bcfb verified via PR #79. No merge, deployment, secrets or provider calls. Changes through d98a3a24d443c741df53f0f2c915d8ac5214e006:
- 2eed3c8a6e11b86ba91893e2dfb7502354693922: .github/workflows/sutra-consumer-rebuild.yml installs Rust 1.100.0 with wasm32-unknown-unknown, matching existing browser workflow toolchain; sets RUSTUP_TOOLCHAIN for build.
- 3b1ba3b58a97f759c0dc9186a011ba28fb98f324: apps/sutra-v2/static-headers.mjs permits the exact declared public consumer network path, retains denial of broad/private CORS, credentials, CSP drift and bridge policy.
- d5375be392f9bd0266112f69a637b584f004a46a: apps/sutra-v2/index.html adds new-workspace links to generated build metadata and independent verifier/digest.
- f7c29732401eacc3ed89f51c3676bfd83c022c62: apps/sutra-v2/test/build-contract.test.mjs replaces obsolete product identity and retired-worker expectations with consumer identity, three modes, five named networks, graph compilation, exact CORS and shell absence; retains independent byte/SDK/replay, legacy graph protocol, OCR, license and integrity assertions.
- f054eeda52ab66ce3818d7b75eb33b158487db84 and db8a1e79fa9d4d085f25c6a823a3a00ebca5ee40: apps/sutra-v2/src/consumer/main.mjs distinguishes unsupported/invalid local work from completion, reports actual recalculation outcomes, hides comparison on mode switch and prevents nonlocal comparison submission.
- c358032dc4280e8dccf0c53bdf20d05926c423b0: apps/sutra-v2/test/consumer-browser.mjs runs real Chromium against exact built static artifact; local arithmetic, division by zero, unsupported input, 24/36-month reversal, invalid amount, zero requests in local mode, BYOK missing key, public missing route and no page errors. No live provider or public deployment qualification.
- d98a3a24d443c741df53f0f2c915d8ac5214e006: .github/workflows/sutra-consumer-rebuild.yml adds full build-contract test and new isolated Chromium journey after build.

### Evidence and blockers
- Historical consumer run https://github.com/aprashnasuraj2-dev/videoj/actions/runs/48762208190 job 149904729204: npm ci/unit/syntax succeeded; build exit 1, E0463 missing Rust std target; artifact checks skipped.
- Historical knowledge run https://github.com/aprashnasuraj2-dev/videoj/actions/runs/48762208196 job 149904730071: 88 acceptance tests passed; build artifact created, 25 build-contract tests (14 pass, 11 fail); stale UI, release track, network inventory, exact CORS and offline worker expectations. Browser job 149904730480 had equivalent failures despite correct Rust installation. Downstream qualification skipped. Artifact upload missing files was secondary.
- https://github.com/aprashnasuraj2-dev/videoj/actions/runs/48765144718 at 2eed3c8a6e11b86ba91893e2dfb7502354693922 and https://github.com/aprashnasuraj2-dev/videoj/actions/runs/48765270554 at f7c29732401eacc3ed89f51c3676bfd83c022c62: consumer unit/syntax/npm ci, Rust installation, npm run build and artifact existence/retired-shell absence all successful. These workflows did not yet include full contract/browser checks; no extrapolation to later revisions.
- https://github.com/aprashnasuraj2-dev/videoj/actions/runs/48765483897 at d98a3a24d443c741df53f0f2c915d8ac5214e006: expanded consumer workflow queued at observation; no result claimed.
- Local environment: git ls-remote exact branch fails DNS (Could not resolve host: github.com; exit 128 from git), Rust and rustup not installed (127); Node v22.16.0 available. No local full build or browser execution claimed. Source mutations via GitHub connector. Full legacy browser/ingress/knowledge workflow reconciliation and production blank-input reproduction remain pending. Current graph has planner/analyst/critic only, no actual grounded tool or peer; public manifest still advertises old router and legacy capabilities. No canonical Core integration in local starter, no new live public route, no BYOK live smoke.

### Affected checklist status transitions
| ID | Prior -> current | Evidence, limitation and next action |
|---|---|---|
| MIG-03 | IN_PROGRESS -> IN_PROGRESS | Rust build recovered at 2eed3c8 and f7c2973; full contract suite, exact final revision, cache/rollback and other workflows remain open. |
| MIG-04 | NOT_STARTED -> IN_PROGRESS | main.mjs db8a1e7, browser test c358032; qualify actual browser, keyboard, cancellation and latency; no 200 ms measurement yet. |
| UX-02 | IN_PROGRESS -> IN_PROGRESS | main.mjs db8a1e7 and browser test; explicit local invalid/unsupported and route failure; public availability not proven. |
| UX-05 | IN_PROGRESS -> IN_PROGRESS | comparison actual recalculation feedback, test reversal; canonical Core and assumption/replay still pending. |
| UX-06 | IN_PROGRESS -> IN_PROGRESS | division by zero visible; actual browser and broader Core support pending. |
| UX-09 | IN_PROGRESS -> IN_PROGRESS | local request isolation test authored, not yet executed; no provider requests expected. |
| QA-01 | IN_PROGRESS -> IN_PROGRESS | two intermediate green compilation runs; expanded suite queued and full workflow matrix pending. |
| DP-03 | BLOCKED -> BLOCKED | exact consumer CORS validator and compile contract amended; must reconcile actual default router/model, stale claims, publication and HTTPS. |
| DP-04 | BLOCKED -> BLOCKED | static browser journey does not establish neutral browser live graph execution. |
| DP-05/07/08/12 | BLOCKED -> BLOCKED | grounded site action, peer, real BYOK and public authorized route still absent/unqualified. |
| REL-01 | BLOCKED -> BLOCKED | no release gates cleared in entirety. |

### Current status snapshot (78 registered tasks; latest status supersedes earlier session summaries)
- IN_PROGRESS (19): MIG-01, MIG-03, MIG-04, MIG-06, MIG-07, INF-03, INF-07, INF-11, INF-13, INF-18, UX-02, UX-03, UX-05, UX-06, UX-09, UX-13, UX-14, QA-01, DP-02
- IMPLEMENTED_UNVERIFIED (3): MIG-02, UX-01, UX-12
- BLOCKED (7): REL-01, DP-03, DP-04, DP-05, DP-07, DP-08, DP-12
- VERIFIED (0): none
- NOT_STARTED (49): MIG-05, INF-01, INF-02, INF-04, INF-05, INF-06, INF-08, INF-09, INF-10, INF-12, INF-14, INF-15, INF-16, INF-17, UX-04, UX-07, UX-08, UX-10, UX-11, WEB-01, WEB-02, WEB-03, WEB-04, WEB-05, WEB-06, QA-02, QA-03, QA-04, QA-05, QA-06, REL-02, REL-03, REL-04, REL-05, DP-01, DP-06, DP-09, DP-10, DP-11, DP-13, DP-14, WIN-01, WIN-02, WIN-03, WIN-04, WIN-05, WIN-06, WIN-07, WIN-08

Next objective: check expanded CI results and actual failed logs; retain fixes and qualify exact current head. Reconcile any remaining publication, old browser/ingress workflow and release assets; don't bypass tests. Then implement grounded read-only consumer decision action using canonical Core and exact published graph, reconcile manifest/default router and prove one admitted public inference path. No user keys or publisher secrets in repository. Continue existing master checklist; no duplicate register.
