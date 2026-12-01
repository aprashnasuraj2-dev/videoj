# SUTRA Core v1 — candidate consumer guide

SUTRA Core reuses the existing reviewed semantic, exact quantity, frontier and portable knowledge kernels. The browser entry already published by SUTRA is `knowledge-runtime.js`; this candidate adds `coreContract` and `executeCore` to that entry. The build generates `sutra-core-contract.json` from the same immutable descriptor. No separate backend, solver, arbitrary code executor, API key or model is required for these operations.

## Consumer example

Load the version of the module you have reviewed from the same-origin release, or an explicitly trusted release origin allowed by your application's CSP. Importing code runs it in the consumer origin; do not import arbitrary peer JavaScript. Release qualification and pinned consumer integrity remain separate.

```js
import {coreContract, executeCore} from './knowledge-runtime.js';
const graphText = JSON.stringify({schemaVersion:1,nodes:[
  {id:'x',kind:'input',value:'2',dimension:[0,0,0],basis:'declared input'},
  {id:'y',kind:'input',value:'3',dimension:[0,0,0],basis:'declared input'},
  {id:'sum',kind:'derive',op:'add',args:['x','y']}
]});
const response = await executeCore(JSON.stringify({
  profile:coreContract.profile,operation:'evaluate_graph',input:{graphText}
}));
if(response.status==='completed'){
  console.log(response.result.report.receipts.find(r=>r.id==='sum').outcome.value);
}
```

Expected fixture result: `5/1`. This is exact arithmetic on caller declarations, not empirical verification.

| Family | Operation | Existing implementation |
|---|---|---|
| Understand | triage_reviewed | semantic-triage.js (reviewed candidates; no natural-language compiler claim) |
| Challenge | challenge_claim | portable-knowledge-operation.js / semantic-witness-search |
| Acquire | plan_observations | frontier.js (finite observation planning, no external fetch) |
| Compute | evaluate_graph | index.js exact quantity verifier |
| Revise | preview_revision, fork_investigation | portable-knowledge-operation.js / investigation-revision |
| Replay | replay_investigation, replay_graph | portable-knowledge-operation.js / index.js |

The top-level request is closed JSON text, max 256 KiB UTF-8 and max depth 16, with strict duplicate-key refusal. Inner kernels enforce their own tighter domain/graph/semantic/pin limits. Two large artifacts may exceed the combined envelope and be refused. Success only means the operation returned: its result may explicitly contain an unresolved, unsupported or false replay outcome. Refusals return a stable category without raw source/error text. No operation authorizes a provider request, publication, evidence adoption, external actions or a mutation of a caller workspace. Actual cross-origin import and independent consumer adoption are not claimed until tested on a real release.

Source tests compare every operation against its original engine and exercise malformed/tampered inputs. Built-entry tests check generated contract parity and an exact graph execution. Existing browser bridge and agent network are retained; adding new agent-callable operations must follow the existing consent and admission contracts rather than silently broadening them.


The manifest candidate now advertises get_core_contract and execute_core through both the page and read-only cross-site action bridge. Bridge requests are capped at 12,000 UTF-8 bytes and results at 48,000 bytes, below the existing transport limit. Larger local Core requests should use the reviewed module rather than the bridge. The action accepts only caller-supplied JSON text, never workspace state. A local two-origin fixture checks import and parity; it is not proof of independent adoption.

## Versioned output contract and local SDK types

Each operation now advertises `outputSchema` alongside its existing input and human-readable output profile. The generated contract includes a JSON Schema 2020-12 response envelope, discriminated by operation and completed/refused status. A refusal never contains a result; a completed replay may legitimately return false. Exact graph receipt fields and outcome alternatives are described explicitly. Nested domain-specific reviewed reports and observation-plan branches remain structured JSON owned by their canonical kernel, not a claim that the public schema recursively certifies all semantics. The parity suite checks representative actual results against the advertised schemas, in addition to exact canonical engine parity.

The source package exposes `@sutra/knowledge/public-core` through its private workspace package export, with [TypeScript declarations](../../packages/sutra-knowledge/public-core.d.ts). It is not a published npm package. Browser consumers continue using the existing `knowledge-runtime.js` module; the declarations are available from source without adding another public deployment artifact. No package registry, new solver or remote code admission is introduced.

