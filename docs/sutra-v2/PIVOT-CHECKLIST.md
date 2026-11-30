# SUTRA — Open Core + Workspace | sole active pivot checklist

**Authority:** This is the only active SUTRA product/engineering execution queue. User-approved pivot, 2026-11-30. "Continue with SUTRA" means continue this revision, on `feat/sutra-open-core-pivot` until integrated into main; thereafter start from exact current main and this checklist. Never resume a retired queue by its old cursor. One canonical product; directory names and release identifiers remain historical compatibility details.

**Product:** SUTRA Core is reusable computational infrastructure for Understand · Challenge · Acquire · Compute · Revise · Replay. SUTRA Workspace is the finished objective-first flagship built on that same core. Intelligence belongs to everyone. Capabilities belong to the open web. Preserve → consolidate → expose → prove → polish. No new frontend framework, duplicate solver, speculative universal 3D, generic app generator or forced six-agent ceremony.

**Baseline:** `70f3d0ebe312bb1d8b22537722791bdc031d5ecb` (main at pivot inspection). Exact-head check-runs observed: 8 successful, 1 failed (knowledge). This is NOT a green baseline. Investigate the failure before release/merge qualification. Production health, actual provider routes and public interoperability require separate evidence. This checklist does not authorize deployment, paid services, DNS, outreach or submission.

**Retired registers:** MASTER-CHECKLIST.md, CHECKLIST.md, DEVPOST-PRE-RELEASE.md, ROADMAP.md, EVENT-HORIZON.md, earlier phase/task ledgers, progress.json/roadmap.json and all docs/sutra legacy checklists/queues remain immutable-scope evidence/compatibility inventories, not work selection authorities. Preserve their IDs, failures, verification references and machine-audit invariants. No old pending cursor has execution authority. Historical automation may validate archived evidence, but must never select product work. Incorporate any unresolved safety or competition gate into this queue explicitly; do not discard it by omission.

**Status:** [ ] open; [~] single active dependency-ready task; [!] external blocker; [x] accepted with exact revision, evidence class and artifact link. Implemented but unverified stays open. Targets below are engineering gates, not claims of actual score. A dependency is satisfied only by scoped acceptance; work on independent tasks may proceed while the active gate is being resolved. No duplicate implementation. Use existing test suites before adding focused regressions.

## A. Release integrity and mandatory conformance (P0)

- [~] `PIV-001` Investigate failed knowledge check at baseline, reproduce and classify root cause; record exact check/job logs, regression and fresh candidate test results. Never mask the failure.
- [ ] `PIV-002` Confirm exact source/production identity, inventory public and local-only capabilities; preserve rollback and build metadata. Depends: PIV-001. Evidence: PUBLIC_HTTPS + INTEGRATION.
- [ ] `PIV-003` Pin sponsor submission-period specification and compare current upstream; publish normative requirement → implementation → test → evidence matrix. Evidence: official rules/spec revision.
- [ ] `PIV-004` Verify public manifest, actual canonical network JSON, content type/CORS and browser runtime; prove the interface invokes the published graph and a declared real website-state action. Depends: PIV-002,PIV-003. Evidence: PUBLIC_HTTPS.
- [ ] `PIV-005` Review existing project eligibility, significant during-competition changes, license/attribution and judging availability; retain evidence. Depends: PIV-003. Entrant eligibility is user-confirmed.
- [ ] `PIV-006` Clean-browser keyless deterministic journey and authorized bounded judge-accessible live inference route; no personal key required of judges, no hidden local process or silent provider substitution. Depends: PIV-004,PIV-009. Evidence: PUBLIC_HTTPS + LIVE_PROVIDER.
- [ ] `PIV-007` Repair/qualify source acquisition and admission: exact URL, narrow discovery vs retrieval, actual passage/provenance, failure/cancel/limits; label local-host-only PDF/OCR or general research truthfully. Preserve consent and SSRF boundaries. Evidence: PUBLIC_HTTPS and adversarial integration.
- [ ] `PIV-008` Verify browser cache/service-worker release switching, immutable build pins and graceful offline/provider-failure behavior. Depends: PIV-002. Evidence: LOCAL_BROWSER/PUBLIC_HTTPS.

