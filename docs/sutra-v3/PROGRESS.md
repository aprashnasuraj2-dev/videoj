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

## Session 005 — canonical decisions and explicitly grounded consumer review
Date: 2026-12-11. Starting exact PR #79 head 33d91c2f0044222bde95a940124851af849832fc. Code changes through ee40e20e2086854d236cf1f04a8754c26b7d5e42; 20 commits, 15 files changed compared with starting head. No merge, deploy, live provider contact or secret provisioning.

### Implemented changes
- a8b94799ee01d02f4dce8ff76877b9cf98d4c34a, 45e6de233055862f0ff8bd710a22d5c65412500c: new consumer/decision.mjs and decision.test.mjs use canonical exact-quantity Core graph verifier, receipt reuse, dependency closure, independent replay and input/overlap tests.
- bd4ef80852243a4ba186c9cf97afec3ef106f575, 7ca1b7f6e1fc6c0552bff0b7538e8989bdbcf9a6, aa68cee02b8d6867454d09670bb470f737fa1d9a: index.html, consumer/main.mjs, test/consumer-browser.mjs wire actual local decision computation, previous result summary, stale-run fencing, downloadable records and independent replay through public Core SDK.
- 8b62a0ef2698884a25cc0e958f63ee9ca0a4f1ad: include exact declared inputs and explicit promotional branch constraint in decision record; consumer replay reconstructs the expected graph, not merely its arithmetic.
- 949b8d92c0248d546493c83fb1696c659d34d79b, 1b8895abd7f0f7dc36d44ae303248cccf43b3315, 13a44a705a575f6030e2ba40434405ea5d8244fc: consumer/local.mjs, local.test.mjs, main.mjs use canonical Core for supported two-operand arithmetic and remove duplicate comparison evaluator; async completion fenced.
- a9bad842b60d576d45e28950afc2ca4a4e499cba, 7b9bf599f6f3fbfd5ae70f702798dbe6bde3f489, b88a327fd23dc149cbf25e566ddc18f5774103e4: read-only local registered decision capability, dedicated consumer_decision network, manifest entry; only six explicitly approved comparison values, no credentials or other workspace state.
- e3f7edb19341a95157366fd38387c5812a95ab88, 3e0078425f22fff61f0c99b683c737d4b5ef577c, d858c68221030206eb0c27718f2666e456d036bb: exact-path CORS and build contract for new graph; compile refuses when caller does not register site capability.
- 39fa72b48a7a44f6224f2bfdf587d7499a7319cc: decision-tools.test.mjs tests actual registry/runner invocation with a scripted adapter, tool result admission and specialist delegation, rejected unapproved/duplicate/cancelled calls.
- 5050a8a248995d000f04ad192a1de505a2c76776, 01da91607cecacba0826c6bac585048fbe963d68, 493562391be29ee802d8d9747cf2988b68a01a0b: session.mjs, index.html, main.mjs integrate explicit review approval for Public AI or BYOK; separate displayed Core result; missing actual tool result or delegation refuses completion.
- ee40e20e2086854d236cf1f04a8754c26b7d5e42: consumer-browser.mjs adds scripted same-origin SSE fixture through actual browser transport, runtime and local action; verifies 36-month totals influence fixture synthesis and skipped tool yields explicit failure. This is NOT live provider evidence.

### Verification (exact intermediate revisions)
- https://github.com/aprashnasuraj2-dev/videoj/actions/runs/48765751162 at Session 004 ending head: 6/6 consumer tests, 26/26 build contracts, Chromium passed including 0 local network requests, 0 external requests and 0 page errors.
- https://github.com/aprashnasuraj2-dev/videoj/actions/runs/48767092852 at aa68cee02b8d6867454d09670bb470f737fa1d9a: 10/10 consumer tests, 26/26 build contracts, Chromium passed with independent replay of both exported decisions.
- https://github.com/aprashnasuraj2-dev/videoj/actions/runs/48767149058 at 8b62a0ef2698884a25cc0e958f63ee9ca0a4f1ad: 10/10 consumer tests, 26/26 build contracts, Chromium passed; local/external requests and page errors all 0.
- https://github.com/aprashnasuraj2-dev/videoj/actions/runs/48767539369 at 13a44a705a575f6030e2ba40434405ea5d8244fc: 9/9 consumer tests, 26/26 build contracts, production compilation and Chromium passed; redundant standalone comparison test replaced by canonical decision tests. Independent Core replay true; local/external requests and page errors all 0.
- New grounded capability runs https://github.com/aprashnasuraj2-dev/videoj/actions/runs/48767863638, https://github.com/aprashnasuraj2-dev/videoj/actions/runs/48768080245 and https://github.com/aprashnasuraj2-dev/videoj/actions/runs/48768209441 queued at observation. No pass or live model claim. Retrieve exact results next; fix first real failure. All executions above are GitHub Actions evidence, not a local full checkout.