Guided support results now use the existing Proof Workbench `sutra-local-proof/v1` archive exporter and inspector for file downloads and replay. The raw graph/report pair remains accepted for SDK interoperability. That narrow exact-graph archive is not the more comprehensive reviewed investigation or historical debugger Proof Capsule profile.

## Implementation inventory (PIV-013; inspected source at 967dbf14)

The following is a source map, not a separate execution queue. These are existing implementations; only the eight documented Core operations are currently part of the public deterministic contract. Other entries are not automatically exposed or authorized by this inventory.

| Existing implementation | Actual interface / call graph | Data and authority boundary / regression |
| --- | --- | --- |
| packages/sutra-knowledge/index.js | createVerifier, replayReport, revisionDependencyClosure; graph compiler → bounded exact evaluator → pinned receipts | Rational arithmetic, dimension compatibility, 256 nodes; no arbitrary code. Existing kernel and revision-dependency-closure tests. |
| packages/sutra-knowledge/semantic-triage.js; semantic-investigation.js; controlled-roundtrip.js | triageReviewedInterpretations → evaluateSemanticInvestigation; createSemanticInvestigationSession; renderInvestigationRoundtrip/exportInvestigationRoundtrip | Reviewed, pinned contract/batch/annotations and controlled-language reconstruction, not free-text semantic truth. semantic-triage, semantic-investigation and controlled-roundtrip tests. |
| packages/sutra-knowledge/semantic-witness-search.js; semantic-counterfactual.js; structural-exposure.js | searchSemanticWitnesses → challengeSemanticInterpretations; auditStructuralExposure → portable challenge | Finite synthetic single-binding perturbations, declared source lineage; neither physical feasibility nor independent sources established. semantic-counterfactual and public-core tests. |
| packages/sutra-knowledge/frontier.js; clarification-plan.js; source-economics.js; robust-acquisition.js | evaluateFrontier; planInvestigationClarifications; solveSourcePolicy/sourceEconomicsExport; planRobustAcquisition → evaluateSemanticWorldGrid | Declared worlds/offers/costs, missing-observation policy; plans do not spend, retrieve or authorize. robust-acquisition and frontier tests. |
| packages/sutra-knowledge/authenticated-acquisition.js | createAuthenticatedObservationClient → pinned consent + bounded observation fetch → verifyAuthenticatedObservation/replayAuthenticatedAcquisitionPath | Node crypto, independently trusted signer key and challenge required; no browser availability inferred. authenticated-acquisition tests. |
| packages/sutra-knowledge/investigation-revision.js; evidence-revision-transaction.js; portable-knowledge-operation.js | seal/replay/compareInvestigationVersions, createInvestigationReplaySession; prepare/export/openEvidenceRevision; previewPortableRevision/forkPortableKnowledge | Exact immutable parent, explicit replacement spans, stale rejection; proposed child is not an adopted action. investigation-revision, evidence-revision-transaction and public-core tests. |
| packages/sutra-knowledge/proof-capsule.js; aligned-capsule.js; apps/sutra-v2/src/event-horizon/proof-model.js | create/verifyProofCapsule for debugger fixture; create/verifyAlignedCapsule for finite typed worlds; createProofSession/exportProof/inspectProofArchive for local graph | Distinct existing profiles with different pin contracts; local graph archive is not full computational capsule. proof-capsule, aligned-capsule and browser archive regression. |
| packages/sutra-runtime/index.js; apps/sutra-v2/src/runtime-entry.js | compileNetwork → runNetwork, executionLimits, loadLocalNetwork/loadPeerNetwork, resolveSymbolicPeerLinks; site tools, external MCP, private-context policy | Explicit runtime capabilities, caller-owned model, bounded execution and consent; public bridge does not grant private workspace scope. Runtime tests and peer-consent-browser. |
| packages/sutra-consent/index.js | createConsentInspector/pinConsentInspector → fetchJsonWithConsent; normalizeContact; createDisclosureConsentInspector; authority lifecycle/disclosure budget | Exact destination and disclosure checks, credential omission, no restored approval from imported data. consent tests. |
| packages/sutra-inference/browser-byok.js; package.json exports | inspectBrowserModelConfig/createBrowserByokAdapter; credential-vault, budget-ledger, provider/protocol workspace, hosted/loopback/authorized routing | Direct browser adapter closure, no credential persistence; live provider/CORS/availability must be independently demonstrated. browser-byok and operator browser tests. |
| services/sutra-api | Worker inference, quota, research, public-url-policy, browser-run-retrieval, status; documented same-origin service bindings | Optional hosted service, inference disabled per README, research subset documented as Crossref only; no current live availability inferred from source. Existing service quota, inference, retrieval and runtime integration tests. |
| apps/sutra-v2/src/knowledge-runtime-entry.js; public/agents/knowledge-actions.js; bridge/action-bridge.js | executeCore and coreContract → same deterministic engines; explicit public Core actions and shared artifact transport | Read-only and authority NONE; limits/denials tested in public-knowledge-actions and action-bridge-browser. |