## B. Model neutrality and runtime (P0)

- [ ] `PIV-009` Reuse inference adapters and credential closure; actual direct browser BYOK connection and tool-backed execution with one healthy provider, then two additional configurations (Otari/Groq/OpenRouter/custom/local where actually supported). Log CORS/auth/model ID/latency and failure status, never secrets. Evidence: LIVE_PROVIDER.
- [ ] `PIV-010` Model Studio: clear connection test, exact endpoint/model approval, call/token caps, provider-specific errors, no silent fallback; preserve in-memory credentials and no automatic disclosure. Depends: PIV-009.
- [ ] `PIV-011` Use existing planner/runtime: deterministic-only = zero calls, ordinary objectives target 1–3 calls, complex default cap 5–10; demonstrate zero/one/many roles, cancellation and bounded resources. Depends: PIV-009. Evidence: runtime traces.
- [ ] `PIV-012` Real model proposal → validated structured arguments → actual tool → admitted result → dependent next action; recorded receipts distinguish model-backed, deterministic, fixture, recorded and unavailable. Depends: PIV-004,PIV-009.

## C. SUTRA Core public contract (P0)

- [ ] `PIV-013` Inventory actual exports, call graphs, data contracts and tests for packages/sutra-knowledge, runtime, consent, inference and optional services. Map existing functions to the public surface; use thin adapters only where missing. Record exact files and limitations.
- [ ] `PIV-014` Versioned, data-only capability contract: ID, input/output schemas, semantic scope, limits, permission, execution class, failure semantics, provenance and version compatibility. No arbitrary remote executable code. Depends: PIV-013.
- [ ] `PIV-015` Understand: expose validated objective compilation via existing semantic-triage, semantic-investigation and controlled-roundtrip paths; model proposes, schema/authority gate admits. Depends: PIV-014.
- [ ] `PIV-016` Challenge: expose bounded semantic-witness-search/counterfactual/probe paths; counterexample or explicitly scoped inconclusive result. Depends: PIV-014.
- [ ] `PIV-017` Acquire: expose frontier/clarification/source-economics/robust-acquisition for missing observations and ranked costs; no fabricated acquisition. Depends: PIV-014.
- [ ] `PIV-018` Compute: expose existing exact quantity, scenario and supported graph evaluation; check units, types, scope and numeric limits. Depends: PIV-014.
- [ ] `PIV-019` Revise: expose previewPortableRevision/previewPublicKnowledgeRevision, approved application, fork and affected dependencies via existing revision/withdrawal machinery; immutable parent and stale rejection. Depends: PIV-014.
- [ ] `PIV-020` Replay: expose existing Proof Capsule export/import/replay and independent verifier; distinguish digest/recomputation from empirical truth. Depends: PIV-014.
- [ ] `PIV-021` Workspace, SDK and published agent network use the SAME canonical engine and result semantics; verify at least three deterministic capabilities first, then six public capability families. Depends: PIV-015,PIV-016,PIV-017,PIV-018,PIV-019,PIV-020. Evidence: parity tests.
- [ ] `PIV-022` Publish minimal TypeScript/JS SDK types, stable entry and examples; preserve existing packaging and licensing; clean consumer with no flagship UI, no mandatory central backend. Depends: PIV-021.

## D. Portable Computational Capsules and open peers (P0)

