# Phase 2 artifact isolation matrix — 2026-11-29

This matrix classifies artifact custody before accepting `V2-SEC-005`. It does
not claim that every artifact is durable or that tenant isolation implies
rollback resistance.

| Artifact class | Custody / shared boundary | Isolation mechanism on PR #74 | Cross-principal adversary |
| --- | --- | --- | --- |
| Research sessions/events | Shared PostgreSQL | `tenant_id + owner_id` on session rows; reads/writes and worker lease fences preserve owner identity | Existing PostgreSQL integration/cross-principal suites |
| Encrypted recovery | Shared PostgreSQL | `tenant_id + owner_id + principalPin + authorityGeneration`; AAD binds owner and generation | Cross-owner claim, wrong generation, metadata transplant/tamper refuse |
| Provider operation authority | Shared PostgreSQL | principal SHA scope in the five-scope ledger; operation lookup/reap filtered by principal | Same logical operation cannot grant the other principal a capability |
| Legacy dispatch authority | Shared PostgreSQL | PR #74 makes `principalPin` mandatory, adds atomic principal quota scope and principal in claim identity | Two principals may use the same version/invocation without collision; neither can settle/release the other's capability |
| Durable investigation/review cache | Private Linux directory | optional `OWNER.pin` principal marker on fresh flocked stores; a principal-owned store refuses wrong **or omitted** principal before loading history bytes | Wrong principal / principal omission refuse before read |
| BYOK credential secret | Process-local ephemeral vault | secret held only in vault closure; opaque handle identity is a WeakMap capability, not public profile ID | Identical public profile IDs across isolated vaults cannot cross-resolve handles |
| Approval / witnessed consent | Process-local capability + external witness | capability bound to principal-domain witnessed generation and exact intent | Wrong principal/witness domain and stale generation refuse |
| Browser run receipt | Initiating browser run only | metadata-only value; V2 has no shared server receipt database; secret/private fields are omitted | No cross-tenant shared storage surface exists to query |
| Private result history | Provider-workspace object capability | private in-memory chain, no filesystem/network/localStorage primitive | Not a shared multi-tenant store; possession of a different workspace object grants no reference to this chain |
| Private peer context | Run-local host policy object | exact peer URL/network grants, bounded scalar fields, secret-shaped fields forbidden | Peer destination mismatch returns no grant |

## Non-equivalences

- Tenant ownership does **not** prove freshness. Database/history rollback resistance
  remains a separate SEC-009/recovery property.
- A principal hash is not an encryption key. Confidentiality still depends on the
  encrypted recovery store, private directory permissions, or process capability
  boundary appropriate to each artifact class.
- Browser/process-local objects are not promoted to durable multi-tenant stores by
  this matrix. If a future server persists receipts, provider history or private
  context, that new store must add principal ownership before release.

## Exact-head acceptance needed

The candidate must execute the PostgreSQL cross-principal suite, legacy dispatch
principal tests, local-history principal-owner test, credential-vault cross-session
test, principal/witness tests and the combined Phase-2 boundary regression on the
same revision before `V2-SEC-005` can move from evidence-pending to accepted.
