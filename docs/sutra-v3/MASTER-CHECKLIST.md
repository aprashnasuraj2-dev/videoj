# SUTRA V3 master engineering checklist — 2026-12-13 reconciliation

## Authority

**Authority:** SUTRA_Core_Engineering_Plan.pdf, 2026-12-13, pages 5–12. This is the only active engineering queue. Earlier checklists and progress registers are historical evidence. Reuse the active V3 application and shared packages; this file is an execution index, not a competing plan.

Release-reconciliation PRs: **#103 and #104 (merged)**. Latest observed main at the start of the excellence work: `55f8114d8a7362c543902a057467b12659258998`.  
Application/source-tree identity: `088cfdc879bc8d86d71a1fe788b91abc88f41939`.  
Pre-reconciliation production: `b338bb9b811eedf211208a9767647b474c13999c`.

PR #80 remains isolated and must not be merged into this release.

## Evidence discipline

For each requirement, accept only current **AUTOMATED**, **LIVE PREVIEW**, **LIVE PRODUCTION**, or a precise **BLOCKED EXTERNAL** result. Controlled fixtures are valid only for the behavior they actually exercise. Historical runs remain historical.

The final release matrix and deployment evidence are attached to PR #103 so documentation does not create a self-referential SHA loop.

## Work orders

| ID | Priority | Requirement focus |
|---|---|---|
| T01 | P0 | Reproducible exact baseline, deployed identity and fresh Local/Public/BYOK surface. |
| T02 | P0 | Selection, availability and run state remain separated; late status cannot override manual choice; draft/cancel/recovery stay safe. |
| T03 | P0 | Preserve provider/endpoint/model discovery/manual entry/pools/custom endpoint/account lifecycle and no-secret boundaries. |
| T04 | P0 | Qualify real Public AI streaming/usage, a real internal tool call, cancellation/recovery and hosted deployment. |
| T05 | P0 | Immutable isolated controlled comparison with same task/route/model/rubric, equal independent execution ceilings per arm and no evidence crossing arms. |
| T06 | P0 | Exact selected peer is pinned and invoked exactly once; denial/change/cycle/no-fallback behavior remains enforced. |
| T07 | P0 | Successful declared peer reads produce bounded run-linked receipts; discovery/failure/no-read/raw arguments remain distinct. |
| T08 | P0 | One frozen 28-day board reference scores both arms; date/year/duplicate/expired/ambiguous failures invalidate comparison where required. |
| T09 | P0 | Accessible side-by-side result with attribution, unknowns, focus and 360/1280 no-overflow evidence. |
| T10 | P0 | Metadata export, digest-pinned public fixture, earlier-record import and zero-network deterministic offline replay. |
| T11 | P0 | Find deadlines / Use my key / Try locally / general composer remain usable with explicit consent before live external contact. |
| T12 | P1 | Existing detached kit exposes the same deterministic checks and licensed synthetic fixture; no recruiting/human-testing work. |
| T13 | P0 | Exact unit/build/browser matrix covers route, cancellation, evidence and pair-integrity guarantees with no skipped assertion relabelled success. |
| T14 | P0 | Identifiable exact candidate, live preview/production evidence, synchronized metadata and rollback qualification. |

Checkboxes remain intentionally open here: repository text is not the authority that marks itself passed. The immutable PR checks and final deployment evidence determine PASS/BLOCKED_EXTERNAL/NOT_VERIFIED.

## Known current facts