### Affected status transitions and limitations
| ID | Prior -> current | Evidence / remaining acceptance |
|---|---|---|
| MIG-03, QA-01 | IN_PROGRESS -> IN_PROGRESS | Exact prior head passed expanded CI; new final head queued, legacy workflow matrix, cache/rollback still open. |
| MIG-04, UX-02, UX-05, UX-06, UX-09 | IN_PROGRESS -> IN_PROGRESS | Canonical calculations, actual browser and independent replay passed at 13a44a7; broader grammar, cancellation, UX timing/accessibility, latest-head qualification and other cost dimensions pending. |
| MIG-05 | NOT_STARTED -> IN_PROGRESS | New graph declaration, exact CORS and compile tests; HTTPS/public release identity still unverified. |
| UX-07, UX-10 | NOT_STARTED -> IN_PROGRESS | Export, independent arithmetic replay and previous/current results; broader evidence provenance, revision history/export, uncertainty and contradiction handling pending. |
| DP-05 | BLOCKED -> IN_PROGRESS | Registered read-only Core action and explicit approval wired into real browser session; scripted qualification queued, live actual tool call still blocked by provider availability. |
| WIN-02 | NOT_STARTED -> IN_PROGRESS | Local comparison reversal and export qualified; grounded agent branch implemented/unverified, meaningful external peer and independent full decision replay remain pending. |
| INF-01 | NOT_STARTED -> IN_PROGRESS | Inspected services/sutra-api/inference.js, worker.js, wrangler.jsonc, README and deployment README: existing hosted profiles OpenAI/Gemini/Groq/OpenRouter, exact fixed route, checked-in inference disabled with empty model allowlist. No actual account entitlement, configured credentials or available quota verified. |
| DP-03/04/07/08/12, REL-01 | BLOCKED -> BLOCKED | No live public route or deployed conformance. Manifest still has inherited router/action claims; need clean publication reconciliation. |

### Important decisions and unresolved limits
- Compare assumes same currency, fixed period rates, Plan A setup, zero Plan B setup/additional charges (explicit UI disclosure); broader fee/discount schemas and automatic break-even discovery still pending. The 34-month tie is covered by a deterministic fixture, not an automatic break-even solver. Numeric graph units are declared minor units, not general currency semantics.
- Browser review is opt-in from a valid local result. Preparing a review switches to an explicitly selected Public AI/BYOK mode without making a network request; the approval preview precedes Explore. New graph requires caller local capability; generic consumer graph stays separate. Same-owner, scripted or fixture results are not independent adoption or live inference.
- Existing publicAdapter accepts publisher-funded configuration but does not yet prove free-only eligibility; do not enable the deployed public route before documented model/account eligibility, server-side spending and quota controls, exact provider policy and real smoke. Existing checked-in gateway remains disabled. Do not publish a working default router/model claim without evidence.
- No changes to canonical runtime kernel, legacy UI retirement, provider credentials, gateway configuration, or production alias. No claimed one-hour elapsed duration.

### Current status snapshot (78 registered tasks)
- IN_PROGRESS (25): MIG-01, MIG-03, MIG-04, MIG-05, MIG-06, MIG-07, INF-01, INF-03, INF-07, INF-11, INF-13, INF-18, UX-02, UX-03, UX-05, UX-06, UX-07, UX-09, UX-10, UX-13, UX-14, QA-01, DP-02, DP-05, WIN-02
- IMPLEMENTED_UNVERIFIED (3): MIG-02, UX-01, UX-12
- BLOCKED (6): REL-01, DP-03, DP-04, DP-07, DP-08, DP-12
- VERIFIED (0): none
- NOT_STARTED (44): INF-02, INF-04, INF-05, INF-06, INF-08, INF-09, INF-10, INF-12, INF-14, INF-15, INF-16, INF-17, UX-04, UX-08, UX-11, WEB-01, WEB-02, WEB-03, WEB-04, WEB-05, WEB-06, QA-02, QA-03, QA-04, QA-05, QA-06, REL-02, REL-03, REL-04, REL-05, DP-01, DP-06, DP-09, DP-10, DP-11, DP-13, DP-14, WIN-01, WIN-03, WIN-04, WIN-05, WIN-06, WIN-07, WIN-08

