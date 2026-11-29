# SUTRA bounded inference adapter

`createProviderAdapter({origin, model})` implements the existing runtime model
contract. It posts only to `/api/infer` on the caller's exact origin. There is no
key or arbitrary upstream URL parameter. The model must also be allowed by the
server. A completed result requires a supported terminal finish reason **and**
`[DONE]`. Truncated, filtered, cancelled, oversized or malformed responses fail.

The parser supports the fixed provider's single-choice JSON data-line stream,
including fragmented UTF-8 and function arguments. It is not a general SSE client.
A total 256 KiB stream, 16,000 content characters, two tool calls and 8,000 argument
characters per call bound memory. Unknown provider fields are discarded.

Run `npm test` here. Tests inject a transport and perform no paid provider calls.
See `services/sutra-api/README.md` for the disabled server/operator boundary.

The default-inference browser SSE boundary accepts only a complete HTTP 200 text/event-stream from the fixed exact same-origin chat endpoint, with no cookies, redirects or cache. Incomplete/partial response status and content-range refuse completion; late noncooperative responses and rejected error streams are disposed. The protocol remains bounded in decoded bytes and model calls, but none of these controls proves upstream model truth or privacy practices.

The SSE boundary uses the dependency-free duplicate-member scanner shipped in the sibling `sutra-consent/strict-json.js` module. A chunk containing duplicate decoded JSON field names, or ambiguous fully assembled tool arguments, cannot certify completion. This source package is tested in the monorepo; no new standalone inference distribution is claimed.

## Extensible protocol workspace candidate
`createProtocolWorkspace` layers a user-configurable connection catalog and trusted protocol adapters over the existing vault and resource ledger. Built-in bounded non-streaming OpenAI-compatible and Anthropic Messages JSON profiles coexist with arbitrary trusted adapter IDs. An injected exchange is mandatory; no HTTP client, default network route, real key UI or hosted relay is provided. The exchange owns destination/authentication/consent/egress enforcement. Custom adapters are trusted host code, not user/model-supplied executable data. Request body bytes are calculated before reservation; response completion/usage must be admitted. Local loopback descriptors require a separate local transport. No claim of live provider interoperability or currency billing.

## Explicit Node-only loopback model connector (candidate)
`createLoopbackModelExchange({routes,deadlineMs})` is a separately invoked trusted-host transport for exact literal `127.0.0.1` or `[::1]` HTTP endpoints on explicitly approved ports 1024–65535, paths, protocols and model IDs. It supports no-key, approved bearer or Anthropic-key authentication, finite non-streaming JSON, bounded deadlines and bytes, no DNS/proxy/redirect/fallback, and explicit shutdown. Integrate only as the injected exchange of `createProtocolWorkspace` after operator approval. Never expose this local transport through a hosted relay or browser. Tests use local synthetic HTTP servers, not actual model inference or external providers. Local process identity, model ownership, OS compromise, upstream computation and paid billing are not authenticated by this transport.

### V2-159 — Native Ollama bounded wire

Native `/api/chat` adapter is selectable in the scripted Studio and admitted by the explicit Node loopback runner. The finite `options.num_predict` cap is enforced again at the socket boundary; only terminal `done: true`, `done_reason: stop`, text-only responses and bounded `eval_count` are admitted. Native route tests use a real literal-loopback fixture server, not a genuine model. No external hosted transport, real key, or offline-model guarantee is added. API reference: https://docs.ollama.com/api/chat and https://docs.ollama.com/modelfile. Exact revision CI pending.

## Hosted destination admission candidate
The Node-only `public-route-policy.js` requires host-approved HTTPS route/model descriptors and a trusted injected all-address resolver; it rejects mixed public/private DNS results, conservatively excludes special IPv4/IPv6 ranges, issues one-use in-memory leases and returns an IP-pinned, original TLS hostname transport descriptor. No network client, credential or public relay is enabled. The future trusted transport must use this address directly, verify TLS/peer identity, reject redirects, enforce deadline/byte limits and prevent reuse. DNS resolution cannot prove endpoint ownership, privacy or routability. Fixture tests do not contact external services.

### Mixed operator council candidate
The Node-only mixed config and runner can combine literal-loopback and explicitly injected hosted HTTPS transports in one reviewed-expression council, with exact plan approval, separate hosted approval, bounded credentials enrollment and shared accounting. The test harness uses a real loopback fixture and injected hosted I/O. No default public resolver or production hosted activation is provided. Local-only config compatibility is retained.

### Logical lease expiry and uncertain outcomes

A logical lease expiry releases only local admission capacity; it does not
prove remote completion, cancellation, or billing. `budgetSnapshot().outcomes`
retains counts for active, unknown, lease-expired, unknown-expired,
closed-unreconciled and settled leases. The legacy `global.used.unknown`
counts only active unknown leases. Delayed failure after pruning upgrades an
expired lease to unknown-expired without reacquiring capacity or refunding any
reservation. Abandoning an already uncertain lease cannot erase the uncertainty
or release its still-active slot. A later valid usage settlement reconciles
only the original lease. These are local in-memory counters, not a durable
billing ledger, provider-side concurrency guarantee or actual monetary charge.

### Shared provider and investigation resource accounting

