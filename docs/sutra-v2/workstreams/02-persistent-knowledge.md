# Persistent knowledge and revision

**Candidate / draft / no merge or release.** Parent: `092c7971602ee9e294e467efbb0d72c44121e480`.

## Existing open gates
V2-K07, V2-LK08, V2-LK09, V2-LK10, V2-LK11

## Initial slice
Implement exact reverse-dependency revision closure over the same admitted kernel graph; compare predicted affected nodes with actual incremental execution.

State: Implementation candidate; exact child CI pending.

## Next dependency-ready work
Connect to typed evidence/version graph; crash-safe storage, stale CAS, simultaneous correction and withdrawal, independent scaling and replay.

## Acceptance and adversaries
Reordered graph does not invalidate; changed/removed nodes and descendants classified; full replay equals incremental, no storage or semantic authority.

## Verification boundary
Child JS regression is not full integration evidence. Maintain exact source revision, actual job and failure evidence in this file. No automatic authority, deployment, paid inference, or merge. Shared central registers are updated on integration; original open gates remain open.


## Parallel session — candidate
Implement verified append-only history extension: both separately pinned snapshots fully replayed; exact ordered version prefix and every previous branch head's descendant ancestry required. Tests cover valid append/fork and independently valid sibling/rollback refusal. No durable storage or global freshness. Next: transactional persistent store with external checkpoint and crash/restart tests.
Exact child CI pending.


## Durable local history candidate
Actual Linux private-directory store with immutable pinned snapshots, O_EXCL writer lock, separately retained expected HEAD, replay before commit, fsync barriers and atomic HEAD rename. Concurrent two-instance CAS, restart, orphan reuse, tamper, stale lock and coordinated rollback counterexample tests. A killed process can leave a lock requiring operator recovery; no automatic lock stealing, hostile same-user filesystem, NFS, Windows or external freshness claim. Publication can be ambiguous on I/O failure after rename; inspect using independently retained pins rather than blind retry. Exact child CI pending.


## Cross-process durability adversary
Run two separate Node OS processes against the same private filesystem history head, each proposing a different valid descendant. Exactly one may commit; the loser must refuse due to an existing lock or changed head, and an explicit stale retry must refuse. This tests local process isolation and CAS rather than shared in-memory serialization. Actual power loss and cross-host filesystem remain unverified. Exact CI pending.


## V2-182 candidate
Content-addressed snapshot publication now fsyncs a unique staging inode and links it exclusively into the immutable namespace before HEAD publication; partial writes cannot poison the final name. Reused exact orphan inode fsynced, byte-cap preflight, nonblocking reads refuse nonregular files. Regression covers corrupt final refusal without overwriting, retained partial stage and explicit offline correction. Simulated artifact state, not actual power-loss proof. Linux trusted private directory only; stale lock operator recovery and external freshness remain open.
Exact child CI pending.


## V2-182 real killed-writer challenge
Test-only subprocess instrumentation wraps actual Node filesystem link/rename calls and sends SIGKILL to the writer at before immutable publication, before HEAD rename, and after HEAD rename. Verify exact old or new state, stale lock refusal, and explicit offline lock removal after the process exits. No production injection hook; no power-loss/hardware flush proof, no automatic lock stealing, no external freshness. Exact child CI pending.


## V2-182 candidate — kernel-managed writer lock
Add explicit fresh-directory Linux `kernel-flock` store profile using fixed `/usr/bin/flock`, inherited descriptor and permanent marker inode. Kernel releases the advisory lock on process death; no lock-file deletion, no auto migration, no fallback to the legacy O_EXCL protocol. Legacy writes to flock directories refuse. Real SIGKILL test at all three publication phases with automatic subsequent writer acquisition and exact retained head checks. Trusted local filesystem and host executable required; no NFS/hostile directory/power-loss or external freshness claim. Helper startup overhead unmeasured. Exact child CI pending.


## V2-183 candidate — external challenge-bound history witness
History persistence now has an adapter for the existing independently keyed Go witness wire protocol: Ed25519 authority-signed head transition, witness-signed monotonic view, and nonce-bound freshness attestation. A separately retained witness view is mandatory. Fresh reads require the live attestation to equal that retained view; local rollback fails against the witness, witness-process rollback fails against the retained view, and a lost witness-advance response has a bounded one-step recovery path without replaying the local append. HTTPS is required except loopback test transport. Actual regression uses a separate witness process and real HTTP; existing Go witness tests separately cover durable independently locked witness state. Coordinated compromise/rollback of local store, witness state and retained view remains outside the guarantee; no trusted wall-clock freshness claim. Exact child CI pending.

## V2-199 — durable typed investigation history candidate (2026-11-26)