PIV-013 remains active pending checking remaining scope adapters, model-to-reviewed proposal interfaces and optional-service boundaries; no additional generic solver or package duplication needed.

### Remaining reusable admission and lifecycle interfaces

| Existing module | Call path / typed inputs | Qualification |
| --- | --- | --- |
| scope.js | compileScopedComparison → compareScopedQuantities → exact verifier | Exact declared quantity kind, scope and unit; equal dimensions alone do not establish comparability. |
| semantic-input-pathways.js; semantic-operation-schema.js; semantic-pathway-review-host.js | normalize/compileSemanticPathway, proveSemanticPathwayConvergence; closed operation roles; createPathwayReviewHost | Five pathways (structured table, template, user expression, document extract, model proposal) converge only against already reviewed contract; host approval remains separate. |
| semantic-hybrid.js; approved-expression-council.js | prepareHybridSemantic → admitHybridResponse → evaluateHybridSemantic; prepareApprovedExpressionCouncil | Untrusted model proposals constrained to supplied binding IDs/spans and approved packets. Host-held exact one-shot plan; no automatic disclosure or model invocation in public Core. |
| knowledge-link.js; sutra-runtime/external-network-explorer.js | admitKnowledgeLinkText → loadPinnedKnowledgeResource/loadKnowledgeLink; createExternalNetworkExplorer → inspect/compose/invoke | Exact origin and digest, data-only resource, consent before contact; discovery grants no execution. |
| workspace-checkpoint.js | exportWorkspaceCheckpoint/openWorkspaceCheckpoint → draft checkpoint and investigation history | Exact replay of draft/baseline/history; no cached authority, provider route or consent. |
| sutra-inference/authorized-routing.js; provider-workspace.js | rankProviderRoutes → prepareAuthorizedProviderTask → runAuthorizedProviderGraph; createProviderWorkspace | Explicit capability, consent and budget; injected transport laboratory is not a provider connection. |
| services/sutra-api/worker.js | handleSourceTools and fetch → configured inference/quota, source-tool and retrieval policy | Operator-hosted optional service; browser-first Core never depends on it. |

Developer Studio loads runnable examples on demand. Education: exact declared 1500 mm → 3/2 m via existing scope compiler. Research: existing publicResearchVersion engineering fixture (pinned historical numeric transcriptions, not live acquisition). The console uses executeCore directly and shows actual structured response/refusal. No separate interpreter or invented provider. Source and browser tests exercise all eight examples; screenshots are local evidence only.

TypeScript smoke: the repository declaration blob e15383dbaf25ef134b9858e96898529b14f14923 was reproduced byte-for-byte (git hash-object) and typechecked with local TypeScript 5.8.3, strict/noEmit, ES2022 NodeNext. A consumer checked discriminated compute/replay/refusal handling and compile-time rejection of unsupported fetch and extra request authority. This verifies declaration use, not a separately installed npm distribution.

## Additive local Core operations (candidate 46745183)

