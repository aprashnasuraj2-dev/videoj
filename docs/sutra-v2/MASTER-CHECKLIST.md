# SUTRA V3 — Project Ascension Master Product, Engineering & Devpost Checklist

> **SUPERSEDED 2026-11-30 — HISTORICAL EVIDENCE ONLY.** The sole active execution authority is [SUTRA Open Core + Workspace pivot checklist](PIVOT-CHECKLIST.md). Any previous checklist/cursor/roadmap/authority statement below is retained as historical context and must not select new work. Preserve the old acceptance IDs and machine audit history; do not resume this queue. “Continue with SUTRA” means the new pivot.


**Canonical execution checklist.** This file supersedes the earlier structure of this same master checklist; it does **not** create a competing roadmap. `docs/sutra-v2/CHECKLIST.md` remains the detailed machine/evidence ledger until migrated. `EVENT-HORIZON.md` remains the detailed UI enhancement register. Historical Phase-2 documents remain evidence, not release authority.

**V3 is an integration/recovery release, not a rewrite.** The production code may continue to live under `apps/sutra-v2` while V3 is assembled. A directory rename is not a product milestone. Existing runtime, knowledge, research, consent, provider, proof, recovery and Event Horizon work must be reused through one coherent execution path.

State: `[ ]` open · `[~]` active/implemented but not release-verified · `[!]` external/user-owned blocker · `[x]` verified at the stated evidence class.

Evidence classes: `UNIT` · `INTEGRATION` · `LOCAL_BROWSER` · `FIXTURE` · `LIVE_PROVIDER` · `PUBLIC_HTTPS` · `HELD_OUT_PEER` · `INDEPENDENT` · `HUMAN`.

## 0. V3 control plane and non-negotiable release rules

- [x] **V3-0001** Create dedicated integration branch `feat/sutra-v3-ascension` from current `main`; preserve production rollback path. Evidence: GitHub branch creation, 2026-11-30.
- [x] **V3-0002** Pin V3 starting `main` revision as `92cd97299a4d23372d3d0dfb7374d52379c99939`; all later evidence must name the exact tested revision.
- [~] **V3-0003** Reconcile this checklist with the Project Ascension mandate and retain prior accepted evidence only at its original evidence class.
- [ ] **V3-0004** Keep one canonical V3 integration branch/PR; isolated child branches must declare their reconciliation target.
- [ ] **V3-0005** Do not count implementation as deployment, deployment as functionality, fixture success as live intelligence, or same-owner demos as independent adoption.
- [ ] **V3-0006** Every public-facing capability must visibly distinguish live inference, deterministic local computation, recorded replay, synthetic rehearsal and unavailable capability.
- [ ] **V3-0007** No feature is allowed to silently succeed through mocked/fabricated search, model or tool results.
- [ ] **V3-0008** No security, consent, authority, resource or provenance check may be weakened to obtain green tests or a cleaner demo.
- [ ] **V3-0009** Maintain exact rollback instructions for every production candidate.
- [ ] **V3-0010** Do not deploy, change DNS, enable paid services or expose inference credentials without owner authorization.

## 1. Existing-work incorporation register — preserve investment before adding duplicates

- [~] **INC-001** Treat current `apps/sutra-v2` as the V3 product codebase until a measured migration requires otherwise; no parallel V3 frontend framework.
- [~] **INC-002** Reuse canonical public artifacts: `public/agents/agent-manifest.json`, `sutra.network.json`, `site-actions.js`, `knowledge-actions.js`, bridge/runtime packaging.
- [~] **INC-003** Reuse `previewPortableRevision`, `previewPublicKnowledgeRevision` and public `preview_knowledge_revision` as the Recall revision-analysis foundation.
- [~] **INC-004** Reuse the reviewed workspace, investigation graph, dependency traversal, exact pins, transaction history and branch/fork machinery for living knowledge.
- [~] **INC-005** Reuse Event Horizon/orbital workspace, authoritative execution events and current visual identity; no generic dashboard replacement.
- [~] **INC-006** Reuse credential vault, provider workspace, protocol workspace, shared resource authority and budget ledger; expose them through a judge-usable model studio.
- [~] **INC-007** Reuse consent and strict-JSON boundaries for cross-origin/peer admission.
- [~] **INC-008** Reuse research supervisor/session, document reader, source adapters and existing browser research flows.
- [~] **INC-009** Reuse PDF/OCR modules only where processing location and browser/host boundary are truthful.
- [~] **INC-010** Reuse proof capsule and independent Python verifier; preserve its qualification that replay proves defined computation/integrity, not empirical truth.
- [~] **INC-011** Reuse durable history, authenticated recovery and operation-authority components where their storage/runtime dependencies are available.
- [~] **INC-012** Reuse task DAG, cancellation, concurrency and resource ceilings; do not increase limits to create a larger visual cast.
- [~] **INC-013** Reuse six specialist roles as optional functional roles; do not force all six into every objective.
- [~] **INC-014** Recover high-value Phase-2 code from closed PR #75 by dependency group, not by bulk merge. PR #75 is 15 commits ahead and 229 behind current main.
- [~] **INC-015** Current main already contains an evolved `external-network-explorer.js`; reconcile its delta against PR #75, retain the stronger current implementation and reverify tests. Historical salvage group A: `external-network-explorer.js` + tests; reconcile against current runtime and security policy.
- [~] **INC-016** Current main already contains byte-identical PR #75 host-operation-boundary work; reverify under V3. Historical salvage group B: `host-operation-boundary.mjs` + authority/recovery tests.
- [~] **INC-017** Current main already contains byte-identical PR #75 resource-governance work; reverify under V3. Historical salvage group C: `resource-governance.mjs` + tests and current budget ledger.
- [~] **INC-018** Current main already contains byte-identical PR #75 Obscura production work; public availability remains unverified. Historical salvage group D: Obscura production/egress integration and public research journey work; verify real availability before exposing.
- [~] **INC-019** Current main already contains byte-identical PR #75 PDF intelligence work; browser/public processing boundary remains to verify. Historical salvage group E: PDF intelligence/sandbox work; preserve truthful host/browser labels.
- [ ] **INC-020** PR #75 salvage group F: provider/credential/shared-resource hardening; rebase tests on current main.
- [ ] **INC-021** PR #75 salvage group G: research recovery/PostgreSQL authority changes; inspect schema conflicts before adoption.
- [~] **INC-022** Current main already contains the PR #75 reproducible-build/evaluation tooling; run it at V3 exact head. Historical salvage group H: evaluation/reproducible-build/evidence-delta tooling.
- [ ] **INC-023** Audit PRs #48/#49/#63/#65/#67/#71 for unique work not already present in current main or PR #75.
- [~] **INC-024** Produce and maintain machine-readable V3 incorporation ledger (`V3-INCORPORATION.json`) with source branch/commit, destination path, decision, test and limitation.