The existing in-memory ledger now atomically reserves global, credential-profile,
provider-group and exact investigation-version ceilings. A trusted workspace
may configure providerLimits as an array of providerId/limits records; absent
entries use the global ceiling. Multiple credentials for one provider share its
group cap. ensureInvestigation(version, limits) creates a bounded immutable
policy, repeated identical registration is harmless and changed limits refuse.
The default is the global ceiling. Explicit authorized-route previews bind the
investigation budget and all selected prepared wire requests to that version;
reviewed-expression councils also share the reviewed contract/version cap.
Unscoped legacy operations still count globally, per profile and per provider.
The version pin is host metadata, never model payload. A failed or expired
request cannot restore resources. There is no distributed, durable, currency,
or provider-side concurrency guarantee. The trusted host must share the same
workspace across requests for these guarantees to apply.

### Exact dispatch identity and wire provenance

Authorized provider tasks now use an opaque invocation ID (call_ followed by
32 hex digits), generated by the host or supplied by a trusted caller as a
stable logical invocation identity. The existing shared ledger retains one
reservation per version/invocation across every route, profile, settlement,
cancellation and expiry; no automatic reissue after an uncertain outcome.
This is single-process idempotency, not a distributed or provider idempotency
guarantee. Separate user-authorized invocations may intentionally repeat an
operation. Every authorized DAG requires one shared workspace and distinct
invocation IDs. The plan pins the exact endpoint, encoded request digest and
byte size; consent displays the exact destination. Successful protocol
results include immutable request/response wire digests and reported usage.
No raw wire body or credential is exported; a digest alone does not prove
provider identity, empirical truth or billed cost. Legacy unscoped requests
remain supported; their receipts are diagnostic, not execution authorization.

### Optional durable local invocation fence
Configure a trusted protocol workspace with `dispatchGuard: fence.claim` from `local-invocation-fence.mjs`. Stable version/invocation keys are exclusive markers on a trusted private Linux EXT2/3/4 directory; inode and directory fsync precede contact. Partial markers consume keys. Unscoped guarded calls refuse. No retry after uncertainty; cancellation, staleness, rotation and lease expiry during the guard prevent contact. This is not shared persistent budgeting, provider idempotency, cross-host protection or hardware power-loss evidence. Retain the directory independently; external deletion/rollback or changing IDs defeats the scope. Host owns storage quotas and path trust.

### Explicit PostgreSQL dispatch authority
The opt-in server-side `storage/postgres-dispatch-authority.mjs` uses preprovisioned namespace/global, provider and exact-version policies. The same trusted database row lock serializes all reservations and settlements; transaction rollback prevents partial resource charges. Connect `dispatchGuard: authority.claim` and `dispatchReconcile: authority.reconcile` to a trusted protocol workspace. Durable claims count full input/output ceilings and active slots. A known validated response can close the active slot, never refund reserved resources. Unknown outcomes retain the slot indefinitely; no automatic reconciliation, distributed exactly-once, tenant identity authentication, durable per-credential profile cap, currency billing or hostile-database rollback guarantee. Profile limits still apply in-process. A trusted operator provisions immutable policy rows and namespace identity; no public deployment.

For a durable fourth scope, provision the global row with `require_profile_scope=true`, provision stable `profile` scope rows named `provider:alias`, and call `authority.bindProfile({profileId,providerId,alias})` from the trusted host when enrolling a profile. Missing/cross-provider binding and rebind refuse. Multiple ephemeral handles may share a stable alias. The required policy is read from the database, not caller flags. Alias assignment remains a trusted provisioning responsibility.

Optional `dispatchRelease: authority.releaseUncontacted` closes only a durably acknowledged claim whose local transport callback never began (e.g., stale approval after the guard). It never refunds call/input/output ceilings or reopens the invocation. A lost claim acknowledgement or an entered transport remains unknown/reserved. A failed cleanup is not retried automatically. Settlement and known-no-contact are mutually exclusive terminal states. This is trusted-host evidence, not provider billing evidence.

### Optional private protocol-result history

A trusted host can construct `createProtocolWorkspace({retainResultHistory:true, ...})` and explicitly call `exportResultHistory()`. Default construction retains no request/response archive. Retention captures successful admitted protocol request bytes, raw response bytes, decoded text, host-declared route/model/profile, investigation/invocation identity and the existing wire receipt in an immutable hash-linked history. It does not store credentials, restore a route, certify a provider identity or issue a request when replayed. Model replacement creates another entry; it never updates the retained prefix or the source contract. Keep an old snapshot and its digest separately to detect a fully rehashed replacement of history.

This deliberately bounded retention profile accepts at most 32 entries, 12,000 request bytes, 50,000 entry bytes, 65,536 encoded retained-entry bytes and a 262,144-byte export. Capacity for concurrent entries is reserved before transport, independently of the existing provider budget; an oversized response/archive entry is refused after contact and does not become admitted evidence. Such a refusal never authorizes retry or refunds the provider reservation. Source and response text remain sensitive private data: retention/export is explicit, not a public observatory feed or persistent secret vault.

`python3 packages/sutra-inference/verify-result-history.py` reads an envelope containing `historyText`, `historyPin` and optional `prior: {historyText, historyPin}` from stdin. It independently reconstructs exact request/response digests, supported protocol decoding and usage, and append-only extension relative to the retained prior pin. OpenAI-compatible JSON, Anthropic Messages JSON and Ollama Chat JSON are supported; custom adapters refuse independent verification. This is same-project independent implementation, not third-party operation, provider authentication, completeness, billing, semantics or empirical truth. Actual TCP replacement, opposite proposals over unchanged evidence, secret-metadata rejection, concurrent sealing, pre-contact history capacity and rehashed-prefix mutation are covered by `test/result-history.test.mjs`.
