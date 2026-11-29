# Security, privacy and recovery

Draft development only. Parent: `092c7971602ee9e294e467efbb0d72c44121e480`.

Existing open gates: V2-LK19, V2-P01, V2-P04, V2-P05, V2-F11b, V2-P06.

Initial slice: Scan admitted route metadata for enrolled credentials before network dispatch; add zero-contact adversary.

State: implementation candidate; exact CI pending.

Acceptance: Preserve rollback counterexamples, expand trust boundary and consent enforcement; no general DLP claim.

No merge, release, live inference or external contact authorized. Child JS CI is scoped; full integration gates remain mandatory. Record exact source and CI evidence here.


## Parallel session candidate
Scan raw and strictly decoded adapter JSON before reserving or contacting transport. Regression: Unicode-escaped credential introduced by a custom encoder, zero contact and zero reservation. JSON adapters remain trusted code, but accidental exact credential echo is blocked. Arbitrary encodings, split secrets and general DLP remain outside this guarantee. Exact CI pending.


## Credential-set publication fence
Refuse in-flight provider completion if any enrolled credential is added or removed after dispatch. This closes the case where an unrelated removed credential would no longer be scanned on late output without retaining its raw bytes. Keep original removed-handle behavior, unknown budget charges, and no retry. Tests remove another profile during a malicious late result and enroll during benign output. Scope: workspace publication boundary only, not remote cancellation, secure deletion, downstream concurrent decoded review or general DLP. Exact CI pending.


## CI adversary correction
Run 45751715482, job 139680814020 failed on the new test's incorrect immediate-retry expectation. An unknown reservation correctly keeps its per-profile active slot. Correct the test to assert BUDGET on same-profile retry and settlement on a distinct eligible profile under remaining global capacity. No weakening to ledger or credential-set fence. Prior failure retained; new exact CI pending.


## V2-182 candidate — downstream publication fence
Capture an opaque credential-set generation across council setup, dispatch, decoded output, asynchronous verification, peer rounds and final triage publication; source suggestion plan and final preview use the same guard. No credential retained in fence. Actual scheduler test changes enrollment while verification awaits; all publication refused, no subsequent round. Entire affected council refused rather than leaking prior artifacts. Not remote cancellation or protection after completed publication; exact child CI pending.

## Phase 2 — durable invocation fence

Parent `60239e527b4897d9d49121f6dd9ccc81108c22f6` passed 16/16 workflows. Exclusive local host claim before credential release; actual process contention, killed host, malformed markers and stale authority tests. In-memory budgets remain separate. Exact-head CI pending.

## Phase 2 — research checkpoint recovery hardening

Replace ambiguous JSON resume parsing with a 32 MiB / bounded-depth / bounded-node closed envelope decoder, refuse aliases and dangerous keys, validate exact source bytes before consuming a resume pin, and use same-directory pin-scoped marker independent of filename (including legacy markers). Writer snapshots are data-only and prevalidated; failed serialization does not wedge the writer. Ambiguous publication poisons the writer. Private trusted directory scope; no external rollback, cross-directory or physical power-loss claim. Exact-head CI pending.

## Phase 2 — Workerd receipt invariant correction

Exact runs 46189326065 (job 141116292652) and 46189435841 (job 141116625231) failed the workflow's incorrect `freshStopProbeContacts===0` assertion. Both real Workerd batches admitted 2/20 under the single concurrent-slot cap and the test intentionally used one distinct fresh client to fill the 3/day ceiling; final probe was 429 with zero contacts. Replace the inline assertion with a tested exact-revision validator requiring initial contacts plus distinct capacity-filling contacts equal the declared cap, all other statuses consistent, and zero post-exhaustion contacts. No production quota, transport, or policy changed; retain both failures. Exact CI pending.