## 2. Devpost Stage One — mandatory pass/fail conformance

Official sources: Devpost rules and `cognizant-ai-labs/agentic-web`. Rules verified 2026-11-30: submissions close 2027-01-11 08:00 PST / 16:00 UTC; judging ends 2027-01-18 17:00 PST.

- [~] **D-001** Record the official rule text and current MVP specification; pin the exact sponsor repository revision applicable at the start of the Submission Period.
- [ ] **D-002** Compare applicable start-of-period spec with current upstream and document normative differences without inventing requirements.
- [ ] **D-003** Publish a normative conformance matrix: requirement, official source/section, spec commit, SUTRA implementation, executable test, public evidence, limitation, status.
- [ ] **D-004** Public website opens and remains usable in a clean current browser.
- [ ] **D-005** Public conforming discoverable agent-network JSON is retrievable with correct content type and CORS.
- [ ] **D-006** Manifest points to the same network that the product actually executes.
- [ ] **D-007** Browser runtime is retrievable and executes the published graph in JavaScript.
- [ ] **D-008** Interactive interface actually invokes the network; judged core journey has no hidden local Node/Python requirement.
- [ ] **D-009** Network invokes at least one grounded website-state capability and returns a real result.
- [ ] **D-010** Public behavior, text description, screenshots and video remain mutually consistent.
- [ ] **D-011** Document significant development performed after 2026-11-11 because SUTRA predates the competition.
- [ ] **D-012** Third-party SDK/API/data/model usage has documented authorization/license/terms.
- [ ] **D-013** Judging route is free and unrestricted through the official judging period.
- [ ] **D-014** Run sponsor/reference validation scripts against exact release candidate and public deployment.
- [ ] **D-015** Public CORS/headers permit compatible peer sites to retrieve required artifacts.
- [ ] **D-016** Public graph is data-only and contains no secrets.
- [ ] **D-017** Invalid graph/front agent/missing reference is rejected before model invocation.
- [!] **D-018** Entrant privately confirms eligibility, representative/team status and employee-prize constraints if applicable.
- [ ] **D-019** License, trademark, music/media and attribution audit passes before submission.
- [ ] **D-020** Final Devpost dry run contains project URL, network URL, runtime, interface, screenshots, English description and human-narrated <2 minute YouTube video.

## 3. Phase Zero — reproduce the deployed product failures before adding optional scope

- [x] **REC-001** Test `https://sutra-c70.pages.dev` in a fresh browser profile with no credentials/cookies/local services/security exemptions. PUBLIC_HTTPS Chromium acceptance passed 2026-11-30 against build `a7000ace…` and private Worker release `021b9657…`.
- [ ] **REC-002** Test `https://sutra-guide-hul.pages.dev` separately; do not infer one origin from the other.
- [x] **REC-003** Record deployed source/build identity. Cloudflare production `sutra` and `sutra-guide` both resolve to `main` commit `92cd97299a4d23372d3d0dfb7374d52379c99939`; production deployment/build metadata inspected 2026-11-30.
- [x] **REC-004** Reproduce reported non-functioning web search with exact objective, clicks, requests and visible result. Root cause was absent same-origin research service; recovery was then proven with the default `auto` search returning live Crossref rows.
- [ ] **REC-005** Reproduce reported unusable browser agent-network journey with exact steps.
- [x] **REC-006** Capture console errors, failed requests, response bodies, CSP/CORS/preflight issues and asset/module failures for the research defect. Final browser run had zero console errors; prequalification provider failures and negative-control responses are retained in `evidence/V3-PUBLIC-RESEARCH-2026-11-30.json`.
- [ ] **REC-007** Verify manifest discovery, network fetch, graph validation and runtime load on public HTTPS.
- [ ] **REC-008** Verify model endpoint connectivity and authentication behavior from an ordinary browser.
- [x] **REC-009** Verify search adapter behavior and distinguish unsupported provider from broken implementation. Public diagnostics separated healthy Crossref from failing/intermittent zero-key adapters; production now advertises only release-qualified Crossref.
- [ ] **REC-010** Verify site-action invocation and actual website-state mutation/proposal behavior.
- [ ] **REC-011** Verify service worker/cache behavior and whether stale assets can retain broken releases.
- [x] **REC-012** Create defect register entries with severity, reproduction, root cause, regression test and acceptance condition; V3-D001 now distinguishes recovered bounded discovery from still-open Tier-A retrieval.
- [x] **REC-013** D001 discovery root cause and recovery are evidence-backed: static Pages lacked `/api/research/web/*`; Pages Function → private Worker discovery and provider behavior are independently observed. This item does not assert Tier-A target-page retrieval is deployed.
- [ ] **REC-014** P0 release blocker: no optional Recall/community work may outrank a reproducible broken judged core capability.