Existing eight operation IDs and their input/result shapes remain unchanged. Ten more thin adapters call existing canonical engines, not new solvers. Each descriptor now includes stable ID, permission NONE, provenance, compatibility, input/output schema and limits; the published contract explicitly distinguishes the smaller bridge envelope from direct local module use.

| Operation | Canonical engine | Boundary |
| --- | --- | --- |
| compile_reviewed_pathway | sealAndCompileSemanticPathway | Five reviewed evidence representations; untrusted model proposal stays untrusted; host review token cannot be imported. |
| explain_investigation | renderInvestigationRoundtrip | Pinned controlled-language reconstruction, not semantic equivalence. |
| plan_clarifications | planInvestigationClarifications | Ranked questions, no inferred answers. |
| plan_source_economics | sourceEconomicsExport | Shared source costs in finite hypothetical worlds. |
| plan_robust_acquisition | planRobustAcquisition | Bounded minimax under declared loss/exposure, no real observation. |
| compare_scoped_quantities | compareScopedQuantities | Declared kind/unit/scope checks, exact SI arithmetic. |
| export_evidence_revision | exportEvidenceRevision | Atomic proposed child and portable transaction, no adoption. |
| open_evidence_revision | openEvidenceRevision | Independently supplied parent, plan, child and snapshot pins. |
| create_proof_capsule | createProofCapsule | Exact text of existing debugger profile; separately retain digest. |
| verify_proof_capsule | verifyProofCapsule | Existing deterministic replay, not a general capsule or external source certification. |

The shared sample modules reuse existing tests' synthetic fixtures. The browser developer console loads all 18 examples on demand. New source regressions compare actual returned results to each canonical function, reject stale pins and extra authority, compare all five reviewed pathways, verify host-held one-shot approval/refusal, and pass actual Core-produced capsule bytes to the independent Python verifier. The private workspace still holds execution and model credential authority; these operations do not change that boundary. The 18-operation candidate requires fresh checks.

### SDK distribution and three-surface parity candidate

The existing build now copies the exact Core TypeScript declarations to `knowledge-runtime.d.ts`, alongside the generated contract and stable JavaScript module. This is a candidate public build artifact, not npm publication or a deployed HTTPS assertion. CORS and ingress inventories admit exactly that declaration path, not a general text or arbitrary asset glob.

The neutral browser integration takes six actual workspace-generated requests, one per capability family, and compares exact responses from the local console, a separate-origin direct module import and the existing read-only bridge action. It records actual UTF-8 request/result byte lengths and refuses oversized samples rather than relaxing bridge limits. The comparison proves local integration parity, not independent ownership or live provider qualification. The existing workspace directory groups the same views into Explore, Investigate, Experiment, Compare, Connect and Library, and adds a route to the single existing Developer Studio console. No new runtime or state store.

## Computational Capsule v2 (additive SDK API)
V1 debugger capsules remain byte-compatible. V2 uses the same exact-byte envelope and independently retained digest model, with an explicit new payload version because v1 is intentionally tied to a single synthetic fixture. The stable Core module exports `createComputationalCapsule`, `verifyComputationalCapsule`, `previewComputationalRevision` and `createComputationalRevisionHost`. No new operation IDs or bridge authority are introduced. Root input is closed JSON: `{kind:"exact_graph",graphText}` or `{kind:"reviewed_history",historyText,historyPin}`. V2 replays existing graph and reviewed history engines, includes typed input/source pins, operations/dependencies, exact current results, unresolved obligations and a recomputed parent chain. It supports at most four transitions and 256 KiB UTF-8 envelope; oversized and unsupported data is refused, not truncated. Graph correction/fork and reviewed-history branch fork/explicit evidence-transaction correction are previewed without mutation; host-local approval tokens are one-use and stale parent or revoked generation refuses. No approval is serialized. The workbench exposes graph create, inspect, fork, correction, explicit approval, independently pinned import/export and stage-as-draft; reviewed-history transitions are available in the same SDK. Capsule includes caller data; review before sharing. Replay is not authenticity, freshness, empirical or semantic verification. No live publication is claimed.

## Provider and conformance quickstart (candidate)