- Production Public AI is configured through `sutra/public-pool`; runtime admission is reported by `/api/status`.
- The baseline #104 pool uses Groq for plain chat and NVIDIA for tool turns. The excellence candidate changes both to NVIDIA-first with Groq fallback before streaming only, and caps ordinary requests at 512 and tool/comparison requests at 768 output tokens (or the lower configured operator ceiling). Candidate is not live until release qualification.
- `sutra/public-pool` is a logical availability alias, not sufficient A/B identity. Controlled Public-AI comparisons must pin the status-declared physical NVIDIA provider/model with fallback disabled, and the coordinator must compare routeRef + provider + model.
- A fresh production plain Public AI call on `b338bb9...` completed with `SUTRA_OK`.
- A fresh production decision review on the same revision completed the exact local workspace read but then failed during delegated execution. The reconciliation candidate therefore keeps the read mandatory while making analyst/critic delegation optional.
- No already-connected SUTRA BYOK account is available in the accessible browser state. Do not reconnect a real account just to fill this row.
- Earlier Deadline Desk live execution/read evidence is retained as HISTORICAL until repeated on the final revision.
- Static manifest capability and runtime provider availability are now separate concepts: the manifest declares configured capability; `/api/status` controls current admission.

## Release commands / exact-head gates

From repository root, exact candidate CI must exercise the plan-equivalent commands and current superseding browser suites, including:

```text
node --version
python3 --version
rustup --version
npm run build:pages
npm run test:knowledge
npm run test:investigation-browser
```

The current comparison/browser suites may supersede an obsolete proposed filename; do not add a redundant test solely to match a historical name.

## Promotion / rollback

Before promotion retain:
- Pages: `686d2b44-a305-476f-b246-d6d51acb0dab`
- Worker deployment: `3bf7aef8-3639-4408-a589-76bdd3463d72`
- Worker version: `32831603-3bbf-4da1-b558-a3ae4e9f4d4f`

If Worker source is unchanged, do not redeploy it. Promote Pages only after exact-head checks. Verify `/build-info.json`, `/agents/agent-manifest.json`, `/api/status` and the key production visitor path after deployment.

After engineering-testable T01–T14 are closed or precisely externally blocked, stop adding unrelated engineering surface and move to demo/product presentation.


## Excellence release increment — 2026-12-14 (PR #106)

Release-focused security authority: [SECURITY-REVIEW-2026-12-14.md](SECURITY-REVIEW-2026-12-14.md). It preserves residual counterexamples and is not a certification.

Fresh deployed-baseline observation: [PRODUCTION-OBSERVATION-2026-12-14.md](PRODUCTION-OBSERVATION-2026-12-14.md). It describes the current production predecessor only; it is not candidate acceptance.

This extends T01–T14 rather than replacing them. Source changes are candidate-only; CI and live observations must remain revision-specific.

| Dimension | Candidate increment | Remaining acceptance gate |
|---|---|---|
| Public AI | NVIDIA-first, 512/768 output ceilings, strict exact-route free admission, credential snapshot, Groq pre-stream fallback only; physical-attempt quota/concurrency, bounded health/cooldown and distinct total/TTFT/idle/cancellation handling are implemented | Verify exact-head automated suites, actual zero-charge entitlements and authorized live multi-turn/provider qualification |
| Intelligence | Selective delegation; deterministic source-detail review covers valid normalized dates, year, currency identity+amount, units, identifiers, numbers and limits while keeping omission as review | Exact-head verification and authorized live comparison remain; semantic truth remains outside the deterministic checker |
| Discovery | Generic user-approved manifest discovery, strict bounded descriptions and publisher-agnostic local capability ranking; curated peers remain optional examples | Exact-head verification plus fresh independent live discovery/inspection/execution when authorized |
| Interoperability | Existing browser runtime, publication, portable definitions and peer pinning retained | Fresh inbound and independent outbound evidence on final revision |
| Evidence | Execution/read receipts and browser ledger separate user, deterministic, model and external material; peer/MCP result digests are explicitly labeled as read observations/results, never contribution integrity or truth | Exact-head browser verification and fresh live evidence on the final revision |
| Living outcomes | V2 dependency digests distinguish artifact/result changes; explicit dependency→claim bindings permit selective refresh planning, otherwise full retained-answer review; no background polling or overwrite | Exact-head verification; selective live refresh remains an explicit user-run action |
| Product and brand | Primary Ask → Discover → Approve → Collaborate → Understand → Continue flow; progressive advanced configuration; browser qualification already covers 360/768/1440, keyboard/reflow and serious/critical accessibility findings | Exact-head browser verification and any owner-authorized domain migration |
| Security | Fail-closed exact-route admission and shared health, credential snapshot, bounded quota/concurrency, malicious-peer/private-context/nested-destination/header/CSP/CORS/source-map/dependency/license regressions | Exact-head verification, live deployment review and residual semantic prompt-injection/supply-chain risk |
| Impact and presentation | Preserve prior positive and negative experiments; use live independent deadline capability as flagship only if requalified | Real observed live demo, independent baseline, honest video and submission evidence |