## 4. Deployment provenance and build identity

- [~] **PROV-001** Existing build creates deterministic release inventory with byte hashes and license metadata; retain and extend it.
- [~] **PROV-002** Generate public `build-info.json` with source commit, release ID, build timestamp, runtime version and enabled capability classes; never include secrets.
- [~] **PROV-003** Add an unobtrusive in-product build-information surface that reads `build-info.json`.
- [ ] **PROV-004** Build info must identify capability state, not merely list compiled modules: live, deterministic, replay, rehearsal or unavailable.
- [~] **PROV-005** Confirm exact public deployment commit against current main/integration branch and generated bundle. Commit identity is verified (`92cd972…` production vs baseline main); byte/bundle parity remains to prove.
- [ ] **PROV-006** Version public assets and deliberately invalidate caches on release.
- [ ] **PROV-007** Ensure stale service workers cannot silently pin visitors to a prior broken version.
- [x] **PROV-008** Record build/deployment identity, public acceptance evidence and rollback procedure for the research recovery release in `evidence/V3-PUBLIC-RESEARCH-2026-11-30.json`.
- [x] **PROV-009** Exact public browser smoke passed on production after deployment; CI alone was not used as acceptance.

## 5. Real web research — replace the dead/search-lab experience with an operational capability

**Layered V3 research truth — each layer is independent and cannot satisfy another layer's checkbox:**
- [x] **Provider discovery:** deployed Crossref path is PUBLIC_HTTPS verified; other fixed providers remain admission/health dependent.
- [x] **Broad general-web discovery:** Tavily returned 10 live discovery rows through the public HTTPS API in run 46371350450; Crossref returned 8. This is discovery, not source admission.
- [~] **Exact URL retrieval:** browser-direct CORS retrieval is public and the Node pinned transport exists locally; the static Worker candidate is enabled in source configuration but not deployed; guarded Browser Run remains disabled pending live acceptance. See `evidence/V3-TIER-A-QUALIFICATION-BLOCKED-2026-11-30.json`.
- [~] **Browser-rendered retrieval:** guarded Browser Run implementation/tests exist on V3, but the production Worker has no accepted enabled Tier-A browser path yet.
- [~] **Source extraction/provenance:** implemented for browser-direct, Node host and Browser Run candidate paths; public host-rendered acceptance remains pending.
- [~] **Evidence review/admission:** retrieval outputs remain unverified and the handoff/review boundary exists, but end-to-end broad-web public admission has not passed `EVAL-004`.

- [x] **WEB-001** Keep Wikipedia-only browser search labeled narrowly; current browser-only panel explicitly states encyclopedia-only coverage and “not general web search.”
- [x] **WEB-002** Inventory existing adapters for Brave, Tavily, OpenAlex, Crossref, Europe PMC, Semantic Scholar, arXiv, Wikipedia, Obscura, MCP and direct URLs. V3 branch now separates the portable provider contract from Node-only acquisition and records the fixed Worker discovery set.
- [ ] **WEB-003** For each adapter record auth requirement, free tier/terms, current API availability, browser CORS behavior, rate limit and supported source types.
- [x] **WEB-004** Tavily enabled and verified via public HTTPS smoke, run 46371350450 (10 results).
- [x] **WEB-005** Select at least one academic/scientific discovery route. Crossref is deployed, advertised, and PUBLIC_HTTPS verified through the judge-default `auto` path; other compiled routes are disabled pending requalification.
- [~] **WEB-006** Support direct public-URL retrieval with bounded size/type checks. Tier C browser-direct CORS retrieval and the stronger Node pinned reader exist; guarded Browser Run host retrieval is implemented behind a disabled deployment flag and still requires live public acceptance.
- [x] **WEB-007** Support browser-native direct acquisition where permitted. The static Pages browser path performs credentialless exact public HTTPS/CORS acquisition with redirect refusal, response bounds, SHA-256 provenance and explicit approval.
- [x] **WEB-008** Where CORS/server restrictions prevent browser acquisition, use only explicit narrowly scoped host-mediated research; no unrestricted anonymous fetch relay. Production search remains narrow; the Browser Run candidate is exact-host guardrailed, signed-preview approved, caller-JS/auth disabled and still deployment-disabled until live negatives pass.
- [ ] **WEB-009** Never use `no-cors`, public CORS proxies, disabled browser security or fabricated results as a workaround.
- [ ] **WEB-010** Natural-language objective → generated research questions → provider selection → queries → discovered URLs → ranked candidates.
- [ ] **WEB-011** Retrieve selected documents and retain exact URL/title/metadata/retrieval status.
- [ ] **WEB-012** Extract evidence passages with provenance and source hash.
- [ ] **WEB-013** Identify contradictions and missing evidence.
- [ ] **WEB-014** Generate targeted follow-up queries from unresolved obligations.
- [ ] **WEB-015** Admit supporting evidence into the living investigation with explicit provenance.
- [~] **WEB-016** Support cancellation, timeout, retry policy, resource budget and partial results. Worker provider calls have bounded 8 s timeouts, 256 KiB/provider response caps, <=3-provider fan-out, and server-enforced daily/per-client/concurrent research-session admission through the existing Durable Object quota authority; retry policy and deployed cancellation evidence remain open.
- [ ] **WEB-017** Routine read-only actions inside a user-approved bounded investigation may proceed without repeated redundant consent; sensitive/resource-changing actions retain exact approval.
- [ ] **WEB-018** Model/runtime cannot expand its own research permissions.
- [ ] **WEB-019** HTML/JSON/CSV/text/PDF/OCR processing advertises the real processing location.
- [ ] **WEB-020** No paywall bypass, private-data scraping or unauthorized access.
- [ ] **WEB-021** Source titles, URLs, quotations and evidence passages must match actually retrieved material.
- [ ] **WEB-022** Run at least 30 diverse live research sessions across general web, science, documentation, current info, direct URLs and conflicting-source cases.
- [ ] **WEB-023** Internal acquisition target: >=90% core acquisition completion under supported healthy-provider conditions; report availability separately from answer quality.
- [ ] **WEB-024** Record provider, external requests, URLs, retrieved/failed docs, passages, citation integrity, latency, cost and outcome for each live session.
- [ ] **WEB-025** Failed live sessions remain failures in live success-rate calculations; fixtures are reported separately.