Use the stable built `knowledge-runtime.js` entry. The optional `inspectCoreProvider({manifestUrl,decide,signal})` adapter requires exact per-resource approvals; `readObservation(id,scope,{signal})` returns replayed input-only data, not truth, permission or remote code. `revoke()` aborts the session. Generate a local static reference with `node tools/sutra-knowledge-publisher/core-observation.mjs NEW_OUTPUT_DIRECTORY` (or `--alternate` for a held-out synthetic publisher). Host it separately with JSON and the exact CORS paths generated in `_headers`. No publisher SDK runtime or backend required. The data-only extension is not a hosted MCP façade. The existing neutral consumer browser test imports the Core from a third origin, authorizes the data, constructs its own graph, and replays it using the independent Python verifier. No user data or credentials are transmitted. No public independent adoption claimed.

Run `node --test packages/sutra-knowledge/test/core-conformance-v1.test.mjs` for 413 explicitly identified cases, generated by `examples/core-conformance-v1.mjs`: 405 signed/zero integer arithmetic and comparison combinations, three dimensional incompatibilities, five invalid graph cases, plus positive and negative replay for each admitted case. The independent BigInt expectation is not copied from kernel results. Scope does not establish full semantic/network coverage. The Developer Studio's Education and Research examples use the same Core contract and are labeled synthetic and historical transcription respectively. Developer usability targets are not measured by automated tests.

## Public refusal handling (v1 contract)

Branch on `status`, not truthiness. `completed` means the operation finished, not a supported conclusion: `evaluate_graph` can contain blocked/incompatible/indeterminate outcomes; `replay_graph` may return `false`; proof verification can return `REFUSED`. A refused request carries `authority: NONE`, an operation ID or null and one of the complete stable Core response codes:

| Code | Meaning and caller response |
| --- | --- |
| REQUEST_LIMIT | Non-string/oversize request; construct bounded UTF-8 JSON, never silently truncate. |
| REQUEST_SCHEMA | Unknown operation/profile or invalid outer shape; read exact published contract, no fallback. |
| REQUEST_JSON | Invalid, duplicate-key or excessive JSON; repair wire input, do not normalize ambiguous JSON. |
| INPUT_SCHEMA | Operation input does not conform; validate exact fields/types. |
| KERNEL_REFUSED | Canonical engine rejected input/pin/limits; review exact inputs, do not treat as a result. |

The optional provider adapter rejects its promise on `CORE_PROVIDER_URL` (noncanonical or wrong destination), `CONSENT` (callback missing), `MANIFEST` (wrong version/authority/shape), `OBSERVATION` (invalid descriptor), `DUPLICATE` (observation IDs), `CONTRACT` (capability contract mismatch), `STATE` (revoked, concurrent or aborted), `SCOPE` (unknown ID or mismatched expected scope), `CAPSULE` (not verified input-only root capsule), or `INPUT_ONLY` (derived/non-input nodes). These suffixes have the `CORE_PROVIDER_` prefix. Shared consent and pinned-resource transport can also reject due to denial, timeout, cancellation, HTTP/CORS, invalid JSON, response limits or digest mismatch. Treat all such failures as no admitted observation; do not retry, widen scope or contact another origin automatically. Revocation prevents further use/admission; it does not assert a remote request was never received. Capsule helpers can reject malformed/oversized data or failed replay; verifier `REFUSED` is a non-result. Revision host `COMPUTATIONAL_CAPSULE_STALE_PARENT` requires explicit new preview at the current pin; `COMPUTATIONAL_CAPSULE_APPROVAL` requires a fresh host-held approval; denied approval returns null. No imported token or serialized authority. Diagnostic errors from underlying kernels are not an additional stable Core operation error contract.

### Detached reusable Core distribution (candidate)
The Vite build records its exact SDK dependency closure in test-output, outside the deployed distribution. `node tools/sutra-open-kit/core-kit.mjs NEW_DIRECTORY` copies and verifies those generated assets against the existing release inventory, including public contract, declarations, notices and standalone quickstart. It introduces no solver, package registry publication, runtime dependency or application server. The clean-room harness executes the example, rejects a tampered SDK byte, then uses that verified kit for both Node and Chromium consumers. Only actual successful exact CI can qualify the kit.
