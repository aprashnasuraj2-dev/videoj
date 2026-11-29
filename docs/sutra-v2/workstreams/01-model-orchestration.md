# Model-independent orchestration

**Candidate / draft / no merge or release.** Parent: `092c7971602ee9e294e467efbb0d72c44121e480`.

## Existing open gates
V2-P14-BYOK-UX, V2-P14-BUDGET, V2-P02-RUNTIME

## Initial slice
Add a model substitution regression using the actual expression council and two separate provider workspaces; prove pinned contract identity and conditional proposal identity persist when the model changes.

State: Implementation candidate; exact child CI pending.

## Next dependency-ready work
Explicit route replacement ceremony, capability negotiation, heterogeneous actual model trial with authorization, bounded cancellation and budget accounting.

## Acceptance and adversaries
No automatic fallback; model replacement does not change existing pinned evidence or grant new disclosure; real model identity remains unverified.

## Verification boundary
Child JS regression is not full integration evidence. Maintain exact source revision, actual job and failure evidence in this file. No automatic authority, deployment, paid inference, or merge. Shared central registers are updated on integration; original open gates remain open.


## Parallel session candidate
New actual council regression: two providers run concurrently with same pinned contract and disclosure but opposite formulas and conditional results. Separate per-workspace budget accounting; a replacement provider guessing undisclosed fields is refused. No real provider/model identity or shared production budget proof.
Exact child CI pending.


## V2-182 candidate
One-shot in-memory explicit council approval captures exact host workspace/route handles, pinned contract, displayed binding disclosure, budgets and feedback policy. Replacement needs new preview and approval; plan bytes are not a capability. Regression mutates caller arrays/role after preview, refuses other route pin and repeated execution, preserves compiled proposal identity. Live identity and UI remain unverified.
Exact child CI pending.

### V2-182 approval lifecycle revalidation

Revalidate route/profile identity and plan admission after asynchronous preview hashing and just before one-shot execution. In the combined security candidate, also check the originally captured opaque publication-generation fence. Revoked route consumes an otherwise valid approval attempt without contact, charge or fallback. Standalone workstream does not establish the security generation contract; combined verification required.


## V2-183 candidate — operator-facing approval and credential lifecycle
Add a real built-browser operator console over the ephemeral credential vault, budget ledger and one-shot expression-council capability. Operator enrolls a memory-only synthetic credential, previews exact provider/profile/model/disclosure/budget and digest without dispatch, explicitly approves that digest, consumes it once, removes the credential, and must generate a new preview after replacement or disclosure change. The form clears credential bytes immediately; UI and storage never contain them after enrollment. Dedicated 360px Chromium regression requires one scripted local call, zero external requests, no credential echo, no browser storage, replacement pin change and revocation. This is operator lifecycle for the local rehearsal transport, not live provider authentication or paid inference. Exact CI pending.

## Phase 2 tranche — delayed provider outcomes (2026-11-28)

Parent and baseline: `074e13ef536c1eacb555d6a14925e0e4f2462a7f`. PR #66 is the integration candidate for this mandate, not main. All 16 listed PR workflows succeeded on the parent, including knowledge 46171194875, workspace 46171194990, semantic 46171194948. They do not certify this new tranche.

- V2-ORCH-002: existing `provider-workspace.js`, `protocol-workspace.js`, `authorized-routing.js`, capability negotiation and approved council tests provide bounded host declarations, not live interoperability. No rewrite.
- V2-ORCH-003 / V2-ORCH-004 / V2-P14-BUDGET / V2-RUNTIME-02: ledger previously rejected markUnknown after expiry. The workspace suppressed this error and lost the unknown outcome state. Reproduced against the exact parent ledger in isolated JavaScript. Fix retains unknown-expired state and conservative reservation, prevents abandonment from rewriting uncertainty, and exposes an immutable outcome histogram in the existing snapshot. 13 isolated patched-ledger assertions passed; committed Node ledger and workspace regressions require exact-head CI.
- V2-ORCH-005 / V2-SEC-001: existing generation fences and one-shot approval remain unchanged. No new authority or fallback.
- V2-ORCH-007: external authorized provider trial remains open. Logical lease expiry is not proof of upstream completion; no dollar cap, cross-process durable ledger, or per-investigation aggregate is claimed.
- Rollback: revert this tranche commit (do not reset or force push). No migration, external service, credential, semantic source or production change.

Scope: candidate implementation, no checklist closure. See [Phase 2 reconciliation](../phase2-reconciliation.json). Full integration, browser, independent replay and final performance evidence are pending at commit creation.

## Phase 2 tranche — decoded research credential boundary