## 6. Canonical portable agent network and actual browser execution

- [~] **NET-001** Existing manifest/network/site actions/knowledge actions are present on main; status remains unverified for current public deployment.
- [ ] **NET-002** Prove the published manifest points to the graph the application actually consumes.
- [ ] **NET-003** Prove deterministic services used by agents are exposed as declared capabilities, not hidden hardcoded orchestration.
- [ ] **NET-004** Third-party browser discovers manifest, resolves graph and validates it.
- [ ] **NET-005** Third-party browser loads declared runtime and configures an admitted model route.
- [ ] **NET-006** Browser executes the graph without a hidden local process.
- [ ] **NET-007** Observe multiple meaningful agent operations driven by the objective.
- [ ] **NET-008** Invoke declared tools with schema-validated arguments.
- [ ] **NET-009** Return real tool results and use them in a subsequent operation.
- [ ] **NET-010** Reflect resulting site state/proposal/receipt in the workspace.
- [ ] **NET-011** Explicitly label host-mediated capabilities and their trust boundary.
- [ ] **NET-012** Reject malformed graphs, missing tools, duplicate identities, cycles, unsupported executable definitions and over-budget graphs before unsafe execution.
- [ ] **NET-013** Preserve exact run/network/version identity in execution events and receipts.

## 7. Live model inference and provider-neutral Model Studio

- [~] **MODEL-001** Existing credential-vault/provider/protocol/budget work is reusable, but current public Provider Lab explicitly disables live provider calls.
- [ ] **MODEL-002** One working model route must be sufficient for normal SUTRA operation.
- [ ] **MODEL-003** Support a second verified provider.
- [ ] **MODEL-004** Support custom compatible base URL and model ID where the selected protocol allows it.
- [ ] **MODEL-005** Preserve BYOK with credential isolation and no graph/peer/export/log leakage.
- [ ] **MODEL-006** Add connection test that reports protocol/auth/CORS/model-capability failure precisely.
- [ ] **MODEL-007** Model discovery only where provider API actually supports it.
- [ ] **MODEL-008** Negotiate tool-calling/streaming/context limits explicitly; do not assume support.
- [ ] **MODEL-009** Expose token/cost estimates and user budgets.
- [ ] **MODEL-010** Allow same model to serve multiple roles by default.
- [ ] **MODEL-011** Allow specialist model assignment as an advanced option.
- [ ] **MODEL-012** Never substitute a model silently outside user policy.
- [ ] **MODEL-013** Test valid credentials, missing credentials, invalid credentials, quota exhaustion, provider downtime, unsupported tool calling, cancellation and context-limit failure.
- [ ] **MODEL-014** Record real provider-backed traces proving model-selected tool → validated args → actual tool → actual result → evidence-dependent next step → workspace update.
- [ ] **MODEL-015** No scripted deterministic provider fixture may be presented as live AI.
- [ ] **MODEL-016** Establish a bounded authorized judge-accessible inference route that requires neither purchased credits nor the judge's personal API key; if unavailable, release is blocked.

## 8. Adaptive orchestration and specialist roles

- [~] **ORCH-001** Preserve Event Horizon rule: intelligence takes the shape of the problem; zero/one/many agents are valid.
- [ ] **ORCH-002** Objective decomposes into required capabilities before agent selection.
- [ ] **ORCH-003** Deterministic tasks do not spend model calls unnecessarily.
- [ ] **ORCH-004** Focused objective can use one agent without artificial six-role ceremony.
- [ ] **ORCH-005** Difficult investigation can activate multiple specialist roles within budgets.
- [ ] **ORCH-006** Cross-site objective can request an admitted external network only when needed.
- [ ] **ORCH-007** Integrate existing task DAG, concurrency, cancellation and budget fences.
- [ ] **ORCH-008** Map existing specialist roles to functional responsibilities: objective/planning, discovery, semantic/source analysis, counterexample search, verification/synthesis, revision/next action.
- [ ] **ORCH-009** Each active role exposes input/output schema, capability set, budget, cancellation, observable state and provenance.
- [ ] **ORCH-010** UI renders actual active participants rather than a fixed six-station animation.
- [ ] **ORCH-011** Held-out objective demonstrates behavior changing because newly acquired evidence changed the next operation.

## 9. Open cross-website interoperability