Exact V2-198 central `0fd7a39c355b6da832cfa4c185438bedcacbe1cb` [run 45789101493](https://github.com/aprashnasuraj2-dev/videoj/actions/runs/45789101493) passed knowledge, browser and integrated accessibility. That exact run closes HIST-003 shared-descendant correction/withdrawal, HIST-004 multi-generation fork/restore/conflict, HIST-005 challenge-bound witness plus bounded lost-response recovery, and HIST-006 rollback adversaries; limitations are retained. New production adapter `durable-investigation-history.mjs` composes the real private Linux CAS store with full `sutra-investigation-version/v1` replay rather than defining another graph. Its tests require exact typed report/graph equality after restart, revision, fork and conflict, and two-adapter stale-CAS refusal. HIST-002 remains active until this new source passes exact central CI. No browser durable-storage claim, NFS/Windows claim, physical power-loss claim, semantic truth, external provider, merge, release or deployment.

## V2-200 — bounded history scale and filesystem profile candidate (2026-11-26)

Exact V2-199 `eb5830e8a7c7b37f0c487af99f62997f29960a5b` [run 45792157072](https://github.com/aprashnasuraj2-dev/videoj/actions/runs/45792157072) passed both jobs; the 352-test knowledge suite explicitly passed durable full typed investigation restart/revision/fork/conflict and stale two-adapter CAS tests. Close HIST-002 on that immutable source. HIST-007 becomes active.

Candidate work: exercise the real durable adapter at the declared 12-version and 8-branch maxima, refuse version 13 and branch 9, record actual history bytes/runtime without making a speed SLA, and document replay/append asymptotics. The store now declares a Linux/private-local profile, refuses non-Linux, and uses actual Linux `statfs` classification to fail closed for known NFS, SMB/CIFS, 9P, AFS, CODA, CEPH and NCP magic values. Cross-filesystem portability is explicitly **not claimed**; unknown local/virtual Linux filesystems are not certified portable merely because they are not in the known-remote denylist. HIST-007/HIST-008 remain open until exact new CI. Physical power-loss HIST-009 and browser durable recovery HIST-010 remain open. No web integration, provider, merge, release or deployment.

## V2-201 — narrow filesystem support to observed profile (2026-11-26)

Exact V2-200 `7f2eec4a3fbeaea4b01066ed4eca975ca45a4e69` [run 45792842281](https://github.com/aprashnasuraj2-dev/videoj/actions/runs/45792842281) passed both central jobs. HIST-007 scale/resource profile: 12 versions, 8 branches, 80,160 bytes of 262,144, 5,550 ms observed in this CI run; version 13 and branch 9 refused. This is bounded evidence, not a performance SLA; replay remains O(V × version replay).

Do **not** close HIST-008 from the prior denylist: accepting unknown Linux filesystem magic could overstate the supported durability profile. Tighten production admission to Linux plus the actually observed EXT2/3/4 magic `0xef53`; all other filesystem types refuse, with named failures for known NFS/SMB/CIFS/9P/AFS/CODA/CEPH/NCP. Windows and all non-Linux platforms remain refused. Cross-filesystem portability is not claimed. HIST-008 stays active until exact new CI. This intentionally trades portability for a narrower verified contract. Counterexample: an XFS/Btrfs/overlay deployment may have adequate semantics but is refused until separately tested and admitted.

## V2-203 — durable-host browser history candidate (2026-11-26)

Exact V2-202 `d87414e463e396be3672e63f774de77b2ab6136d` [run 45794383708](https://github.com/aprashnasuraj2-dev/videoj/actions/runs/45794383708) passed knowledge, full browser journey and accessibility. Close SEM-004 and UX-003: real mapping-review API is exposed in the browser, alternatives default unresolved, explicit judgments produce a pinned replay snapshot, changes invalidate it, and semantic interpretation remains UNVERIFIED with no decision authority.

HIST-010 is active. Extend the real durable adapter with exact portable snapshot initialize/append operations. The standalone browser still has **no filesystem authority**: a host must explicitly inject a versioned capability. Browser-side `history-host.js` independently replays input and returned snapshots; writes use a separately retained expected head; there is no write timeout/retry that could duplicate an ambiguous commit; a successful read never replaces browser history. Exact Chromium test injects a local host backed by the real Linux CAS store, initializes the root, advances the host out-of-band, proves the stale browser CAS fails without retry or local mutation, then verifies the independently retained current head. No network request is used for the host bridge. HIST-010 and UX-002 remain open until exact new CI. Physical power-loss HIST-009 remains unavailable and unclaimed.

## Phase 2 — arbitrary retained-version lineage comparison

Parent `cc75a42bfac54f6b5448e78e21f49bcb885f8128`. Direct sibling comparison remains unchanged in format. The
history instance now resolves the exact lowest common ancestor of any two retained
versions, replays each forward edge using the existing impact engine, and reuses
the admitted object comparison to expose net endpoint differences. Intermediate
reversals and withdrawals remain visible even when net differences vanish. Exact
history CAS fences comparison publication. A durable read adapter and the existing
reviewed workspace expose this read-only operation; neither restores permissions,
changes a draft, merges branches, nor publishes a host write.
The portable report requires the separately retained exact history pin. Independent
Python reconstruction checks ancestry, edge reports, endpoint changes, hashes and
conditional outcomes; browser export and seven mutated report controls are in the
existing history verification workflow. Bounded to existing 12 versions/8 branches.
No claim of physical durability, empirical truth, or generalized semantic correctness.
Exact-head Node/browser/Python evidence pending.

## Phase 2 — exact retained-session incremental history

Parent `6922028363ab5fa696408c5a1980bcfccb65897a`. Existing private replay sessions are forked from the actual admitted parent, never a sibling or imported report. The local history transaction reuses exact privately retained version bytes/reports/sessions; a branch-only update executes no version replay. A new version is admitted once, with provenance-bound arithmetic reuse. Independent full replay remains available and unchanged in portable view. Cold opening re-admits every version from bytes; no exported or durable cache is trusted. Diagnostics describe only the last local admission, not a benchmark or SLA. Finance and engineering regressions cover correction, irrelevant changes, withdrawals, sibling isolation, failed admission rollback, cold reopen and full-report equality. No change to durable-host CAS or filesystem profile. Exact-head CI pending.

## Phase 2 — explicit reviewed two-parent history overlay

A separate portable history profile retains all exact primary version bytes and original branch heads, and adds reviewed secondary parent edges. Every conflicting object and every authored departure from an otherwise nonconflicting three-way change must have an exact identity-bound explicit review choice; omitted, duplicate, forged or unexplained choices refuse atomically. Both original conflicting objects remain addressable through retained parent versions. A DAG ancestry calculation detects criss-cross multiple nearest common ancestors and refuses an implicit merge base. Extension replay rejects retroactive or removed merge records even when a stripped primary history independently replays. Node CAS and independent Python replay cover finance/engineering, competing writes, parent tampering and criss-cross history. The existing primary portable and durable history profiles are unchanged; the new overlay is not yet integrated into durable host/browser storage and no empirical conflict resolution or authority is claimed. Exact CI pending.

### Durable two-parent merge transactions

The existing tested Linux content-addressed CAS/fsync/flock storage primitive now has an explicit separate reviewed-merge profile, with fresh-directory marker and fixed verifier dispatch; primary and merge profiles cannot silently substitute. The Node durable adapter commits exact merged snapshots only after full replay and append-only secondary-edge verification under the writer lock. Tests exercise reopen, stale CAS, stripping merge metadata, cross-profile refusal, competing separate OS processes, and real SIGKILL at immutable-link/before-HEAD/after-HEAD boundaries. Original retained version bytes and conflict review remain reachable. No physical power-loss, remote filesystem or external freshness assertion; browser integration remains separate. Exact CI pending.

### Phase 2 integrated durable revision lifecycle — 2026-11-29

Candidate test combines the previously separate obligations in one real Linux/EXT lifecycle. Two interpretations share a primary source; an exact correction and withdrawal are applied atomically. A separately spawned writer independently checks cached/full replay equality before attempting actual durable publication, and is killed with SIGKILL before immutable link, before HEAD rename, and immediately after HEAD rename. Reopening exposes exactly the old or new retained state; kernel flock releases without stealing a lock, stale heads refuse, and explicit recovery retains the old root. The same lifecycle then corrects unrelated context: zero arithmetic operations execute and six outcomes are reused, matching fresh recomputation and durable reopen. The simultaneous all-affected correction is the counterexample: six operations execute and zero outcomes are reused; no universal speedup is claimed.

Two independent OS writers race one retained head; exactly one can publish and the loser cannot overwrite it. Independent isolated Python verifies both actual revision exports at every crash point and refuses re-pinned invalidation mutations. Four focused local tests pass. Local whole inference and durable regression also passed 169 tests after placing temporary directories on private ext4 scratch; default /tmp is tmpfs and was correctly refused. Physical power loss, filesystem/controller durability and independently witnessed freshness remain separate requirements. LK09 requires fresh exact-head CI before promotion.


### Full replayed typed object graph candidate — 2026-11-29

At exact source `90081a07c311950f5bbc0432b692db777119f55e`, all 16 PR workflows passed. Canonical investigation replay now projects typed source, evidence, observation, quantity, derived value, definition, claim, assumption, hypothesis, candidate interpretation, question, plan, computation, receipt, proof, decision, revision and bounded conditional-contradiction objects. Executable dependency edges are cycle-checked and bounded; source/question changes traverse through affected conditional calculations, while unrelated conditional results remain reusable. A contradiction object is emitted only when decisive replayed conditional outcomes actually diverge; the non-divergent control emits none.

The separate Python verifier independently checks node/edge shape, kind-pair rules, executable acyclicity and invalidation closure. Event Horizon asynchronously replays the exact retained version, rejects stale publication by epoch/version, and exposes provenance authority/digests without promoting labels to truth. This closes the bounded LK08 checklist acceptance only. It does not establish source authenticity, empirical entailment, source independence, human semantic correctness, consent or execution authority.