Next: retrieve expanded grounded CI, fix/qualify exact head; reconcile obsolete manifest actions and default-router identity against actual deployment policy, inspect and adapt pinned llmwork provider discovery/admission, then qualify one operator-authorized free route, real grounded tool/delegation and caller-local approved external peer. Preserve all three modes, no old UI in final deployment, real telemetry, canonical Core and consent. Continue the single checklist and progress register.

## Session 006 — honest publication, free admission, discovery and neutral consumer
Date: 2026-12-11. Actual starting PR #79 HEAD 627e720d0186a6cec5acf312cbe72030fc5c2c69; one intervening legitimate README.md-only commit since Session 005, retained. Seven atomic code commits through 6d1071ca646584e3551601650ffd58ab07bd921d, 32 changed files compared with that starting revision. No merge, deployment, provider credentials, live provider calls or elapsed-one-hour claim.

### Changes and exact revisions
- d1ffea81090c236ed784fb01eec99d8f7fe451f6: canonical manifest lists consumer and consumer_decision only; same-origin /api/v1 candidate, explicitly unavailable, no default model; removes old Otari claim, stale peer advertisement and three unimplemented workspace hooks; keeps seven read-only public Core/knowledge actions. links.json, agent-mcp.json, two .well-known documents and bridge manifest aligned. Historical graph files remain temporarily for independent regression; not advertised. Contract tests retain scoped CORS/bridge/SDK checks. Prior peer graph compile now requires explicit caller binding in fixture.
- eafbbb22cf36bf55823bdee2d782f1c1a2239e73: server free-admission.js, Worker inference/status, private Wrangler config, consumer public-status.mjs/session, browser and unit tests. Exact provider/model and credential HMAC binding; operator-attested evidence digest, zero-fee and zero-spend policy, chat/tools/SSE/usage, recent timestamp/expiry, quota ceilings. Private V3 config enables strict policy but leaves inference disabled. Browser requires explicit status evidence and version header, server requires it before body/quotas, configuration pin includes evidence. Legacy funded contract remains outside V3 profile; no fallback.
- c53a544092ef8982844a046a396c9f9586775329: shared catalog.js and operator-only provider-catalog.js, fixed approved Groq/Gemini/OpenRouter GETs, normalized metadata, context/tool hints, duplicate conflicts, partial pagination, no inferred entitlement, 15-minute observation TTL; no arbitrary destinations, logs of keys or raw errors. Standalone discovery CLI and tests; inspected pinned llmwork error classification, router, fallback, built-in discovery and quota architecture. CI exposed strict-parser ceiling mismatch.
- 6ea58052d09124295dede6eebf5a428b6a15dd6c: align transport/strict parser to 256 KiB, reject credential echo identifiers, recheck admission before reservation and provider dispatch, refuse allowance crossing UTC quota reset; tests. No weakening of shared strict JSON scanner.
- 7be94697540d17caddef9fecbffaf6462f616da9: neutral Chromium harness consumes actual built consumer graph instead of obsolete investigation, unchanged upstream runner and consumer script, exact manifest/graph SHA-256, retired network refusal, credentialless separate approvals and CORS; add full existing inference test suite and neutral journey to consumer CI.
- 0907a114e903cc9eba43f2b6e629a02ce5402b50: shared provider-errors.js, fixed-route sanitized upstream authentication/payment/forbidden/missing model/quota/unavailable categories, bounded Retry-After; no automatic retries or paid fallback. Client/runtime preserve error categories, server fixture verifies exact endpoint, model, no raw upstream body and release of leases; operator runbook updated.
- 6d1071ca646584e3551601650ffd58ab07bd921d: browser requires grounded graph digest equals local exported graph; missing free evidence refuses even configured status before model requests. Exact capability array validation. UI labels selected provider/model rather than asserting actually served identity.