- [~] **PEER-001** Same-owner guide origin remains useful Level-1 controlled testing only.
- [ ] **PEER-002** Define three evidence levels: controlled separate origin, unfamiliar frozen compatible network, genuinely independently developed/operated network.
- [ ] **PEER-003** Never label Level-1 evidence as independent adoption.
- [ ] **PEER-004** Integrate external network explorer: URL → manifest → networks → agents → schemas → consent → trust/origin → import → execute → receipt.
- [ ] **PEER-005** Compatibility report distinguishes compatible, unsupported profile, invalid manifest, missing graph, unavailable runtime, blocked origin, model incompatibility, consent required and resource limit.
- [ ] **PEER-006** Explorer is executable functionality, not a JSON viewer.
- [ ] **PEER-007** Closed-by-default trust policy remains intact.
- [ ] **PEER-008** User may explicitly admit a new compatible origin/network identity.
- [ ] **PEER-009** Remote instructions remain untrusted input.
- [ ] **PEER-010** Peer cannot read API keys.
- [ ] **PEER-011** Peer cannot alter caller model router.
- [ ] **PEER-012** Peer receives no private context unless exact fields are approved.
- [ ] **PEER-013** Peer cannot execute arbitrary code in trusted origin.
- [ ] **PEER-014** Writes require applicable approval/authority.
- [ ] **PEER-015** Test cycles, malformed graphs, conflicting tool names, resource exhaustion and malicious instructions.
- [ ] **PEER-016** Demonstrate held-out compatible site frozen before SUTRA-specific integration.
- [ ] **PEER-017** Demonstrate a genuinely independent implementation or disclose absence.
- [ ] **PEER-018** Incoming invocation: publish meaningful SUTRA read-only capabilities such as inspect knowledge link, challenge investigation, preview revision, verify proof capsule, discover evidence obligations.
- [ ] **PEER-019** Incoming public calls never receive private workspace state silently.
- [ ] **PEER-020** External capability contributes one meaningful observation to an active SUTRA investigation.

## 10. Living knowledge — the primary product invention

- [~] **KNOW-001** Existing reviewed workspace already models question, sources, reviewed quantities, candidate interpretations, dependencies, history and revisions; integrate rather than replace.
- [ ] **KNOW-002** Canonical investigation structure explicitly represents objective, questions, claims, sources, passages, assumptions, semantic interpretations, calculations, contradictions, dependencies, unresolved observations, hypotheses, conclusions, revisions and decision implications.
- [ ] **KNOW-003** Exact version identity exists for every admitted investigation state.
- [ ] **KNOW-004** Revisiting an investigation shows what changed instead of regenerating an unrelated answer.
- [ ] **KNOW-005** Preserve semantic disagreements when numerically similar answers use different meanings.
- [ ] **KNOW-006** Demonstrate gross vs recognized revenue, nominal vs usable capacity, correlation vs causal effect, average vs percentile, observation vs forecast, historical vs current spec, or equivalent semantic counterexample.
- [ ] **KNOW-007** Do not merge meanings merely because outputs agree.
- [ ] **KNOW-008** Generate a concrete distinguishing observation for competing interpretations.
- [ ] **KNOW-009** Reuse semantic witness/counterfactual/evidence-obligation/clarification/economics/structural-exposure engines.
- [ ] **KNOW-010** Rank missing evidence by declared decision value/cost, not generic relevance alone.
- [ ] **KNOW-011** Full signature journey: question → disagreement → missing observation → external capability discovery → evidence acquisition → revised conclusion.
- [ ] **KNOW-012** Revision preserves parent, creates child, recomputes affected conclusions, identifies unaffected conclusions and explains why.
- [ ] **KNOW-013** Update unresolved obligations after revision.
- [ ] **KNOW-014** Preserve knowledge forks without forced consensus.
- [ ] **KNOW-015** Never silently overwrite historical state.
- [ ] **KNOW-016** Proof Capsule exports evidence refs/digests, calculation inputs, semantic interpretation, dependency structure, version identity, deterministic verification info and qualifications.
- [ ] **KNOW-017** Independent verifier replays supported deterministic portions without trusting hosted model.
- [ ] **KNOW-018** UI wording never claims replay establishes empirical truth.

## 11. SUTRA Recall — correction-aware downstream execution

- [~] **RECALL-001** Reuse existing revision preview, dependency analysis, consent, host-operation boundary/authority and durable operation state; do not create duplicate knowledge objects.
- [ ] **RECALL-002** Define versioned extension profile `sutra-recall/v1` as a SUTRA extension, not an official agentic-web standard.
- [ ] **RECALL-003** Define strict evidence descriptor schema.
- [ ] **RECALL-004** Define signed/verified revision-event schema with explicit authority scope.
- [ ] **RECALL-005** Define consumer-local decision binding schema.
- [ ] **RECALL-006** Define policy identity/digest and approval generation.
- [ ] **RECALL-007** Define recall receipt and execution permit.
- [ ] **RECALL-008** Publisher controls its revision history only; consumer controls its own policy and execution authority.
- [ ] **RECALL-009** Bind permit to principal, exact action intent, evidence version vector, local policy digest, approval generation, expiration, operation identity and idempotency state.
- [ ] **RECALL-010** Integrate recall guard at the actual dispatch boundary, not only UI.
- [ ] **RECALL-011** Use atomic transition/transactional compare-and-swap for invalidation vs dispatch.
- [ ] **RECALL-012** Concurrency test: worker holds valid permit → invalidating recall commits → dispatch attempt → assert adapter invocation count remains zero.
- [ ] **RECALL-013** Competing race test where dispatch commits first; distinguish completed/already-dispatched/unknown outcome.
- [ ] **RECALL-014** State exact guarantee: after invalidating recall commits to participating consumer authority, stale approval cannot authorize another dispatch through that authority.
- [ ] **RECALL-015** Never claim globally instantaneous revocation across independent sites.
- [ ] **RECALL-016** Three-origin synthetic benchmark: 81/100 original → withdraw six ineligible passing tests → 75/94 = 79.787234…%.
- [ ] **RECALL-017** Consumer A threshold >=80% queues harmless sandbox deployment; revision invalidates approval and dispatch is blocked.
- [ ] **RECALL-018** Consumer B threshold >=75% remains eligible under its own policy.
- [ ] **RECALL-019** Use exact arithmetic for threshold decisions.
- [ ] **RECALL-020** Separate origins and independently governed consumer state.
- [ ] **RECALL-021** Real harmless sandbox side effect with adapter invocation log/receipt.
- [ ] **RECALL-022** Preserve original benchmark history and replay.
- [ ] **RECALL-023** Clearly label benchmark synthetic; no invented customers/commercial claims.
- [ ] **RECALL-024** Reuse the same mechanism in a second domain such as security advisory, technical spec, corrected scientific measurement or engineering assumption.