Parent `f67d572904b360c45f370e9c3fe69b1924608b30`. The initial candidate's impact classifier failed (run 46173572539, job 141067159444) because the new structured inventory was unmapped. The exact path is now classified for knowledge verification; unknown JSON remains rejected. Failure history is retained.

V2-SEC-006 / SEC-003 / SEC-007: serialized JSON scanning missed a quote/backslash-containing credential in decoded values or keys. Exact-parent reproduction reached the injected transport. The broker now scans bounded parsed JSON leaf strings and keys plus model/system metadata before reservation, and decoded provider values/keys before publication. 10 isolated checks using the actual parser and broker with stubbed authorization, digest, secretLike and ASCII byte count passed. Three Node regressions cover input refusal, cross-vendor response keys/values and metadata. Unknown/failed reservations remain charged. Exact-literal detection across JSON encoding only, not arbitrary encoding, semantic exfiltration or DLP. No live requests.

Canonical checklist counts and semantic and authority boundaries remain unchanged.

## Phase 2 tranche — exact wire disclosure and host diagnostics

Parent `6616abd4632dcce14577149ec02fa9b12552b141`. The parent broker admitted the caller's pre-serialization object rather than the actual user-message packet. A non-enumerable serialization hook could add a field not authorized for the research planner; exact-parent isolated reproduction reached the injected transport. Now both source and decoded transmitted packet are admitted, and serialization failure is generic and precedes reservation. 5 isolated checks passed with the actual parser and broker and stubbed authorization/transport. This protects the trusted-call boundary, not arbitrary untrusted JS execution.

The local and mixed host runner diagnostics now expose the ledger's retained outcome histogram under budget.outcomes, while portable transfer remains limited to its existing pins and proof fields. The existing runner regressions assert settled totals. No change in execution authority or price/billing claims. This is still one-workspace accounting, not a distributed global budget or proof of remote cancellation. All gates remain open.

Parent evidence: first tranche bounded inference step passed in job 141067159599 and independent browser/replay job 141067159670 completed successfully. The corrected classifier passed run 46173802300 on the second tranche. Neither transfers green status to this head.

## Phase 2 — shared provider and investigation accounting

Parent `9752b9a06b207d2ea05d0a7f319a6aee3e0a3df3`: all sixteen exact-head PR workflows completed successfully.
The provider/profile distinction was previously missing, and multiple separately
approved tasks could not share an explicit investigation cap. The existing ledger
now reserves global/profile/provider/version counters atomically, with immutable
version policies, bounded registration, no resource refunds, and no scope transfer
to the model. Authorized route plans pin the scope limits and recheck capacity
before consent and dispatch. Reviewed-expression councils bind the same scope.
Existing unscoped callers retain global/profile/provider accounting.
Node tests cover group and investigation contention, expired unknown settlement,
scope conflicts and bounds, exact approved plan and wire isolation.
No paid calls, deployment or semantic kernel change. No distributed or currency
budget guarantee. CI at creation pending; no broad gate closure.

### Scoped budget verification correction
At `cc75a42bfac54f6b5448e78e21f49bcb885f8128`, runs 46175232578 and 46175232470 failed the new strict equality assertion on the intentional null-prototype plan policy (all four values matched). Retain this history; assert the prototype and immutability plus exact fields rather than require a different prototype. No resource/consent behavior or validation relaxed. The subsequent missing artifact was a consequence of the interrupted job. Fresh head CI is required.

## Phase 2 — exact wire identity and one-use logical dispatch

Parent `dbd65ab5dc569ce315d44bc75353ee1dcb2dc038`. Separately prepared requests previously could use the same
logical identity without an authoritative duplicate reservation check, and
the approval pinned operation and byte length but not the encoded wire bytes.
The existing ledger now consumes a version/invocation pair once at reservation
across profiles, route substitutions, failure, settlement and lease expiry.
Authorized provider graphs require one shared workspace and distinct invocation
IDs. Exact encoded request digest and endpoint appear in the plan; the consent
destination includes that endpoint. The protocol records immutable exact request
and response digests and usage for admitted responses, without exporting raw
wire data or credential values. Hybrid review binds its actual version pin.
Adversarial regressions cover duplicate preparations, concurrent execution,
unknown outcomes, mixed workspaces, and equal-length differing encoded bytes.
No distributed or upstream idempotency, proof of identity, billed cost, or
semantic/empirical authority. Exact-head CI pending; no broad gate closure.

## Phase 2 — PostgreSQL shared dispatch reservation