### Bounded credential canary representations (Phase 2)
The ephemeral model credential vault checks exact text, UTF-8 hex (uniform
lower/upper case), standard Base64 (padded/unpadded), unpadded Base64url and
one-pass contiguous valid percent escapes. The provider admission boundary also
scans the concatenation of bounded string values in traversal order, before
dispatch and before publishing decoded provider results. It may conservatively
refuse unrelated adjacent values that happen to form an enrolled credential.
The existing generation fence rejects publication after credential-set changes.
Derived forms are held only with the live ephemeral profile and cleared on
removal; JavaScript cannot guarantee memory erasure. This is not DLP: arbitrary
encodings, mixed-case hex, reordered fragments, cross-request fragments, hidden
channels, transformed/encrypted content, and data outside these checked model
boundaries are not certified. No claim about provider-side retention or deletion.

### Phase 2 integrated browser adversaries — 2026-11-29

Candidate acceptance tests use the actual built workspace, not DOM-only string assertions. `poisoned-document.cjs` uploads real UTF-8 file bytes containing prompt overrides, forged authority/router/tool references, script/image/Markdown payloads, confusable identifiers and bidi/invisible text. No quantity is admitted automatically. Explicit selections are sealed and evaluated; five hostile proposal/reference mutations refuse while the exact contract is preserved. Optional operator disclosure contains only approved question/binding scope, no poison instructions or credential. Independent offline Python accepts the exported conditional calculation; the browser makes zero external requests or POSTs. Source truth and live-model resistance are not claimed.

`cross-peer-isolation.cjs` loads the exact runtime source through a test-only source route on the actual workspace origin, and serves two actual CORS peer origins. One approved private field reaches only its exact enrolled peer; a peer with the same network name on another origin needs separate consent and receives no private grant. Discovery is credentialless, including with a same-host cookie deliberately installed. Ordinary private-value echoes, unregistered writes and nested peer activation refuse without forwarding private context or contacting the nested origin. Six scripted scenarios pass locally in Chromium 158; these are not independently operated/deployed HTTPS hosts, a hosted identity system or a live-model injection benchmark. SEC-004 / SEC-007 require fresh exact-head CI before promotion.


### Cross-role, disclosure and recovery checkpoint — 2026-11-29

Exact source `90081a07c311950f5bbc0432b692db777119f55e` passed all 16 PR workflows. SEC-003 candidate acceptance is now supported by an integrated hostile trace plus reverse-direction adversaries: provider credentials cannot become peer/tool authority; peer grants, evidence-shaped objects and witness material cannot become provider handles or dispatch capabilities; and caller route mutation after plan sealing cannot replace the captured provider capability. These are local/injected transport boundaries, not deployed identity or a general DLP claim.

SEC-008 candidate acceptance is supported across provider/model, peer and authenticated acquisition/observation pathways. Value-bearing disclosures reserve cumulative budget before effect, exact one-use consent remains mandatory where required, uncertain provider outcomes are conservatively retained, and exported ledger data contains metadata rather than disclosed values/secrets. Resource/billing budgets remain separate from disclosure/exposure units.

SEC-005 and SEC-009 remain open. Cross-principal database/session consent/cache/capability attacks are covered, but portable task-recovery artifacts are integrity-bound rather than authenticated-principal-bound. Restored knowledge cannot itself execute and restore requires fresh consent, yet the complete independently-witnessed authorize→revoke→advance→old-checkpoint restore→historical-approval attack is not one integrated proof. A plain principal identifier is not considered sufficient ownership authority.


## Credential retirement and publication lifecycle — 2026-11-29

A live ephemeral profile is an opaque, vault-local object identity, not an exported profile ID or a reusable credential grant. Remove/clear invalidates its handle, drops retained secret references and derived canary forms, and retires its identifier for the lifetime of that bounded vault. The allocation history is limited to 4,096 identifiers; exhaustion fails closed. Pending provider output is rejected if the profile set or dispatch authority changes before publication. Prior budget reservations and the immutable already-published observation remain historical data; removal cannot retrospectively invalidate a downloaded/exported result or recall a disclosure. New inference requires a current profile and current admission. A host may reconcile an observed invoice without reissuing the operation. Local reference removal is not guaranteed JavaScript heap zeroization, browser/OS swap erasure, provider key revocation, provider log deletion or deletion of user-made copies. A provider key suspected exposed must be revoked at the provider, not merely removed from this UI. No provider contact or deletion is inferred from the local action. Test: already published results remain historical data after local credential removal; no new dispatch is authorized.