## 12. Event Horizon V3 — product design must remain a competitive pillar

- [~] **UI-001** Preserve accepted Event Horizon engineering work and orbital identity; reverify at exact V3 candidate.
- [ ] **UI-002** Capture baseline screenshots/function inventory before major V3 visual changes.
- [ ] **UI-003** Objective is the nucleus; active agents, evidence, sources, assumptions, interpretations, external sites, challenges, obligations, conclusions, revisions and decision dependencies emerge around it.
- [ ] **UI-004** Layout adapts to actual investigation; no forced fixed six-station view.
- [ ] **UI-005** Preserve spatial navigation, zoom, selection, filtering and contextual inspection.
- [ ] **UI-006** Agent activity is driven by authoritative runtime events.
- [ ] **UI-007** Show active role, contacted website, admitted model route, tool, permission state, success/failure, source acquisition and remaining evidence need.
- [ ] **UI-008** Never animate inactive agents or fabricate handoffs/tokens/thinking/confidence.
- [ ] **UI-009** Evidence Orbit interaction is inspectable and useful.
- [ ] **UI-010** Challenge Trajectory links claim → assumption → distinguishing evidence.
- [ ] **UI-011** Cross-site Bridge makes external origin/capability/consent/receipt visible.
- [ ] **UI-012** Semantic Divergence visibly preserves alternative meanings and implications.
- [ ] **UI-013** Revision Shockwave updates affected branches while unaffected branches remain stable.
- [ ] **UI-014** Recall Barrier is driven by authoritative invalidation receipt.
- [ ] **UI-015** Knowledge Time Machine compares exact historical versions.
- [ ] **UI-016** Proof Capsule surface supports inspection/export/replay.
- [ ] **UI-017** Integrate objective workspace, investigation room, evidence explorer, network explorer, model studio, history, revision, proof, Recall, community tools and help through progressive disclosure.
- [ ] **UI-018** First viewport explains what SUTRA does, what is different, how to start and what capabilities are available.
- [ ] **UI-019** Provide three first-run paths: live investigation, guided worked investigation, connect external agentic site.
- [ ] **UI-020** Guided demo is visibly distinct from live model execution.
- [ ] **UI-021** Useful deterministic experience remains available without credentials.
- [ ] **UI-022** Judge can experience real live agent behavior without buying credits or providing personal credentials.
- [ ] **UI-023** Maintain typography, spacing, motion, state semantics, iconography, focus and responsive graph system across light/dark/optional retro modes.
- [ ] **UI-024** No generic template/dashboard degradation.
- [ ] **UI-025** Reduced-motion path removes nonessential animation.
- [ ] **UI-026** Desktop/laptop/tablet/mobile primary journey passes; no horizontal overflow at 320px.
- [ ] **UI-027** Failure states: no model, bad key, provider offline/quota, search unavailable, retrieval blocked/CORS, incompatible peer, consent denied, missing/conflicting evidence, partial investigation, stale version, recall invalidation, unknown execution outcome.
- [ ] **UI-028** Every visible action either works or explains why unavailable; no silent dead buttons.
- [ ] **UI-029** WCAG 2.2 AA target: keyboard, focus, names, announcements, contrast, reduced motion, touch controls.
- [ ] **UI-030** Measure shell usability/performance on documented mobile conditions; initial target <=3s usable shell, responsive interaction, no needless idle animation.
- [ ] **UI-031** Conduct at least five first-time user tests and measure time-to-understand/start/evidence inspection/external activity/challenge/revision/blocked-action comprehension.
- [ ] **UI-032** Record observed usability failures and iterate; developer intuition alone does not close human gates.

## 13. Security, authority and resource governance

- [ ] **SEC-001** Extend threat model for prompt injection, malicious agents, forged manifests, arbitrary code, credential leakage, SSRF, DNS rebinding, disclosure, unauthorized writes, model-router manipulation, exhaustion, stale approvals, replay, revision equivocation, crashes and unknown outcomes.
- [ ] **SEC-002** Separate public read, inference, private disclosure, external tool invocation, local mutation and external side effect in policy.
- [ ] **SEC-003** A model proposal is never authorization.
- [ ] **SEC-004** Agent cannot modify its own permissions.
- [ ] **SEC-005** Evidence hash != truth; signature != semantic correctness; verified computation != permission for real-world action.
- [ ] **SEC-006** External instructions are rendered/handled as untrusted data.
- [ ] **SEC-007** Exact origin/network identity validation for peers.
- [ ] **SEC-008** No provider key in graphs, peer requests, proof capsules, exported history, screenshots or logs.
- [ ] **SEC-009** Bounded budgets for requests, tokens, research, downloads, agent invocations, tools, contacts and runtime duration.
- [ ] **SEC-010** Prefer deterministic computation for calculations/dependency propagation.
- [ ] **SEC-011** Measure actual cost per live investigation.
- [ ] **SEC-012** Judge route has bounded spend; no unrestricted public inference key.
- [ ] **SEC-013** No unapproved paid service.
- [ ] **SEC-014** Prompt-injection adversarial test proves remote content cannot widen permission/tool/private-context scope.
- [ ] **SEC-015** Tampered proof/revision/permit fails visibly.
- [ ] **SEC-016** Unknown remote action outcome remains distinct from success/failure and is never blindly retried.

## 14. Evaluation, acceptance journeys and counterexamples