- [ ] `PIV-023` Extend existing Proof Capsule with compatible typed inputs, evidence pins, operations/dependencies, results, unresolved obligations, parent history, required capability version and disclosure boundaries. Avoid a duplicate format unless compatibility requires it. Depends: PIV-020.
- [ ] `PIV-024` Lifecycle: create, inspect, export, import, fork, preview correction, approve revision, compare and replay; reject unsupported schema, malformed, tampered or stale artifacts; no permission restoration from data. Depends: PIV-023.
- [ ] `PIV-025` Discover a provider by user-supplied compatible URL, inspect real manifest/contract/origin/permission, validate, authorize, execute and record receipt. Reuse public peer loader, manifest and consent. Depends: PIV-004,PIV-014.
- [ ] `PIV-026` Reference publisher + separate neutral consumer on distinct origins: publish a structured observation, admit after exact approval, change a supported result and independently replay without SUTRA UI. Depends: PIV-024,PIV-025.
- [ ] `PIV-027` Held-out compatible provider not present in original configuration: zero publisher-specific core modifications; prove unknown/mismatch/denied/timeout cases; separate same-owner cross-origin tests from independently owned adoption. Depends: PIV-026.
- [ ] `PIV-028` Cross-site correction/withdrawal: show actual before/after values, affected and unaffected nodes, original preserved, explicit authorization before revision. Depends: PIV-019,PIV-026.

## E. Finished flagship product and homepage (P0)

- [ ] `PIV-029` Homepage candidate: objective-first dark observatory hero, exact approved headline and identity, six meaningful capability entry points, real Explore and worked example, developer/manifest entry, no simulated activity or invented metrics; preserve existing Event Horizon and legacy debugger route. Candidate source introduced in initial pivot; acceptance requires browser screenshots/tests at 320/360/768/1440 and working navigation.
- [ ] `PIV-030` One default journey from user objective → structured investigation → result → next action; no maze of competing labs. Reuse actual objective intake and reviewed workspace. Depends: PIV-029.
- [ ] `PIV-031` Consolidate seven conceptual product areas (Explore, Investigate, Experiment, Compare, Connect, Library, Developer Studio) onto existing navigation/state, not parallel engines; advanced tools progressively disclosed. Depends: PIV-029,PIV-030.
- [ ] `PIV-032` Real evidence orbit, claim nucleus, unresolved conditions, challenge paths, external peer nodes and revision propagation derived from canonical execution/dependency state; accessible equivalent list. No decorative graph claims of execution. Depends: PIV-021,PIV-030.
- [ ] `PIV-033` Complete interactive assumption/scenario controls and side-by-side branch comparison using supported computation; no universal generated app or arbitrary 3D promises. Depends: PIV-018,PIV-019,PIV-030.
- [ ] `PIV-034` Library: retain drafts/results/history using existing storage/checkpoint and capsule machinery; clear export/import, local storage limitations and recovery. Depends: PIV-024,PIV-030.
- [ ] `PIV-035` Flagship comparative case: apparent support resolution improvement reverses under a defined standardized mix; real browser executes grouped observations and exact arithmetic, source/causal limitations visible; label synthetic inputs, not actual ISP performance. Show unknown compatible peer and independent replay. Depends: PIV-021,PIV-026,PIV-028,PIV-030.
- [ ] `PIV-036` Two additional working reference examples (education and research) share the same contracts, with real computation and clear fixture/live labels. Depends: PIV-035.
- [ ] `PIV-037` Design release gates: first action within 15s, no horizontal overflow at 320px, keyboard-complete journey, visible focus, reduced motion, responsive and truthful failure/empty states; 90% comprehension/completion targets measured separately. Depends: PIV-029,PIV-030,PIV-035.

## F. Security, performance, evidence and developer adoption (P0/P1)

