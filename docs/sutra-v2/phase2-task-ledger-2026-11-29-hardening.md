# Phase 2 adversarial hardening ledger — 2026-11-29

PR #66; baseline `d62f46b30b4eae9515be694801ac735209147cfd`; final code head `a30e37e81a7bc2eb6b8cdf487c4ba327b9674961`. No merge, deployment, main change, or live provider invocation. The 20 items below count targeted implementation/regression mechanisms, not 20 independently closed roadmap criteria. Related items share commits; no new candidate or canonical acceptance is claimed.

| ID | Tranche | Mechanism | Regression evidence |
|---|---|---|---|
| E01 | A | Reentrant shared-resource mutation | Reentrant entropy callback refuses nested mutation; no double reservation |
| E02 | A | Rejected reservations do not exhaust identity registries | Repeated quota-denied attempts preserve scope capacity |
| E03 | A | Contradictory late contact is unknown | Refused-before-effect subsequently marked unknown; fallback remains blocked |
| E04 | A | Descriptor-safe settlement admission | Accessor usage refused without invoking getter |
| E05 | A | Exact large monetary totals | 9,010 late invoices retain exact totals above MAX_SAFE_INTEGER; public compatibility fields saturate |
| E06 | B | Bound live capability retention | Expiry cleanup releases registry entries; revoked/expired handles fail |
| E07 | B | Monotonic authority time | Backward clock cannot resurrect expired capability |
| E08 | B | Reentrancy-safe generation fence | Rotation during issuance cannot create stale authority |
| E09 | B | Bound disclosure recipient cardinality | New recipients refused beyond cap without relaxing cumulative accounting |
| E10 | B | Hostile disclosure packet admission | Accessor/extra/malformed Unicode input refused |
| E11 | C | Closed graph object admission | Hostile descriptors, sparse arrays and digest coercion refuse |
| E12 | C | Independent immutable provenance copies | Caller mutation cannot change admitted provenance |
| E13 | C | Portable graph structural admission | Forged graphs and invalidation roots refuse; version equality required |
| E14 | C | Outcome taxonomy conservative precedence | Local completed status does not erase unresolved external dispatch |
| E15 | C | Slot/round-specific response correlation | Actual journal-to-Event-Horizon regression isolates multiple consultation slots |
| E16 | D | Principal-bound deterministic recovery | V2 scope pin matches at prepare and consume; v1 downgrade/cross-principal use refuse; rightful owner resumes |
| E17 | D | Delayed provider publication fence | Host revocation without abort prevents late result publication; unknown budget retained |
| E18 | D | Credential-vault mutation atomicity | Reentrant entropy callback cannot bypass eight-profile cap or clear profiles |
| E19 | D | Independent Python graph verifier admission | Duplicate JSON keys, 64 MiB input bound, UTF-16 limits and bounded roots |
| E20 | E | Shared lease freshness at transport boundary | Provider and research broker reject expired leases after async admission; zero recipient contact |

## Exact code revisions and workflow snapshot

| Tranche | Revision | Success | Pending | Failed | Knowledge run |
|---|---|---:|---:|---:|---|
| A | `eab73d39fe6f7009da3d6407ad07c1f13604351c` | 16/16 | 0 | 0 | [run](https://github.com/aprashnasuraj2-dev/videoj/actions/runs/46235420873) |
| B | `1157ed9b1fabec1ad2ccf7f00e25ebb200781849` | 16/16 | 0 | 0 | [run](https://github.com/aprashnasuraj2-dev/videoj/actions/runs/46235556520) |
| C | `bb65973d538b895d9ef8fb80d16575610193edde` | 16/16 | 0 | 0 | [run](https://github.com/aprashnasuraj2-dev/videoj/actions/runs/46235876964) |
| D | `9d0f3219cb80252a037943981a2954e68b605cb4` | 15/16 | 1 | 0 | [run](https://github.com/aprashnasuraj2-dev/videoj/actions/runs/46236376853) |
| E | `a30e37e81a7bc2eb6b8cdf487c4ba327b9674961` | 15/16 | 1 | 0 | [run](https://github.com/aprashnasuraj2-dev/videoj/actions/runs/46236452005) |

At the final code head, the native runtime, bounded inference and full knowledge regression steps in [knowledge job 141263439415](https://github.com/aprashnasuraj2-dev/videoj/actions/runs/46236452005/job/141263439415) completed successfully. This is step-level evidence, not full-workflow completion while later steps run. Local Git clone failed DNS; focused source execution used V8 with a minimal assertion harness and fixture shims, not native Node or full local CI. A: 14/14 focused bodies; B: 10/10 focused bodies, one integration test excluded; C: 12/12 focused bodies; D: provider revocation and vault reentrancy passed; E: provider lease-expiry path passed. Actual integrated recovery, Python verifier and both transport paths are covered by native workflow tests. The 55 intervening commits were reviewed by commit metadata and aggregate file comparison, with targeted source inspection, not exhaustive line-by-line review.

## Changed implementation and regression files

- `packages/sutra-inference/shared-resource-authority.js`
- `packages/sutra-inference/test/shared-resource-authority.test.mjs`
- `packages/sutra-consent/authority-lifecycle.js`
- `packages/sutra-consent/disclosure-budget.js`
- `packages/sutra-consent/test/authority-lifecycle.test.mjs`
- `packages/sutra-consent/test/disclosure-budget.test.mjs`
- `apps/sutra-v2/src/event-horizon/projection.js`
- `apps/sutra-v2/test/event-horizon.test.mjs`
- `packages/sutra-knowledge/knowledge-object-graph.js`
- `packages/sutra-knowledge/test/knowledge-object-graph.test.mjs`
- `packages/sutra-runtime/outcome-state.js`
- `packages/sutra-runtime/test/outcome-state.test.mjs`
- `packages/sutra-inference/credential-vault.js`
- `packages/sutra-inference/provider-workspace.js`
- `packages/sutra-inference/test/credential-vault.test.mjs`
- `packages/sutra-inference/test/provider-workspace.test.mjs`
- `packages/sutra-knowledge/investigation-role-review.js`
- `packages/sutra-knowledge/reference/verify_knowledge_object_graph.py`
- `packages/sutra-knowledge/test/knowledge-object-graph-verifier.test.mjs`
- `packages/sutra-knowledge/test/role-recovery.test.mjs`
- `packages/sutra-runtime/execution-recovery.js`
- `packages/sutra-runtime/investigation-tasks.js`
- `packages/sutra-inference/test/shared-resource-integration.test.mjs`
- `packages/sutra-research/model-broker.js`

## Residual engineering boundaries

- Shared resource authority is in-process, not yet one durable cross-host authority for every operation. Disclosure remains independent of monetary resource units.
- Scoped recovery assumes the trusted host assigns the authenticated principal pin; legacy v1 recovery remains local/unscoped. It does not establish complete tenant authentication or ownership of all artifacts.
- A local generation fence cannot prove remote cancellation, actual billing, or independent freshness across cold restart. A coordinated witnessed rollback scenario is still open.
- Graph verification is structural; no factual truth, source authority or authenticated provenance is inferred.
- Human acceptance, live provider interoperability and production/release gates remain unchanged.