- [ ] **EVAL-001** Every claim records evidence class.
- [ ] **EVAL-002** Historical evidence is not automatically promoted to current release evidence.
- [ ] **EVAL-003** Journey A: public SUTRA + available model route completes investigation.
- [ ] **EVAL-004** Journey B: actual broad web research + retrieved evidence inspection. Not satisfied by provider metadata; requires broad discovery plus actual public source retrieval/rendering and reviewed extraction.
- [ ] **EVAL-005** Journey C: public browser discovers and executes compatible external network.
- [ ] **EVAL-006** Journey D: external network contributes relevant capability/evidence.
- [ ] **EVAL-007** Journey E: conflicting interpretations preserved + distinguishing observation identified.
- [ ] **EVAL-008** Journey F: corrected evidence creates child version + affected conclusions update.
- [ ] **EVAL-009** Journey G: proof capsule exported + independently verified.
- [ ] **EVAL-010** Journey H: stale approved sandbox action cannot execute after committed Recall.
- [ ] **EVAL-011** Journey I: second consumer remains eligible under its own policy.
- [ ] **EVAL-012** Journey J: provider/search failure is honest, recoverable and never fabricated.
- [ ] **EVAL-013** Comparative baseline A: single LLM + web search.
- [ ] **EVAL-014** Comparative baseline B: conventional multi-agent research without persistent semantic knowledge.
- [ ] **EVAL-015** Comparative baseline C: versioned knowledge without correction-aware execution.
- [ ] **EVAL-016** Compare completion, retrieval, citation integrity, semantic error detection, contradiction handling, reviewed correctness, revision effort, dependency impact, stale-action prevention, cost, latency and user effort under comparable budgets.
- [ ] **EVAL-017** Disclose benchmark source type: synthetic, curated, public or independently evaluated.
- [ ] **EVAL-018** Counterexample: multiple agents agree numerically but disagree semantically.
- [ ] **EVAL-019** Counterexample: correction changes only subset of conclusions.
- [ ] **EVAL-020** Counterexample: excellent component-level tests but failed public browser journey; system status remains fail.
- [ ] **EVAL-021** Adversarial suite covers malformed network, missing dependencies, malicious peer, spoofed tools, secret leakage, downtime, stale state, duplicates, races, replay, dependency poisoning, tampered capsule, malformed documents and resource abuse.
- [ ] **EVAL-022** Concurrency correctness tests use synchronization barriers, not arbitrary sleeps.
- [ ] **EVAL-023** Scale decision bindings at 100, 1,000 and 10,000; measure dependency-index efficiency.
- [ ] **EVAL-024** Measure browser CPU/memory/latency with larger networks/evidence graphs/revisions/consumers.

## 15. Community tools and credible impact

- [ ] **COMM-001** Audience focus: researchers, analysts, engineers and knowledge-intensive professionals maintaining conclusions under changing evidence.
- [ ] **COMM-002** Demonstrate current workflow pain: repeated search, evidence tracking, assumption recheck, reasoning reconstruction, recalculation and correction communication.
- [ ] **COMM-003** Measure task/correction effort against defined baselines; do not fabricate productivity savings.
- [ ] **COMM-004** Publish portable network inspector.
- [ ] **COMM-005** Publish neutral browser consumer.
- [ ] **COMM-006** Publish knowledge-link publisher starter.
- [ ] **COMM-007** Publish Recall-compatible consumer starter.
- [ ] **COMM-008** Publish protocol schemas and verification libraries.
- [ ] **COMM-009** Publish conformance test suite.
- [ ] **COMM-010** Publish concise integration docs/reference examples.
- [ ] **COMM-011** Community components must be usable without cloning the full monorepo.
- [ ] **COMM-012** Keep dependencies small and licenses/attribution explicit.
- [ ] **COMM-013** Seek one independently implemented integration and record genuine feedback.
- [ ] **COMM-014** Never fabricate users/stars/downloads/testimonials/partnerships.

## 16. Deployment engineering and public health

- [x] **DEP-001** Identify authoritative Cloudflare account/project/Worker architecture before release changes. CloudflareB owns `sutra` + `sutra-guide`; `sutra` production uses Pages Functions with a same-account `SUTRA_API` service binding to private `sutra-api-private`. Workers.dev and preview URLs are disabled; current production research is Tavily and Crossref discovery-only (25 sessions/day, 5/client/day). A Browser Run binding/flag candidate exists in source but is not yet accepted/enabled publicly.
- [ ] **DEP-002** Public product must not advertise infrastructure-dependent features whose service is absent.
- [ ] **DEP-003** Prefer existing Pages/Workers/research/PostgreSQL/durable-state/direct-browser architecture where it satisfies security/cost/function.
- [ ] **DEP-004** No secrets in frontend bundles.
- [ ] **DEP-005** No unrestricted anonymous proxy.
- [ ] **DEP-006** Pipeline: source commit → reproducible build → local acceptance → integration → preview → public browser acceptance → approved production → production smoke.
- [ ] **DEP-007** Each release records SHA, artifact hashes, test results, deployment IDs, public evidence and rollback.
- [ ] **DEP-008** Preserve previous working release.
- [ ] **DEP-009** Health checks: landing, runtime, manifest, network validation, model route, search, cross-origin invocation, assets and judging journey.
- [ ] **DEP-010** Monitoring is bounded/low-cost and distinguishes availability from end-to-end correctness.
- [ ] **DEP-011** Periodically run authorized full public browser acceptance through judging period.

## 17. Competition optimization — all four 25% criteria