- [ ] `PIV-038` Adversarial regressions: invalid graphs, prompt injection, secret leakage, unauthorized disclosure, stale parents, forged outputs, duplicate lineage, tampered capsules, budgets, timeout/cancel, unsafe egress; no known unresolved critical defect. Depends: PIV-021,PIV-024,PIV-025.
- [ ] `PIV-039` Data-minimal aggregation examples use synthetic/public or explicitly authorized data; repeated-query/small-group leakage considered; no formal privacy claim without formal evidence. Depends: PIV-025.
- [ ] `PIV-040` Qualify browser compute performance: small model target <500ms, standard replay <3s, healthy model-assisted initial result <20s; report p50/p95, device, sample, caps and failures. Depends: PIV-021,PIV-024.
- [ ] `PIV-041` Browser-first Cloudflare infrastructure: actual account quotas and provider terms, bounded host requests, cost/rate/load checks, degradation, no paid enablement or deployment without authorization. Depends: PIV-004,PIV-009.
- [ ] `PIV-042` Developer Studio/quickstart: real SDK, manifest, schema, examples, neutral consumer, conformance tests, clear unsupported capabilities. New developer success target median <30min. Depends: PIV-022,PIV-026.
- [ ] `PIV-043` Publish versioned contracts, reference fixtures and positive/negative conformance suite; test 300+ defined deterministic cases without conflating count with coverage. Depends: PIV-021,PIV-038.
- [ ] `PIV-044` Compare strong tool-enabled LLM baseline vs SUTRA on identical cases: correctness, time, calls, reproducibility, revision time, effort, failures; target ≥50% supported revision-time reduction. Depends: PIV-035,PIV-043.
- [ ] `PIV-045` Conduct actual human evaluations (target 30+, ≥90% comprehension and completion); record consent, sample/method and failures. Depends: PIV-037. No fabricated sessions.
- [ ] `PIV-046` External developer trials (target 5+, 2 independently implemented consumers, 3+ distinct public origins, 1 held-out peer); user approval before outreach, report observed adoption separately from fixtures. Depends: PIV-027,PIV-042.
- [ ] `PIV-047` Document precise prior-art distinctions (notebooks, federated analytics, semantic web services, reproducibility, active acquisition and agent orchestration); state what is genuinely demonstrated rather than claiming universal novelty. Depends: PIV-035,PIV-044.

## G. Release and competition finish (P0 before submission)

- [ ] `PIV-048` Exact candidate acceptance across required workflows, clean browser, conformance, independent verifier, security, mobile/accessibility and authorized public release; no inherited green result used as current evidence. Depends: PIV-005,PIV-006,PIV-007,PIV-008,PIV-027,PIV-035,PIV-037,PIV-038.
- [ ] `PIV-049` Public release evidence bundle with commit/build IDs, metrics, genuine cross-origin receipts, example artifacts, limitations, rollback and health checks. Depends: PIV-048.
- [ ] `PIV-050` Human-narrated <2min demo (~115s): problem, objective, challenge, approved external observation, recomputed result, capsule, neutral replay, developer contribution. No fake live inference. Depends: PIV-035,PIV-049.
- [ ] `PIV-051` Four equally weighted score criteria evidence map: implementation, design, impact, idea. 100/100 is aspiration; report actual measured evidence and remaining gaps. Depends: PIV-044,PIV-045,PIV-046,PIV-047,PIV-049.
- [ ] `PIV-052` Final Devpost dry-run, legal/eligibility and required links/video/screenshots, owner approval before submission; reserve Jan 10–11 buffer (official deadline as recorded Jan 11 2027 16:00 UTC; reverify). Depends: PIV-005,PIV-049,PIV-050,PIV-051.

## Execution policy

Sequence by verified dependency, not fixed calendar. Accelerate by reuse; do not wait artificial weeks. First vertical slice: PIV-001/003/009/013/029 in parallel where safe; then 3 deterministic capabilities + capsule + unknown peer + finished flagship. Finish P0 and measure before optional expansion. Preserve optional advanced tools, hide unsupported public controls rather than simulate success. Every completed item records exact commit and scoped evidence; public HTTPS, independent and human gates cannot be promoted from unit/fixture results.

Evidence classes: UNIT · INTEGRATION · LOCAL_BROWSER · FIXTURE · LIVE_PROVIDER · PUBLIC_HTTPS · HELD_OUT_PEER · INDEPENDENT · HUMAN. Record failures, limitations, and the next dependency-ready task on each continuation. Do not claim 98/100 or 100/100 as an achieved judge score.

## Candidate recovery — 2026-11-30