**Strict pool rollout:** `SUTRA_POOL_FREE_ADMISSION` must contain current operator-attested admission records keyed by physical provider, using the existing free-admission schema, exact model and credential binding. Never fabricate records or assume a free model is usable. No valid route means disabled. Groq without valid admission cannot be a fallback. Promote the **compatible candidate frontend first**. It intentionally refuses the old unqualified `publisher-configured` pool, so Public AI remains temporarily fail-closed rather than using an unqualified route. Only after valid admission records are configured and the frontend promotion is confirmed may the strict Worker policy be promoted. The old frontend does not recognize the new routing policy, so do not reverse this order. Before authorized promotion confirm that the Worker can serve the intended route with valid records, and preserve a rollback version. No provider credential, attestation binding secret or raw admission configuration belongs in public evidence.

**Domain gate:** the inspected Pages project had no custom domain; the checked account did not expose the proposed existing calendar domain zone. Do not purchase or select an unowned domain. After ownership and authorization, audit allowed origins, ingress canonical origin, OAuth callbacks, CSP/CORS, storage scopes and public network URLs; preserve the previous origin for compatibility, and test both. Domain migration is not performed by this candidate.

**Final presentation:** demonstrate a current question requiring external evidence, the recommended capability and explicit approval, a real independently published agent's observed contribution, a fixed-route comparison and reusable evidence. Distinguish live, fixture and historical observations. Retain Simpson's paradox as an explicitly local scripted secondary example. No winning-score estimate or submission readiness claim is justified until final live qualification.


## PR #106 current completion register — 2026-12-14

This is the current acceptance register for the good-to-excellent increment. Earlier rows above describe starting state and remain historical context. Status terms retain the evidence discipline defined at the top of this file.