### Actual verification
- Session 005 final run https://github.com/aprashnasuraj2-dev/videoj/actions/runs/48768660710, job 149926854315: 12/12 consumer tests, 27/27 build contracts, actual Chromium scripted grounding (5 scripted model calls across positive/negative paths), tool omission refusal, independent replay, 0 local requests, 0 external requests, 0 page errors. All other previously queued runs 48767863638, 48768080245, 48768209441 completed success.
- https://github.com/aprashnasuraj2-dev/videoj/actions/runs/48772154538 at d1ffea8: 12/12 consumer, 27/27 contracts, Chromium passed.
- https://github.com/aprashnasuraj2-dev/videoj/actions/runs/48772484740 at eafbbb2: 13/13 consumer, 6/6 admission/status tests, 27/27 contracts, production build and Chromium passed.
- https://github.com/aprashnasuraj2-dev/videoj/actions/runs/48772897508 at c53a544: FAILED, 16/17 consumer/catalog tests; CATALOG_JSON from maxChars exceeding strict-json.js 262144 ceiling; later jobs skipped. Fix retained, no assertions suppressed.
- https://github.com/aprashnasuraj2-dev/videoj/actions/runs/48773105238 at 6ea5805: 18/18 consumer/catalog, 7/7 admission/status, 27/27 build contracts and Chromium passed.
- https://github.com/aprashnasuraj2-dev/videoj/actions/runs/48773263604 at 7be9469: 18/18 consumer/catalog, 68/68 server, 27/27 build-contract tests, production build, consumer Chromium and independent neutral Chromium: 60/60 assertions, 15 scenarios, no failures.
- https://github.com/aprashnasuraj2-dev/videoj/actions/runs/48773525341 at 0907a11 (job 149943458224): 18/18 consumer/catalog, 69/69 server, 27/27 build-contract tests (114 total), production compilation, consumer Chromium and neutral Chromium passed, 60/60 independent assertions in 15 scenarios. No external requests in the consumer fixture, 0 local-mode requests, 0 page errors. Neutral test uses separate loopback origins, not public HTTPS.
- https://github.com/aprashnasuraj2-dev/videoj/actions/runs/48773700991 — run 48773700991 at 6d1071ca646584e3551601650ffd58ab07bd921d: completed, conclusion success. No additional success claimed. Actual log summary: ["2026-12-11T11:30:34.9737935Z ℹ tests 18","2026-12-11T11:30:34.9739335Z ℹ pass 18","2026-12-11T11:30:34.9740049Z ℹ fail 0","2026-12-11T11:31:05.3627972Z ℹ tests 69","2026-12-11T11:31:05.3635916Z ℹ pass 69","2026-12-11T11:31:05.3640113Z ℹ fail 0","2026-12-11T11:31:19.4771123Z ℹ tests 27","2026-12-11T11:31:19.4771708Z ℹ pass 27","2026-12-11T11:31:19.4772392Z ℹ fail 0","2026-12-11T11:31:46.5898898Z {\"fixture\":\"built-consumer-static-no-credentials\",\"localArithmetic\":true,\"localInvalid\":true,\"localUnsupported\":true,\"comparisonReversal\":true,\"independentCoreReplay\":true,\"scriptedGroundedBrowser\":true,\"scriptedModelCalls\":5,\"toolOmissionRefused\":true,\"matchingLocalGraph\":true,\"missingFreeAdmissionRefused\":true,\"localRequests\":0,\"byokMissingKey\":true,\"publicUnavailable\":true,\"externalRequests\":0,\"pageErrors\":0}","2026-12-11T11:31:48.9425819Z NEUTRAL_CONFORMANCE {\"assertions\":{\"passed\":60,\"failed\":0,\"total\":60},\"scenarios\":15,\"failures\":[],\"revision\":\"6d1071ca646584e3551601650ffd58ab07bd921d\"}"]
- Commands are those executed by exact GitHub Actions workflow: node --test apps/sutra-v2/src/consumer/*.test.mjs packages/sutra-inference/provider-catalog.test.mjs; node --test services/sutra-api/test/free-admission.test.mjs services/sutra-api/test/status-config.test.mjs services/sutra-api/test/inference.test.mjs; npm ci --prefix apps/sutra-v2; pinned Rust 1.100.0 wasm target; npm run build --prefix apps/sutra-v2; npm run test:contract --prefix apps/sutra-v2; node apps/sutra-v2/test/consumer-browser.mjs; node tools/sutra-neutral-consumer/browser.cjs --v2-dist. No local full checkout asserted.

### Checklist transitions
- MIG-05, DP-02, DP-05, UX-02, UX-03, QA-01, INF-01/03/07/11/18, WIN-02: IN_PROGRESS -> IN_PROGRESS; actual publication and fixture evidence improved, full deployed acceptance still outstanding.
- INF-02/04/05/06/08/09/10/16: NOT_STARTED -> IN_PROGRESS. Implemented strict operator-attested admission, private credential binding, fixed metadata discovery, observed TTL, classified faults and caps; live pricing/terms/account authorization, per-minute/token quota, real capability smoke, health refresh, multiple providers and bounded failover remain pending.
- DP-04: BLOCKED -> IN_PROGRESS. Independent neutral browser loads actual compiled public consumer manifest and graph; actual caller-owned fixture delegation qualifies local compatibility only. No public HTTPS or live provider yet.
- WEB-01, QA-03, DP-10, WIN-04: NOT_STARTED -> IN_PROGRESS. Independent reference/consumer fixture, adverse graph and policy cases, ground-tool omission and local replay now tested; broader mandatory conformance and independent developer adoption pending.
- DP-03/07/08/12, REL-01: BLOCKED -> BLOCKED. No authorized default model, public inference or peer deployment. Do not mark mandatory gates verified from fixture evidence.

### Remaining blockers and deliberate decisions
- Strict initial admission accepts exactly one hosted model for Groq, Gemini or OpenRouter. NVIDIA/Cerebras, self-hosted and other profiles await explicit qualification. No actual publisher credential, account dashboard/free eligibility, provider-enforced zero-charge configuration, terms authorization, remaining upstream quota or successful bounded live smoke observed. Private Worker still disabled. No invented default model/router metadata.
- Catalog is metadata only, at most 256 KiB, 500 normalized models, one page; larger catalog refused, Gemini nextPageToken means incomplete. No automatic entitlement or model activation. No real discovery requests were made with credentials.
- One-hour admission TTL is deliberately conservative; a production-safe authorized refresh/health and shared account quota mechanism is necessary for multi-day judging availability. Current record is operator attestation, not cryptographic provider evidence; local quota ceilings do not establish upstream RPM/TPM/shared external use. No automated health probing or paid fallback. No claim exact served model from selected route.
- Current public graph has no peer binding until actual approved second-origin path is wired. The legacy guide and graph sources remain available for compatibility work, but no consumer manifest claim that they are supported. Physical UI/source/public-asset retirement and legacy operator/ingress workflows still open. No deployed CORS, HTTPS, rollback or outside-builder adoption.
- Reconfirm official Devpost terms/deadline before release. The release/score remains unqualified.

### Current status snapshot (78 registered tasks; supersedes older entries)
- IN_PROGRESS (38): MIG-01, MIG-03, MIG-04, MIG-05, MIG-06, MIG-07, INF-01, INF-02, INF-03, INF-04, INF-05, INF-06, INF-07, INF-08, INF-09, INF-10, INF-11, INF-13, INF-16, INF-18, UX-02, UX-03, UX-05, UX-06, UX-07, UX-09, UX-10, UX-13, UX-14, WEB-01, QA-01, QA-03, DP-02, DP-04, DP-05, DP-10, WIN-02, WIN-04
- IMPLEMENTED_UNVERIFIED (3): MIG-02, UX-01, UX-12
- BLOCKED (5): REL-01, DP-03, DP-07, DP-08, DP-12
- VERIFIED (0): none
- NOT_STARTED (32): INF-12, INF-14, INF-15, INF-17, UX-04, UX-08, UX-11, WEB-02, WEB-03, WEB-04, WEB-05, WEB-06, QA-02, QA-04, QA-05, QA-06, REL-02, REL-03, REL-04, REL-05, DP-01, DP-06, DP-09, DP-11, DP-13, DP-14, WIN-01, WIN-03, WIN-05, WIN-06, WIN-07, WIN-08

Next: retrieve latest-head CI; fix any exact failure. Obtain owner-approved provider account free-tier and zero-charge evidence and explicit bounded smoke authorization, not secrets in chat. Qualify a real single route in staging without changing production; implement scoped quota/health refresh, then real peer decision contribution, MCP and BYOK streaming. Continue unblocked deterministic/general comparison, neutral and legacy retirement work in parallel if live credentials unavailable. Maintain one checklist and register.