Exact candidate `6349a390eba6f16ab3e76d385862d3c91494068d`: pivot-authority, browser, register, dependency audit, operator browser and Pages root build passed. The [knowledge job](https://github.com/aprashnasuraj2-dev/videoj/actions/runs/46392140397/job/141756956264) reproduced the two inherited failures (710/712 in its final test group): object-reference equality across separate portable replays and in-place sorting of frozen dependencies. [Baseline job](https://github.com/aprashnasuraj2-dev/videoj/actions/runs/46372249732/job/141691553901) shows the same failures. Fix asserts structural equality and sorts a copy while explicitly checking immutability; no kernel relaxation. Candidate-only failures: [impact](https://github.com/aprashnasuraj2-dev/videoj/actions/runs/46392140574/job/141756956376) lacked exact mapping of the new validator, [ingress](https://github.com/aprashnasuraj2-dev/videoj/actions/runs/46392140433/job/141756955971) had an outdated entry-title guard, [workspace-browser](https://github.com/aprashnasuraj2-dev/videoj/actions/runs/46392140403/job/141756955811) found the mobile objective below the fold. Source corrections preserve fail-closed mapping and deployment constraints and put the real objective before the capability directory. PIV-001 and PIV-029 remain open until exact new-head checks succeed; no public qualification or deployment implied.

## Core contract implementation candidate — 2026-11-30

Existing public entry `apps/sutra-v2/src/knowledge-runtime-entry.js` now additionally exposes the versioned, bounded `executeCore` interface and immutable descriptor generated into `sutra-core-contract.json`. Eight operations span six families using the existing kernel, frontier, reviewed triage and portable knowledge functions, with no new solver or transport authority. Source parity, refusal and built-module tests added. [Consumer guide](OPEN-CORE-CONTRACT.md) records actual module mapping and scope. PIV-013–022 remain open for full inventory, additional routes, agent-network/SDK/workspace parity and exact candidate evidence; PIV-015 is reviewed triage only, not full objective compilation, and PIV-017 is observation planning only, not acquisition. Candidate CORS allowlist changes cover only the explicit public module and contract; live public deployment and external consumer checks remain gated. The workspace browser at `2672f92d44be1f1ba4394f15eb67db85352ee372` still failed desktop first-fold entry actions; move capability orbit to the directory and retain compact mast, then require fresh browser evidence.

## Core and flagship integration candidate — 2026-11-30

Exact head c7d52a4bf85ddbade3cadc2203723fc1b2c83847: 21/23 checks passed including knowledge (all eight Core parity operations), browser, impact and pivot authority. Remaining failures: ingress exact artifact list and desktop first-fold layout. This candidate adds the exact Core contract artifact to the existing closed allowlist, aligns the remaining title guard, registers read-only bounded Core actions in the published manifest and bridge, and introduces a keyless guided synthetic support comparison (aggregate +10.83 pp; common mix −4.50 pp) with exact graph/report replay. Added a two-origin local browser consumer fixture and actual guided journey assertions. These are not independent ownership, live provider, public HTTPS or completed full flagship gates. Exact new-head CI and PIV-026/027/035 remain open. No deployment performed.

Follow-up: the synthetic guided case now computes an actual finite-world observation plan using the existing frontier kernel, exposes grouped counts and standardization assumptions, and passes its actual exported graph/report to a neutral consumer fixture. Browser assertions also exercise the cross-origin action bridge handshake (catalog, read-only Core invocation, refusal), with explicit module CORS boundaries. Tests authored; exact-head results remain required. The guided entry is accessible on mobile. No external provider adoption or actual public release is asserted.

CI follow-up: candidate 672962d87bdbf7625fea29c2379439f57481d5f4 hit a shared build-contract failure before browser/ingress checks could run: Vite grouped the shared portable operations into a differently named hashed chunk after the flagship imported Core. Built Core execution test passed. Corrected the stale chunk-name assertion to check real generated assets and execute replay, challenge and revision on the actual built pinned fixtures. No verification bypass or kernel change. Exact new-head CI remains required.