| Workstream | Current state | Acceptance status / remaining blocker |
| --- | --- | --- |
| Exact-head CI | Historical queued-head failures were traced to concrete regressions (moved provider-health import, origin-audit self-reference, missing protocol accumulator import, and pre-fix real-epoch provider-health validation); fixes were committed without weakening assertions. The branch Actions backlog remains large, so post-fix exact-head workflows are still queued. | **NOT VERIFIED** until the latest branch head finishes all triggered workflows; older-head success/failure is diagnostic only |
| Public inference reliability | NVIDIA-first eligible routing; 512/768 output caps; strict per-physical-route free admission; physical-attempt quota; per-provider active leases now outlive the 60 s maximum request deadline; TTFT/idle/total classifications; cancellation releases leases without poisoning health; malformed/missing shared health fails closed; real 2026 epoch timestamps are accepted. Key revisions: `cfda3a1`, `46f2f0c`, `03de048`, `57e4af3`, `8d1846d`, `7039b5f`, `76e3ed7`. Tests: `services/sutra-api/test/inference.test.mjs`, `provider-health.test.mjs`, `quota-transport.test.mjs`. | **IMPLEMENTATION COMPLETE / AUTOMATED VERIFICATION PENDING exact-head CI**; **BLOCKED EXTERNAL** for current zero-charge entitlement and final live provider qualification |
| Deterministic preservation | Local review covers valid normalized calendar dates/years, currency identity+amount, units, identifiers, numbers and explicit limits; omission remains review and same-category replacement may be conflict. Revisions `a02dc74`, `531743e`; direct current-branch smoke checks cover NPR→USD conflict, USD↔$ and रु.↔NPR equivalence, leap-day validity and impossible-date rejection. | **IMPLEMENTATION COMPLETE / AUTOMATED VERIFICATION PENDING exact-head CI**; semantic correctness/external truth intentionally remain unverified |
| Generic discovery | User-approved manifests declare bounded descriptions; question-to-capability ranking is local and publisher-agnostic; curated entries are examples only; graph inspection and execution remain separate consent steps, including a distinct approval for the declared graph resource. | **IMPLEMENTATION COMPLETE / AUTOMATED VERIFICATION PENDING exact-head CI**; final independent live interoperability is revision-bound |
| Evidence / attribution | Browser ledger separates user input, deterministic computation, external material and model synthesis with narrow truth-status labels; peer/MCP digests now carry explicit `peer-read-observation` / `mcp-read-result` kinds so a read digest cannot be mistaken for contribution integrity. Revisions `6bf287c`, `9463dc8`, `5726856`; direct current-head projection keeps both external rows `unverified-external`. | **IMPLEMENTATION COMPLETE / AUTOMATED VERIFICATION PENDING exact-head browser checks** |
| Living outcomes | V2 retains bounded dependency identity/result/artifact digests without raw tool arguments; artifact-only and result-only changes are distinguished; `planOutcomeRefresh` narrows impact to named claims only with an explicit dependency→claim binding, otherwise full retained-answer review; SDK/browser exports and example added; no background polling or auto-overwrite. Key revisions: `6f67e0b`, `541e9a6`, `f9db2f3`, `133a402`. Tests: `apps/sutra-v2/src/consumer/living-outcome.test.mjs`. | **IMPLEMENTATION COMPLETE / AUTOMATED VERIFICATION PENDING exact-head CI** |
| Controlled evaluation | Direct model vs SUTRA alone vs SUTRA + peer retain fixed physical provider/model and equal independent ceilings; UI exposes four separate token/latency overhead ratios only when observed denominators exist; a second translation/date task class now proves direct-sufficient/no-value and collaboration-degradation controls; both deadline and translation references support reproducible fixture methodology, with translation replay at zero network/model calls. Key revisions: `10e3874`, `179e13d`, `ba0fb43`, `0375873`, `6780c9e`, `40f4467`. Tests: `controlled-comparison.test.mjs`, `comparison-view.test.mjs`, `offline-evaluation.test.mjs`. | **IMPLEMENTATION COMPLETE / AUTOMATED VERIFICATION PENDING exact-head CI**; final live measurement remains revision-bound |
| Consumer product | Primary flow communicates Ask → Discover → Approve → Collaborate → Understand → Continue; Public AI one-click entry; advanced tools remain progressive disclosure; status now distinguishes admitted/degraded/cooldown/temporary shared-health failure/disabled/unqualified/unreachable so it does not advertise a pool that inference would refuse. Revision `df3d1db` plus status tests `bdccffe`, `76e3ed7`. Existing browser qualification covers 360/768/1440 px, keyboard focus/Escape/skip-link, reflow and serious/critical axe findings. | **IMPLEMENTATION COMPLETE / AUTOMATED VERIFICATION PENDING exact-head browser/accessibility workflows**; final live usability not claimed |
| Security/privacy | Untrusted peer output is quoted data with structural authority separation; exact route/key boundaries, fail-closed free admission, physical-attempt quota/concurrency, explicit Cookie/Referer/Origin non-forwarding, strict provider-attempt/health transport envelopes, malformed health fail-closed before provider contact, CSP/CORS/static inventory controls, source-map exclusion, credential canaries, pinned notices/licenses and high/critical npm advisory gate. Key revisions include `eb41efc`, `f52d3e0`, `49052fe`, `94655c3`. | **IMPLEMENTATION COMPLETE for engineering-testable threat controls / AUTOMATED VERIFICATION PENDING exact-head CI**; residual semantic prompt-injection/supply-chain risk and live deployment review remain documented blockers |
| Inbound interoperability | Generic peer loader has historical real independent BacaJelas/VoiceLoom/Deadline Desk execution; candidate preserves and strengthens loader | **HISTORICAL live**; final candidate repeat is **BLOCKED EXTERNAL** until deployed/authorized live qualification |
| Outbound interoperability | Built SUTRA publication is consumed by a separate neutral runner and pinned official `check_partner.mjs` validator without private SUTRA backend integration | **AUTOMATED candidate** once exact-head workflow passes; final public HTTPS consumption remains revision-bound |
| Domain/brand | CI origin-migration inventory now enumerates active canonical-origin surfaces and fails on unregistered hardcoding | Engineering-ready; **BLOCKED EXTERNAL** on owner-approved domain/brand. `SUTRA.AI` has conflicting registered software branding and `sutra.network` is a premium resale name, so no purchase/migration is authorized |
| Competition conformance | Launch Profile 0.2 pin independently verified; current 0.3 compatibility also tracked; current rules/video/judging gates reconciled in DEVPOST-ALIGNMENT | Engineering documentation complete; final public URL/video/screenshots/submission are **BLOCKED EXTERNAL** owner actions |
| Production promotion | Rollback identities retained; no candidate production mutation performed | **BLOCKED EXTERNAL** until exact-head green, Public AI admission records are valid, and owner authorizes promotion |

