# Phase 2 engineering sprint II — independent witness, transport and durable recovery

Baseline `b2c62f2de7f7b4a38741b21df1b186607fda775a`; final implementation revision `19056f83bd3d7625b0cd24471ac77e6dc76e1884`. PR #66 only. These are 20 bounded implementation/regression targets, not 20 independently closed major roadmap requirements. No release authorization or production readiness assertion.

| ID | Tranche | Mechanism | Regression |
|---|---|---|---|
| E21 | A | Challenge replay fence | Repeated nonce refuses before network; bounded identity retention. |
| E22 | A | Signed-view admission | Reject getters, coercion, noncanonical/oversize encoding. |
| E23 | A | Bounded witness transport | Exact URL and byte size; bounded stream and cancellation; omit credentials. |
| E24 | A | Genesis continuity | Reject divergent genesis on ambiguous advance recovery. |
| E25 | B | Principal generation identity | Domain-separated generation digest; cross-principal witness refused. |
| E26 | B | Cold-start witnessed validation | Require retained signed view to agree with live independent witness. |
| E27 | B | Cross-host revocation and publication fence | Another host advances generation; late result blocked. |
| E28 | B | Ambiguous generation transition | Block grants, accept only observed next transition; no automatic retry. |
| E29 | B/E | Exact witnessed consent | Check generation after approval; pin normalized destination and disclosed values. |
| E30 | C/E | External MCP sticky unknown | Lost RPC response blocks subsequent approval/contact. |
| E31 | C/E | Source MCP sticky unknown | Lost tool result blocks subsequent RPCs and disclosure. |
| E32 | C | Observed capacity refusal | Explicit observed capacity refusal does not become unknown. |
| E33 | C | Response byte integrity | Reject malformed/mismatched identity Content-Length; bounded decoded body. |
| E34 | C | Closed JSON-RPC result envelope | Reject unexpected top-level fields. |
| E35 | D | Principal-owned recovery storage | Reject cross-owner and cross-tenant save/read/claim/discard. |
| E36 | D | Authenticated encryption at rest | AES-256-GCM and identity-bound AAD; no plaintext storage. |
| E37 | D | Tamper and wrong-key refusal | Corruption fails before consumption; restore valid ciphertext for test. |
| E38 | D | Atomic single-use recovery | Two competing store instances yield one claim and deterministic resume. |
| E39 | D | Expiration and discard | Remove ciphertext and keep durable terminal identity. |
| E40 | D | Tenant retained-identity ceiling | Serialize admission on tenant row and count tombstones. |

## Exact source CI snapshot

| Tranche | Revision | Passed | Pending | Failed | Knowledge | Research |
|---|---|---:|---:|---:|---|---|
| A | `e78240041f258ae2d7e07a60d59251e2d9c09b8b` | 16/16 | 0 | 0 | [run](https://github.com/aprashnasuraj2-dev/videoj/actions/runs/46237426092) | [run](https://github.com/aprashnasuraj2-dev/videoj/actions/runs/46237425986) |
| B | `17662c324ae8ac0d6a3559ccd6139d0738037ae6` | 16/16 | 0 | 0 | [run](https://github.com/aprashnasuraj2-dev/videoj/actions/runs/46237525540) | [run](https://github.com/aprashnasuraj2-dev/videoj/actions/runs/46237525487) |
| C | `1f2f47f1530e2205e6bc4096a6702d68d8a667e3` | 16/16 | 0 | 0 | [run](https://github.com/aprashnasuraj2-dev/videoj/actions/runs/46237708513) | [run](https://github.com/aprashnasuraj2-dev/videoj/actions/runs/46237708450) |
| D | `229c609aa37d7220bb567b1839d33b4eab42890c` | 16/16 | 0 | 0 | [run](https://github.com/aprashnasuraj2-dev/videoj/actions/runs/46237875657) | [run](https://github.com/aprashnasuraj2-dev/videoj/actions/runs/46237875785) |
| E | `19056f83bd3d7625b0cd24471ac77e6dc76e1884` | 14/16 | 2 | 0 | [run](https://github.com/aprashnasuraj2-dev/videoj/actions/runs/46238083095) | [run](https://github.com/aprashnasuraj2-dev/videoj/actions/runs/46238083052) |

The new PostgreSQL migration and cross-principal recovery integration ran in the disposable CI database; [job](https://github.com/aprashnasuraj2-dev/videoj/actions/runs/46237875785/job/141267821493). The final code revision explicitly invokes the bounded-response, external-MCP and source-response-integrity native regression suites in the threat-register step. [Knowledge job](https://github.com/aprashnasuraj2-dev/videoj/actions/runs/46238083095/job/141268477848). Later runs must be verified at their exact SHA.

## Implementation files

- `.github/workflows/sutra-v2-knowledge.yml`
- `packages/sutra-knowledge/history-witness-client.js`
- `packages/sutra-knowledge/test/history-witness-client.test.mjs`
- `packages/sutra-knowledge/witnessed-authority.js`
- `packages/sutra-research/storage/postgres-recovery-schema.sql`
- `packages/sutra-research/storage/postgres-recovery-store.mjs`
- `packages/sutra-research/test/cross-principal.integration.mjs`
- `packages/sutra-runtime/bounded-response.js`
- `packages/sutra-runtime/external-mcp.js`
- `packages/sutra-runtime/remote-outcome-fence.js`
- `packages/sutra-runtime/source-mcp.js`
- `packages/sutra-runtime/test/bounded-response.test.mjs`

## Remaining limitations and operational requirements

- Witness authority is opt-in Node host integration, not universal across all host flows. A fresh witness check cannot atomically prevent a remote effect starting concurrently with revocation. A separately trusted witness deployment, externally retained signed anchor and authenticated principal assignment are prerequisites.
- Recovery encryption requires a trusted 32-byte key, restricted database role, explicit migration and key management. One-use claims are transactional, not proof against rollback of the database; a lost commit acknowledgement can consume an artifact without granting a usable capability. Tombstones consume capacity and require a separately designed retention/epoch migration policy.
- MCP/source outcome tracking is per client and RPC-level, not a distributed exactly-once effect ledger or an application truth/verification result. Restart/creation of a new client must be governed by a host policy; existing UI is not universally wired to this ledger.
- No live provider calls, deployment, merge, production database migration or new canonical acceptance. Source inspection and JS syntax checks via connector; native execution relies on GitHub Actions.