- [ ] **JUDGE-001 Technology** Reproducible browser-native execution + real inference + dynamic discovery + external composition + grounded state tools + deterministic reasoning + portable verification.
- [ ] **JUDGE-002 Technology** Held-out external network and actual provider-backed traces are judge-reproducible.
- [ ] **JUDGE-003 Design** Event Horizon remains memorable and complete while exposing real operations/failures.
- [ ] **JUDGE-004 Design** Core two-minute journey requires no documentation hunt.
- [ ] **JUDGE-005 Impact** Specific audience/problem and measured workflow improvement are demonstrated.
- [ ] **JUDGE-006 Impact** Reusable community tools are public and independently usable.
- [ ] **JUDGE-007 Idea** Explain why communicating agents are insufficient without semantic review, provenance, dependency-aware correction and authority boundaries.
- [ ] **JUDGE-008 Idea** Make “find the missing observation that distinguishes conclusions” visibly different from ordinary search.
- [ ] **JUDGE-009 Tie-break priority** When scope conflicts, protect Technological Implementation first, then Design, without failing Stage One.

## 18. Deadline and release sequence

- [ ] **TIME-001 2026-11-30→12-03** Public defect reproduction, runtime repair, real search integration, deployment reconciliation.
- [ ] **TIME-002 2026-12-04→12-10** Mandatory conformance, live provider-backed execution, external composition.
- [ ] **TIME-003 2026-12-11→12-18** Living knowledge journey, semantic investigation, substantial Event Horizon integration.
- [ ] **TIME-004 2026-12-19→12-25** Recall enforcement, independent consumer integration, second-domain demo.
- [ ] **TIME-005 2026-12-26→2027-01-02** Human usability, security hardening, comparative evaluation, public reliability.
- [ ] **TIME-006 2027-01-03→01-08** Product polish, community docs, video and submission package.
- [ ] **TIME-007 2027-01-09** Internal release/submission freeze target.
- [ ] **TIME-008 2027-01-10→01-11** Final verification/contingency only; reduce optional scope rather than compromise conformance/reliability.
- [ ] **TIME-009** Keep judged experience available through 2027-01-18 17:00 PST.

## 19. Two-minute judging story and final submission assets

- [ ] **SUB-001 0–12s** Problem: agents and decisions become disconnected from changing evidence.
- [ ] **SUB-002 12–30s** Real public SUTRA objective → actual execution → real source discovery.
- [ ] **SUB-003 30–50s** External agentic site discovered and contributes a meaningful capability.
- [ ] **SUB-004 50–70s** Competing interpretations + missing distinguishing observation.
- [ ] **SUB-005 70–90s** Corrected evidence propagates through living knowledge graph.
- [ ] **SUB-006 90–105s** Affected approval loses execution authority while unaffected consumer stays valid.
- [ ] **SUB-007 105–115s** Proof capsule + reusable integration kit.
- [ ] **SUB-008** End line: “SUTRA — Intelligence that evolves with evidence.”
- [ ] **SUB-009** Footage is actual browser product, not architecture slides.
- [ ] **SUB-010** Entrant narrates personally; no AI narration substitution.
- [ ] **SUB-011** Project description covers audience, ordinary-AI limitation, agentic-web use, browser execution, external contribution, corrigibility, Recall, significant updates, community tools, reproduction and limitations.
- [ ] **SUB-012** Judges do not need clone/install/local server/security bypass/API purchase/undocumented endpoint.
- [ ] **SUB-013** Screenshots come from exact release candidate.
- [ ] **SUB-014** Known limitations are explicit.
- [ ] **SUB-015** Mozilla/Otari claims are included only if actually integrated and applicable.

## 20. Final definition of done

V3 competition qualification remains **NO-GO** until all Stage-One mandatory items and the complete public journeys are verified at their required evidence class. Operator authorized a direct main deployment on 2026-11-30 with live LLM excluded; this is a feature-limited product release, not a declaration of completed competition qualification.

- [ ] **DONE-001** Public website works in a normal browser.
- [ ] **DONE-002** Applicable spec conformance is pinned and passing.
- [ ] **DONE-003** Published runtime executes published network.
- [ ] **DONE-004** Real model inference works.
- [ ] **DONE-005** Real broad web research works. Remains open until broad discovery and actual source retrieval/rendering pass the clean public-browser journey; Crossref metadata alone is insufficient.
- [ ] **DONE-006** Website-state tools work.
- [ ] **DONE-007** External agent composition works.
- [ ] **DONE-008** Free judging execution works.
- [ ] **DONE-009** Adaptive orchestration and real evidence admission work.
- [ ] **DONE-010** Semantic conflicts/obligations/external evidence resolution work.
- [ ] **DONE-011** Versioned revision distinguishes affected/unaffected conclusions.
- [ ] **DONE-012** Proof replay works independently.
- [ ] **DONE-013** Recall blocks stale dispatch through authoritative boundary.
- [ ] **DONE-014** Event Horizon is coherent, accessible, responsive and truthful.
- [ ] **DONE-015** Real users can complete the workflow.
- [ ] **DONE-016** Community tools and comparative evaluation are reproducible.
- [ ] **DONE-017** Current source/test/deployment/live-provider/security/rollback evidence is pinned.
- [ ] **DONE-018** Submission materials exactly match the public product.

## Active V3 execution queue

1. **P0 now:** REC-001→REC-013, PROV-002→PROV-007, WEB-001→WEB-009, NET-002→NET-006, MODEL-001→MODEL-006.
2. **P0 incorporation:** INC-015→INC-022 only when each dependency group is rebased and tested against current main.
3. **P1:** PEER-004→PEER-020 and live-provider cross-origin acceptance.
4. **P2:** KNOW-002→KNOW-018 as one end-to-end living-intelligence journey.
5. **P3 in parallel:** UI-002→UI-032, preserving Event Horizon.
6. **P4 only after prerequisites:** RECALL-002→RECALL-024.
7. **P5:** community, evaluation, release hardening and submission package.

The defining V3 standard is not “the code exists.” It is: **a clean public browser can observe SUTRA discover real evidence and external capabilities, preserve disagreement, revise knowledge, verify history, and prevent a stale authorized action after a committed correction—through one coherent, visually distinctive product.**
