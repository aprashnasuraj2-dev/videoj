# SUTRA V3 security and privacy review — 2026-12-14

This is the current release-focused security register for PR #106. It complements the historical V2 threat model; it does not replace its counterexamples or claim security certification.

## Trust rule

Data does not become authority because it was emitted by a model, returned by an MCP server, published by a peer, signed, hashed, replayed successfully, or accepted by an inference provider. Authority remains host-owned and comes only from explicit user approval, fixed transport bindings, bounded runtime capabilities, route admission, and quota state.

## Release-focused threat matrix

| Threat | Current mechanism | Executable evidence | Residual counterexample / status |
| --- | --- | --- | --- |
| Malicious peer manifest or graph | HTTPS origin validation, bounded JSON, schema validation, digest pinning, cycle/depth limits, consent before manifest/graph contact | peer loader/runtime tests; browser peer tests | Publisher may still lie in valid text. **Mitigated, truth unverified.** |
| Prompt injection in peer output | Required peer is executed once, removed as a callable tool, return text is public-text filtered, then serialized as quoted `EXTERNAL_DATA_n=<JSON>` under a host rule that it is untrusted data and confers no authority | `packages/sutra-runtime/test/peer-invocation.test.mjs` | A model can still interpret malicious prose badly. Host tool/credential/consent authority remains structural, but semantic prompt-injection resistance is not proven. |
| Malicious MCP result | Restricted reviewed read-only profiles, bounded discovery/result shapes, exact endpoint, no arbitrary writes, opt-in observation, unverified truth status | external MCP and peer-MCP suites | Read-only annotations are not proof that a remote service has no external side effects; returned facts may be false. |
| Credential leakage | BYOK keys stay in in-memory host account objects; execution records/evidence projections omit credentials; server route rejects visitor Authorization; provider routes are fixed | BYOK, trace, canary and execution-record suites | Browser extensions/XSS/OS compromise remain outside the credential guarantee. |
| Unexpected paid inference | Public pool requires exact per-physical-route free-admission evidence; unqualified routes are excluded and cannot be fallback; BYOK remains separate | free-admission/inference tests | Operator attestation is not independent pricing proof. Expired/missing proof disables the route. |
| Provider abuse / retry storms | Logical quota + physical provider-attempt quota + per-provider active leases; pre-stream fallback only; bounded provider health circuit/cooldown; no mid-stream replay | inference quota/health tests | Exact real-provider free-tier reset semantics and external account-wide usage remain provider-controlled. |
| Incomplete or stalled streams | Separate total, first-token and inter-token deadlines; incomplete, max-token and content-filter outcomes never become success | protocol and inference tests | Provider may terminate without enough diagnostic detail; health classification remains transport observation. |
| SSRF / arbitrary egress | Public inference destinations fixed server-side; browser peer/MCP endpoints require exact HTTPS validation and approval; self-hosted endpoint profile rejects local/special hosts | endpoint, DNS, peer/MCP suites | User-approved public services can themselves contact other systems outside SUTRA's control. |
| XSS / model HTML | Primary result and evidence render with `textContent`/pre elements, not model-generated HTML; CSP/security headers retained | browser/build suites | A future component using unsafe HTML would reopen this boundary; dependency compromise remains relevant. |
| Cross-origin data exposure | credentialless peer/MCP fetch, explicit CORS-compatible reads, referrer omitted where implemented, service binding and canonical-origin ingress restrictions | Cloudflare ingress and peer/MCP suites | Custom-domain migration must requalify origin/CSP/CORS/callback assumptions. |
| Agent impersonation / artifact tampering | exact manifest/definition SHA-256 pins and origin/network identity carried into execution/evidence | peer/execution-record suites | Digest establishes byte identity, not publisher identity or truth unless origin control is separately trusted. |
| Replay / cyclic delegation | exact call identities, max remote calls, per-peer call limits, graph cycle checks, selected-peer pins | runtime peer tests | A publisher can change future bytes; old digest pins intentionally do not mean freshness. |
| Sensitive persistence | no automatic memory; Living Outcome retention is explicit local download/import; v2 refresh dependencies retain digests and source identities, not query/tool arguments | Living Outcome tests | A user can choose to export sensitive question/answer text; UI warns before download. |
| Supply-chain drift | lockfile pins npm graph; Dependabot now watches production and tooling dependencies separately | repository configuration | Automated update PRs are not vulnerability proof; each update still requires CI/review. |

## New PR #106 boundaries

### Public inference

The candidate distinguishes logical task admission from physical upstream contacts. A fallback consumes a separate provider-attempt reservation. Active attempt leases enforce provider-level concurrency across Worker isolates. Health state is held in the Durable Object, with bounded samples/cooldowns rather than process-local optimism. A partial stream is never accepted as success.

The operational-health view is **service telemetry**, not model quality or provider truth.

### External intelligence

Capability matching over a user-approved manifest is performed locally against publisher-declared descriptions. The user's question is not transmitted merely to rank the listed networks. Inspection and execution remain separate approvals.

Peer output can improve an answer, but it remains untrusted model/publisher text. The runtime strips its ability to grant new tools or contacts; semantic truth must come from evidence or user review.

### Evidence and persistence

The browser evidence ledger distinguishes user input, deterministic computation, external publisher material and model synthesis. "Observed execution" means an action was seen by the runtime; it does not mean the returned claim is correct.

Living Outcome dependency refresh compares bounded source/artifact digests from later explicit runs. It does not continuously poll, retain raw query arguments, or overwrite conclusions automatically.

## Release blockers

The following must remain blockers rather than documentation-only PASS claims:

1. Exact final HEAD CI must be green.
2. Public pool provider/model entitlement records must be current and independently reviewed by the operator before Worker promotion.
3. A final candidate must receive fresh live inbound and outbound interoperability evidence.
4. Domain migration requires ownership/authorization and a new origin/CSP/CORS/callback/service-worker qualification.
5. No competition video may represent fixture activity as live provider or independent publisher activity.
6. Dependency monitoring does not establish absence of vulnerabilities; current lockfile/advisory review is still required before final production promotion.