### Continuation evidence — exact requirements reconciled

- **Provider active concurrency + release + deadlines:** requirement implemented across `quota.js`, `inference.js`, `provider-health.js`; revisions `cfda3a1`, `bb587b8`, `46f2f0c`, `03de048`, `1dd4bb1`, `aae24d0`, `57e4af3`, `7039b5f`, `d657b9a`. Automated evidence is in the API inference/provider-health/quota-transport suites. Observed status: implementation present; exact-head workflows still queued. Remaining blocker: CI completion and authorized live provider observation.
- **Living Outcome recalculation scope:** revisions `6f67e0b`, `541e9a6`, `f9db2f3`, `133a402`. Automated evidence covers result-only vs artifact-only changes, explicit selective claim bindings, ambiguous binding rejection and conservative full-answer review without bindings. Observed status: implementation present; exact-head CI pending. Remaining blocker: none engineering-local beyond CI; no background rerun claim.
- **Controlled comparison methodology:** revisions `10e3874`, `179e13d`, `ba0fb43`, `0375873`, `6780c9e`, `40f4467`. Automated evidence covers the four overhead ratios, direct-sufficient/no-value control, collaboration-degradation control, second task class and zero-network fixture replay. Observed status: implementation present; exact-head CI pending. Remaining blocker: genuine live comparison only when authorized route/account evidence permits.
- **Shared health fail-closed consistency:** inference and `/api/status` now require a trustworthy complete shared provider-health snapshot for an admitted hosted pool; revisions `8d1846d`, `94655c3`, `682585f`, `bdccffe`, `76e3ed7`. Observed status: implementation present; tests assert zero physical contacts on corrupt state and a distinct visitor-facing temporary-health state. Remaining blocker: exact-head CI.

### Release blockers that code cannot honestly close

1. **Exact latest HEAD must be green.** A prior successful SHA never transfers acceptance to a later commit.
2. **Publisher-funded inference entitlement:** valid `SUTRA_POOL_FREE_ADMISSION` records for the actual NVIDIA/Groq physical routes are required. Do not fabricate them and do not use paid fallback.
3. **Final deployed qualification:** fresh Public AI/internal-tool, selected independent peer, public artifact/CORS, cancellation/recovery, desktop/mobile and export/replay observations must be bound to the final deployed revision.
4. **Custom domain:** no domain purchase or brand selection is authorized. Current Pages URL is competition-valid; do not jeopardize release identity for cosmetic migration.
5. **Human submission artifacts:** the entrant must explain the project in the <2 minute video and must personally review/publish the YouTube video, screenshots and Devpost submission.