Optional trusted server-side authority with preprovisioned namespace, provider and version ceilings. Global row lock, atomic reservations and exact logical invocation key; successful known response releases only active count through local claim capability, unknown retains active indefinitely. Existing injected provider workspace remains portable, and local per-profile limits remain in force. Disposable loopback PostgreSQL tests cover contention, transactional rollback, scope isolation and actual approved route integration. No external deployment or billing claims. Exact-head CI pending.

## Phase 2 — durable credential-profile accounting

Database-required profile policies now join global/provider/version reservations in the same atomic transaction. Host maps each opaque handle ID to a stable provider-qualified alias; mapping cannot be rebound. Multiple workspace generations sharing an alias contend on the same profile cap. Missing stable binding or policy fails closed. Prior three-scope compatibility remains explicitly optional. Exact-head CI pending.

## Phase 2 — known precontact durable release

Separate durable terminal state for provably uncontacted acknowledged claims. Release only active counts, retain call and byte/token reservations and consumed identity. Stale/expired/cancelled before entering actual transport may use bounded host cleanup; lost guard acknowledgement or actual contact cannot. Exact terminal conflicts and real approved-route integration tested. CI pending.

### Phase 2 provider-origin retention — 2026-11-29

Candidate implementation: optional private result history is integrated at the actual protocol workspace admission boundary. Exact request/response bytes, decoded proposal, existing wire receipt and investigation/invocation/profile/model identity are sealed into immutable append-only entries. A retained earlier snapshot detects replacement of an entire rehashed prefix. Credential/profile replacement invalidates pending plans and preserves old source contracts and history bytes; old credentials never enter the history. Every current response metadata field is checked for live canaries before retention. Defaults remain non-retaining and no network authority is reconstructed from export.

Three focused tests pass locally, including real loopback TCP through distinct OpenAI-compatible and Ollama protocol routes, opposite proposals compiled over unchanged source evidence, stale-plan no-contact, independent Python wire reconstruction, six repinned or rehashed history mutants, opt-in/bounds/canary controls, and concurrent completion with pre-contact capacity refusal. Exact CI is required before ORCH-006 promotion. The local whole inference command additionally encountered the existing unsupported-filesystem refusal in local-invocation-fence tests; that refusal was not relaxed. Supported CI/Linux regression remains mandatory.


### Exact-head shared-authority checkpoint — 2026-11-29

Source `90081a07c311950f5bbc0432b692db777119f55e` passed all 16 PR workflows. The in-process shared resource authority now has bounded global/provider/investigation/operation reservation, concurrency, lease cleanup and conservative unknown settlement, and provider plus research-model paths share it. This materially advances V2-ORCH-003 but does **not** close it: peer/acquisition resource semantics are still separate where they are not model-provider resources, and cumulative disclosure units are intentionally not converted into monetary/provider budget units. Maximum registered operations/leases remain bounded by the implementation limits; no distributed billing or currency guarantee is claimed.

Provider/consent generation hardening is also materially stronger: opaque generation-bound capabilities survive only as metadata generations, credential rotation/restart invalidates stale authority, and a serialized historical wire receipt cannot become a provider dispatch capability. V2-SEC-001 remains open until independently retained durable revocation/generation authority is integrated across every host/consent path and local checkpoint rollback cannot resurrect it.


## V2-ORCH-003 exact-source candidate acceptance — 2026-11-29

Source `71ab53b634ced6ac09398fd0c0f96b3dc642108f` passed all 16 PR workflows. Autonomous-research run 46253334503, PostgreSQL job 141316298513 passed 28/28 provider/durable integration tests plus its companion PostgreSQL suites.

The accepted provider/model resource boundary now combines:

- durable PostgreSQL global, provider and investigation ceilings plus a unique per-call claim;
- call/input-byte/output-token/concurrency reservation before effect;
- optional estimated-cost reservation with actual-cost and overrun accounting;
- conservative retained reservation when model invoice cost is unknown;
- provider-workspace and research-model-broker contention through the same authority;
- known completion releasing only active concurrency while cumulative reservations remain consumed;
- unknown contacted response remaining active across authority reconstruction, blocking alternate provider fallback;
- pre-contact acknowledged release of active concurrency only; no refund of consumed identity/call/resource reservation.

Search/document acquisition budgets remain in the research authorization ledger, and evidence/peer disclosure remains in the consent ledger. Those units are intentionally not converted into provider tokens, calls or money; doing so would create false accounting precision. This separation is an accepted semantic boundary, not missing V2-ORCH-003 implementation.

Residual scope: this is engineering acceptance of the shared dispatch authority, not a statement about live paid-provider billing accuracy, currency conversion, multi-region PostgreSQL availability, upstream cancellation, or production deployment. Those require separate gates.
