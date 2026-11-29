# SUTRA — active remaining-work checklist

> **SOLE ACTIVE EXECUTION CHECKLIST.** SUTRA is one product and `main` is canonical. Earlier SUTRA task queues are historical only; their implementation and verified evidence remain reusable when current SUTRA depends on them. “Continue with SUTRA” means resolve exact `main`, inspect exact-head CI, and execute the single dependency-ready `[~]` item here.

**Frontend enhancement overlay (2026-11-28):** [EVENT HORIZON V2](EVENT-HORIZON.md) tracks 100 dependency-aware enhancement gates with [structured mirror](event-horizon-register.json). Explicit Event Horizon work follows that scoped register, beginning EH-A01; general continuation and historical status remain governed here. Existing implementation is reused, not restarted. Release gate status is unchanged.

**Release overlay (2026-11-27):** [Devpost pre-release gates and award strategy](DEVPOST-PRE-RELEASE.md) governs release acceptance and Cloudflare cutover, without replacing this engineering queue or marking existing items complete.

[Binding mandate](LIVING-KNOWLEDGE.md) · [Continuation contract](CONTINUE.md) · [Roadmap](ROADMAP.md) · [Parallel workstreams](PARALLEL-WORKSTREAMS.md) · [Machine state](progress.json)

**Phase 2 candidate reconciliation (2026-11-28):** [structured inventory](phase2-reconciliation.json) enumerates originally open IDs and scoped evidence without changing main's canonical status. Explicit Phase 2 implementation targets PR #66; this does not authorize merge or supersede main as canonical release authority. Uninspected entries remain unverified. The `targetAudit` subsection reconciles 50 originally open targets, including 12 bounded candidate acceptances verified at `583d2764d84a6d9b2a895951dde625aec4d6f5d5` (16/16 workflows). A subsequent exact revision `b27cd663a1df61b3998f2dcb32677ff0126ad347` passed all 16 workflows; the inventory records 28 of 50 bounded acceptances at that historical checkpoint. Current-investigation operator integration passed all 16 workflows at `6ed9761fa23a709ec54061fbc12b2ac8894070a6`; that checkpoint verified 29 of 50. Signed-observation workspace integration subsequently passed all 16 workflows at `8e553d6c6c2c846425015644468333562caac2f1`; 32 of 50 were verified there. Provider-result history subsequently passed all 16 workflows at `da117d1d48924a220cc190abc40040ec813695db`; 33 of 50 were verified there. Integrated peer/document adversaries and process-kill revision parity then passed all 16 workflows at `985a98af5317b14a9c6a5a849d08f2a9784ec829`; 36 of 50 were verified there. Larger read-only portable history passed all 16 workflows and all 25 strict job checks at `ed14032f528905d884ff48b7d905408408cb9c57`; that checkpoint reached 37/50. Subsequent source-bound promotions recorded in the machine inventory reached 41/50 at `90081a07c311950f5bbc0432b692db777119f55e`. Exact revision `71ab53b634ced6ac09398fd0c0f96b3dc642108f` then passed all 16 workflows and promotes `V2-ORCH-003`, bringing bounded candidate acceptances to 42/50. Eight targets remain: four explicit human-dependent blockers and four engineering dependencies. These `[x]` updates exist only in PR #66 until authorized integration; broad Living Knowledge and release gates remain open.

## State contract

- `[ ]` remaining engineering or verification work.
- `[~]` the single active task when a checkpoint explicitly marks it active.
- `[!]` genuine external/user-owned blocker; do not fabricate completion.
- `[x]` may be used only after the exact acceptance below has current passing evidence.
- This is a **remaining-work-only** checklist. Completed historical subcomponents are described as context but are not repeated as `[x]` items.
- Child-branch CI is scoped evidence, not integrated system evidence.
- Older green revisions do not transfer to newer heads.
- No percentage-complete metric. Close broad gates only on their stated acceptance.

## Canonical repository baseline

- `main` is the only active integration authority. Historical PRs #50–#61 and their child/validation branches are provenance, not execution queues.
- Canonical SUTRA reconciliation checkpoint: `ad182e801d969e9209009de54df1c8a9cfb1a6de`.
- That checkpoint passed canonical knowledge/browser run 45921932719 and workspace run 45921932730; these runs include the durable-host stale-CAS/recovery browser path used to reconcile `V2-HIST-010` and `V2-UX-002`.
- `V2-ORCH-001` implementation checkpoint `bef87881387adb9a02a225a49b993a9b4389ec64` passed all 11 workflows triggered by PR #64, including operator-browser run 45927484259 and full knowledge/browser run 45927484224.
- Older green revisions remain historical evidence only; any implementation change requires its own exact-head verification.


---

# A. Immediate repository and CI reconciliation

These items are first in the execution queue because later integrated claims depend on them.

- [x] `V2-N001` Reconcile PR #52 exact head CI. Re-run or otherwise obtain completed exact-head scoped evidence for the external history-witness implementation; inspect cancelled job cause before rerun and retain failure/cancellation history.
- [x] `V2-N002` Reconcile PR #54 exact head CI for authenticated observation acquisition; confirm the separate-process Ed25519 receipt path completes on the exact current head.
- [x] `V2-N003` Complete PR #58 newest browser/accessibility evidence: 320px keyboard journey, accessible names, focus treatment, reflow/200% proxy, reduced motion, no storage and no external contact.
- [x] `V2-N004` Complete PR #61 exact combined validation on the current 82-path manifest: combined knowledge regression, parallel regression and workspace browser/accessibility must all finish successfully or produce retained failures.
- [x] `V2-N005` Confirm #61 browser success and all child-specific workflows belong to the exact current manifest; do not inherit older #61 green revisions.
- [x] `V2-N006` Reconcile all ten child heads against the current central V2 head and document base drift; do not treat the eight central coordination commits as automatically present in children.
- [x] `V2-N007` Normalize `progress.json`, `roadmap.json`, Markdown roadmap/checklist and parallel registry so one current V2 checkpoint supersedes stale top-level V2-179/V2-182 cursors without erasing historical entries.
- [x] `V2-N008` Make all machine/readable queues reference this remaining-work checklist and remove any automatic fallback to SUTRA1 pending IDs.
- [x] `V2-N009` Reconcile broad Living Knowledge gate wording against scoped machine statuses so unit/scoped evidence cannot be mistaken for full gate closure.
- [x] `V2-N010` Preserve #61 as validation-only and explicitly prevent it from becoming the integration merge vehicle.
- [x] `V2-N011` Produce a reviewed integration plan for moving compatible child work into the central V2 line without losing branch-specific evidence or known failures.
- [x] `V2-N012` Run the applicable central exact CI after register/checklist reconciliation and record the new immutable checkpoint separately from the tested child SHAs.

**Exit:** scoped coordination complete at the pinned V2-196 candidate; the new central integration tranche must pass its own exact CI. No stale V1 or old V2 queue can become active.

---

# B. Parallel workstream remaining tasks

## B1. PR #51 — model-independent orchestration

Existing base: provider substitution, opposite-output preservation, one-shot route approval, pre-dispatch revalidation, browser operator console and ephemeral synthetic credential lifecycle.

- [x] `V2-ORCH-001` Integrate operator approval with the common V2 consent/disclosure boundary rather than maintaining an isolated approval path. Exact one-shot consent is bound to destination, disclosure and plan pin; forced DOM bypass is denied before dispatch; exact PR #64 implementation head passed operator and full kernel/browser regressions.
- [x] `V2-ORCH-002` Define and verify capability negotiation for heterogeneous OpenAI-compatible, local/BYOM and future adapter profiles without vendor-specific agent roles. Exact candidate acceptance: Generic host-declared capability negotiation for OpenAI-compatible, local Ollama/BYOM and future adapters, verified with no discovery contact; live provider interoperability remains ORCH-007. [CI](https://github.com/aprashnasuraj2-dev/videoj/actions/runs/46183731093/job/141098856007).
- [x] `V2-ORCH-003` Implement global, per-provider, per-investigation and per-call concurrency/budget accounting with conservative unknown-charge handling.
  - Exact-source acceptance: `71ab53b634ced6ac09398fd0c0f96b3dc642108f` passed 16/16 PR workflows. Autonomous-research run 46253334503 / PostgreSQL job 141316298513 passed durable cost/overrun/unknown accounting and provider↔research shared-authority contention; workspace run 46253334492 passed the complete browser acceptance path. Search/document/disclosure units remain separate ledgers by design, not converted into provider budget units.
- [x] `V2-ORCH-004` Implement bounded cancellation semantics and distinguish local cancellation, provider completion and possible billing. Exact candidate acceptance: Bounded cancellation before reservation and during uncooperative transport, refusal of late publication, conservative unknown charge and separate known precontact release; upstream billing is not asserted. [CI](https://github.com/aprashnasuraj2-dev/videoj/actions/runs/46183731093/job/141098856007).
- [x] `V2-ORCH-005` Verify route replacement ceremony invalidates stale approvals/disclosures while preserving prior pinned investigation evidence. Exact candidate acceptance: Route substitution retains pinned contract and compiled proposal identity, stale route and generation reject dispatch, revoked one-shot approval cannot authorize replacement. No claim about live provider artifacts. [CI](https://github.com/aprashnasuraj2-dev/videoj/actions/runs/46183731093/job/141098856007).
- [x] `V2-ORCH-006` Add provider-result provenance sufficient to prove model replacement never rewrites already-pinned historical evidence. Exact candidate acceptance: Explicit optional protocol-result retention seals exact request/response bytes, decoded proposals, route/model/profile and investigation/invocation identity into an immutable linked history. Actual TCP OpenAI-compatible to Ollama replacement preserves old source evidence and receipt prefixes; stale plans cannot contact a replacement. Independent Python reconstructs wire digests/usage and refuses six repinned or fully rehashed history changes against a retained prior pin. Concurrency/capacity and secret-metadata controls pass; host identity is not authenticated and replay grants no authority. [CI](https://github.com/aprashnasuraj2-dev/videoj/actions/runs/46214699013/job/141196008270).
- [ ] `V2-ORCH-007` With explicit user authorization only, execute heterogeneous real-provider interoperability and record exact model identity, latency, tokens and cost.
- [x] `V2-ORCH-008` Demonstrate deterministic/manual/offline investigation remains useful when all model routes are unavailable. Exact candidate acceptance: Real objective-first workspace browser begins with publisher capability API refusal (503), no provider POST, then disables all network connectivity, including every remote/local model route. Exact objective stages locally through explicit manual entry; two source records, reviewed bindings, conditional proposals, divergent interpretations, clarification, finite worlds, streaming/probe review, baseline recovery, corrected evidence and revision-impact exports all execute without a single network request after outage. Independent Python replays actual browser exports; no model, semantic truth, human-usability or external availability claim. [CI](https://github.com/aprashnasuraj2-dev/videoj/actions/runs/46210312083/job/141182316702).

**External boundary:** real credentials, paid inference and spend require explicit authorization; synthetic adapters cannot close `V2-ORCH-007`.

## B2. PR #52 — persistent knowledge and revision

Existing base: immutable snapshots, local CAS, fsync/atomic publication, subprocess concurrency, real SIGKILL tests, kernel flock profile and challenge-bound signed freshness witness candidate.

- [x] `V2-HIST-001` Finish exact-head witness CI and retain cancellation/failure evidence.
- [x] `V2-HIST-002` Connect the durable history store to the full typed V2 knowledge graph, not only the narrow existing snapshot profile.
- [x] `V2-HIST-003` Verify simultaneous correction and withdrawal with shared descendants; incremental invalidation must equal full replay.
- [x] `V2-HIST-004` Verify branch/fork/restore/diff histories across multiple generations while preserving conflicting empirical claims.
- [x] `V2-HIST-005` Establish an externally retained monotonic witness workflow and bounded lost-response recovery without blind replay.
- [x] `V2-HIST-006` Test coordinated rollback scenarios: local store rollback, witness rollback and stale retained-view combinations.
- [x] `V2-HIST-007` Run large-history scale/resource tests and record asymptotic/observed limits.
- [x] `V2-HIST-008` Decide and document supported filesystem/OS profiles; test cross-filesystem portability where claimed and explicitly refuse unsupported NFS/Windows behavior if not verified.
- [ ] `V2-HIST-009` Perform physical/hardware power-loss durability evidence when available; do not substitute SIGKILL for power loss.
- [x] `V2-HIST-010` Integrate durable history into the unified browser workspace with stale-CAS and recovery UX. Reconciled on canonical `main`: real host-backed durable store, retained-head CAS, explicit stale refusal, no automatic retry/adoption, and browser recovery/read path passed exact main browser/kernel evidence.

## B3. PR #53 — semantic compilation and intent

Existing base: explicit competing mappings, exclusion/unresolved states, review revision audit, independent Python reconstruction and deterministic FinQA gold-program execution profile.

- [x] `V2-SEM-001` Implement bounded natural-language-to-meaning/program induction; executing supplied gold programs is not sufficient.
- [x] `V2-SEM-002` Expand ambiguity coverage for signed/relative change, denominator, timeframe, population, negation, quantifier, modality, units and causal wording.
- [x] `V2-SEM-003` Complete the versioned intent IR with original question, candidate meanings and separate source/extraction/entity/scope/relationship/method/computation/empirical/applicability obligations.
- [x] `V2-SEM-004` Integrate explicit competing interpretations and unresolved branches into the browser review UI.
- [x] `V2-SEM-005` Implement controlled-language round trip and detect scope/definition/negation/denominator/invented-relation drift.
- [x] `V2-SEM-006` Provide structured table, template/rule, user-expression, document and optional model-proposal pathways that produce the same reviewed contract where semantically equivalent.
- [x] `V2-SEM-007` Implement consequential clarification selection: ask only distinctions capable of changing material downstream results.
- [x] `V2-SEM-008` Build independently annotated ambiguity cases; same-project Python replay is not human annotation.
- [x] `V2-SEM-009` Measure review burden, unresolved rate and residual semantic error without converting lexical/model confidence into truth probability.

## B4. PR #54 — evidence acquisition and source economics

Existing base: acquisition path replay, source-bound receipts and challenged Ed25519 observation receipts from a separate signer process.

- [x] `V2-ACQ-001` Finish exact-head authenticated acquisition CI.
- [x] `V2-ACQ-002` Separate source authentication, measurement calibration, applicability and real-world truth in the receipt model. Exact candidate acceptance: Receipt model separately exposes signer authentication, expected-challenge verification, measurement calibration, applicability, independence and truth; unknown fields are not silently certified. [CI](https://github.com/aprashnasuraj2-dev/videoj/actions/runs/46183731093/job/141098856007).
- [x] `V2-ACQ-003` Model correlated/noisy observations without inventing independence or probabilities. Exact candidate acceptance: Bounded joint observation scenarios retain declared cells and marginal labels; correlated parity witness and independent Python oracle verify without inferred independence or probability. [CI](https://github.com/aprashnasuraj2-dev/videoj/actions/runs/46189798408/job/141117761316).
- [x] `V2-ACQ-004` Support failed/unknown observations and bounded retry/replanning without converting failure into evidence. Exact candidate acceptance: Failure-aware replan preserves all possible worlds after an unknown response, commits declared cost/exposure, and executes distinct retries only with fresh approval and consent. Independent replan oracle and actual loopback signed host tests passed. [CI](https://github.com/aprashnasuraj2-dev/videoj/actions/runs/46189798408/job/141117761316).
- [x] `V2-ACQ-005` Support one-time shared acquisition costs and marginal field-read costs across candidate investigations. Exact candidate acceptance: Shared-source acquisition charged once plus marginal reads across candidate worlds; independent browser economics replay and bounded multi-action regression. Costs are declared, not market measurements. [CI](https://github.com/aprashnasuraj2-dev/videoj/actions/runs/46183731093/job/141098855912).
- [x] `V2-ACQ-006` Add uncertain cost bounds and explicit privacy/disclosure exposure dimensions. Exact candidate acceptance: Explicit lower and upper source/read cost intervals, shared source accounting and hard worst-branch disclosure/exposure caps. Calibration of real-world costs is not asserted. [CI](https://github.com/aprashnasuraj2-dev/videoj/actions/runs/46189798408/job/141117761316).
- [x] `V2-ACQ-007` Compare minimax/regret/justified VOI strategies under declared assumptions; do not claim global optimality outside bounded cases. Exact candidate acceptance: Matched bounded minimax, minimax regret against clairvoyant terminal actions and expected information value using explicit caller-declared weights; independent set-recursion oracle and correlated-noise counterexample. No unbounded optimality claim. [CI](https://github.com/aprashnasuraj2-dev/videoj/actions/runs/46189798408/job/141117761316).
- [x] `V2-ACQ-008` Integrate actual consent before any external observation/source contact. Exact candidate acceptance: Actual browser previews the exact enrolled observation route, random challenge, action/source IDs and request pin before explicit one-use common consent. Denial, forced unchecked button and revoked preview cause zero contacts; current-version checks, cancellation, no retry after attempted contact and default pinned HTTPS DNS/TLS egress refuse unsafe or stale work. Verified with actual loopback TCP and public private-DNS refusal, not a deployed remote signer. [CI](https://github.com/aprashnasuraj2-dev/videoj/actions/runs/46214033859/job/141193900797).
- [x] `V2-ACQ-009` Add source ancestry/independence representation so repeated URLs or signer identity do not imply independent evidence. Exact candidate acceptance: Verified signed observations carry process-local admission identity; distinct signer aliases resolve to one key, duplicated source bytes and repeated origins are grouped, and unknown distinct origins remain unknown. Copied, fabricated and sparse records refuse; reverified imports cannot inherit endpoint claims. No proof of real-world independence. [CI](https://github.com/aprashnasuraj2-dev/videoj/actions/runs/46207619685/job/141173827255).
- [x] `V2-ACQ-010` Integrate acquisition planning and result admission into the unified workspace. Exact candidate acceptance: Unified workspace computes a finite acquisition policy, previews a host-owned signed observation route, independently verifies Ed25519/challenge/source/policy in the browser, and requires explicit source-bound receipt admission before path replay. An actual corrected investigation requires a new plan. Independent Go and Python reconstruct the exported receipt/context linkage and policy; source evidence remains unchanged and calibration, applicability and truth remain unknown. [CI](https://github.com/aprashnasuraj2-dev/videoj/actions/runs/46214033859/job/141193900797).
- [x] `V2-ACQ-011` Add independent oracle/replay coverage for multi-action noisy/shared-cost cases. Exact candidate acceptance: Independent set-recursion oracle and frozen robust acquisition cases plus independent Python replay of browser policy cover noisy multi-action and shared-cost cases. Joint correlation and regret/VOI remain separate. [CI](https://github.com/aprashnasuraj2-dev/videoj/actions/runs/46183731093/job/141098856007).


## B5. PR #55 — independent verification and replay

Existing base: independent rational/topology/stale-revision replay and broadened interval differential regression.

- [x] `V2-VER-001` Extend independent interval verification across the supported expression/profile surface and document unsupported operations. Exact candidate acceptance: Independent Python interval replay covers all twenty admitted arithmetic/comparator combinations over three distinct ranges, sixty candidate results and four repinned unsupported-operation mutations. Supported interval semantics and unsupported operations are explicitly documented; affine/statistical uncertainty is not claimed. [CI](https://github.com/aprashnasuraj2-dev/videoj/actions/runs/46190117633/job/141118761238).
- [x] `V2-VER-002` Add independent statistical-profile verification for supported binomial/hypergeometric or later profiles. Exact candidate acceptance: Independent exact binomial and hypergeometric/Fisher conditional profile arithmetic verified on actual browser exports. This certifies supported arithmetic only. [CI](https://github.com/aprashnasuraj2-dev/videoj/actions/runs/46183731093/job/141098855912).
- [x] `V2-VER-003` Add independent semantic-record verification that checks structure/pins without pretending to certify meaning. Exact candidate acceptance: Independent Python reconstruction of actual semantic records, question mapping and controlled reconstruction checks source pins, structure and unresolved obligations, not human meaning. [CI](https://github.com/aprashnasuraj2-dev/videoj/actions/runs/46183731093/job/141098855912).
- [!] `V2-VER-004` Add domain-specific independent reference implementations for at least two complete specialist journeys. Human-dependent acceptance blocked: The retained numerical oracles do not supply the missing qualified judgment of multi-document source extraction, freshness and specialist applicability. Engineering evidence remains scoped until that acceptance exists.
- [x] `V2-VER-005` Publish clean build/replay instructions and verify them outside the primary JS implementation path. Exact candidate acceptance: Standard-library isolated Python archive builds and independently replays actual browser streaming and acquisition exports with retained pins; joint CLI tested from a clean working directory. Operator build and replay instructions documented. [CI](https://github.com/aprashnasuraj2-dev/videoj/actions/runs/46189798408/job/141117761586).
- [x] `V2-VER-006` Expand mutation corpus for stale pins, forged receipts, cycles, duplicate identities, semantic-envelope tampering and unsupported profiles. Exact candidate acceptance: Combined independent adversarial corpus on actual exported artifacts: 21 standalone positive controls plus two browser overlay positive controls, 153 refused attacks across stale outer and nested pins, forged nested receipts, cyclic merge edges, duplicate identities and wire keys, semantic authority mutations, invalid UTF-8, and unsupported or substituted profiles. Repinned mutants exercise structural and semantic boundaries, not digest mismatch alone. Finite corpus, not exhaustive security proof. [CI](https://github.com/aprashnasuraj2-dev/videoj/actions/runs/46209822622/job/141180791802).
- [x] `V2-VER-007` Record CPU/memory/input-size bounds for independent verification and refuse oversized artifacts deterministically. Exact candidate acceptance: All 21 supported standalone verifier CLI profiles have successful fixture resource measurements (23 observations), exact byte ceilings, 21 repinned maximum-size unsupported envelopes and 21 oversize refusals. Independent Linux child processes are bounded by 512 MiB address space, 20 s CPU and 30 s wall time; observed accepted maxima were 0.184 s wall and 22.2 MiB RSS. Not a worst-case valid-input latency guarantee. [CI](https://github.com/aprashnasuraj2-dev/videoj/actions/runs/46208629264/job/141177029421).

## B6. PR #56 — counterfactuals and adversarial challenge

Existing base: normalized-domain expansion and resumable streaming counterfactual search over very large declared finite domains.

- [x] `V2-CF-001` Wire counterfactual challenge into the unified investigation workspace. Exact candidate acceptance: Counterfactual streaming challenge is connected to the reviewed workspace, with actual browser chunked search and independently replayed export on the exact source revision. [CI](https://github.com/aprashnasuraj2-dev/videoj/actions/runs/46183731093/job/141098855912).
- [x] `V2-CF-002` Create practical review UI for found witnesses, searched coverage and unresolved search. Exact candidate acceptance: Browser renders witnesses and assignments, pair-level coverage, decisive and unresolved counts, and distinguishes prefix from exhaustion; actual browser tests verified. Human usability remains separate. [CI](https://github.com/aprashnasuraj2-dev/videoj/actions/runs/46183731093/job/141098855912).
- [x] `V2-CF-003` Preserve everywhere the distinction between “no witness yet” and “no witness in the fully exhausted declared domain”. Exact candidate acceptance: Streaming search and reviewed workspace distinguish partial, exhausted-with-unresolved and decisive exhaustion. Actual browser chunks and mutation controls independently replay in Python; a prefix without a witness never establishes equivalence. [CI](https://github.com/aprashnasuraj2-dev/videoj/actions/runs/46189798408/job/141117761586).
- [x] `V2-CF-004` Expand material perturbations across year/sign/denominator/population/aggregation/units/causal assumptions. Exact candidate acceptance: Seven frozen material counterfactual facets (year, sign, denominator, population, aggregation, units and causal assumptions) produce independently specified witness states, including unresolved zero denominator and blocked mismatched units. Exact Python replay accepts seven records and refuses seven repinned witness mutants. No inferred physical feasibility, unit conversion, causal identification or semantic correctness. [CI](https://github.com/aprashnasuraj2-dev/videoj/actions/runs/46208865867/job/141177788969).
- [x] `V2-CF-005` Support multi-axis ambiguity while keeping bounded evaluation and explicit truncation. Exact candidate acceptance: Bounded multi-axis world and streaming search, explicit chunk and domain limits, prefix truncation and independent small-case/grid reconstruction; no implicit exhaustiveness. [CI](https://github.com/aprashnasuraj2-dev/videoj/actions/runs/46183731093/job/141098856007).
- [x] `V2-CF-006` Measure runtime/memory scaling by evaluated worlds and candidate count. Exact candidate acceptance: Eleven fresh bounded Linux Node processes measure wall time, CPU, peak RSS and execution accounting across 2/4/8 candidates, 16/64/256/4096 worlds and 13/61-node graphs. Exact CI confirms coverage and execution assertions. These are fixture observations, not a universal latency bound or full worst-case cross-product guarantee. [CI](https://github.com/aprashnasuraj2-dev/videoj/actions/runs/46207758406/job/141174268192).
- [!] `V2-CF-007` Measure whether counterfactual probes reduce human review effort/error on frozen cases. Human-dependent acceptance blocked: The acceptance requires actual human time and error impact of counterfactual probes. Synthetic selector counts or AI-generated review times cannot satisfy it.
- [x] `V2-CF-008` Connect counterfactual evidence to ambiguity review and benchmark artifacts without automatic semantic adoption. Exact candidate acceptance: Version-, domain-, chunk- and stream-pinned review evidence links decisive counterfactual witnesses to explicitly declared ambiguity distinctions without adopting either interpretation. Seven material-facet benchmark fixtures and independent Python replay check the relationship; actual browser export is independently reconstructed and repinned authority, human-time and count mutations are refused. Structural review-item counts only; human time and error remain unmeasured under CF-007. [CI](https://github.com/aprashnasuraj2-dev/videoj/actions/runs/46209364500/job/141179343596).

## B7. PR #57 — security, privacy and recovery

Existing base: decoded exact-credential scanning, credential-set generation fences and downstream publication refusal.

- [ ] `V2-SEC-001` Integrate credential generation/lifetime with #51 operator approval and common consent.
- [x] `V2-SEC-002` Define post-publication credential lifecycle and what can/cannot be revoked after a result is already published.
- [x] `V2-SEC-003` Verify transport isolation across provider, peer, evidence and local-witness paths. Exact candidate acceptance: Integrated hostile tests exercise provider, peer, evidence/MCP and witness-shaped roles in both directions; credentials, opaque grants and route mutation cannot cross capability boundaries or create a second external effect. Local/injected transports only; deployed identity and general DLP remain separate. [CI](https://github.com/aprashnasuraj2-dev/videoj/actions/runs/46227207947/job/141234852826).
- [x] `V2-SEC-004` Verify peer-to-peer/private-context isolation and prevent authority transfer through untrusted peer content. Exact candidate acceptance: Actual workspace browser loads the exact runtime source and two actual CORS peer origins. A private grant reaches only its exact peer URL/network; another origin with the same network name needs separate consent and receives no private values. Credentialless discovery omits an installed cookie, authorization and referrer. Private echoes, unregistered writes and nested peer activation refuse without forwarding authority or contacting the nested origin. Scripted models and local origins only; deployed HTTPS remains separate. [CI](https://github.com/aprashnasuraj2-dev/videoj/actions/runs/46215584684/job/141198816226).
- [ ] `V2-SEC-005` Add cross-user/session isolation tests for storage, receipts, credentials, approvals and cached investigations.
- [x] `V2-SEC-006` Expand secret adversaries beyond exact canaries: split/encoded/alternative representations where technically supportable; explicitly document residual non-DLP scope. Exact candidate acceptance: Finite raw, hex, Base64, Base64url and percent-escaped representations plus ordered split string leaves are refused at tested request and result boundaries. Credential removal clears derived forms. Residual non-DLP limits explicitly exclude arbitrary transformations, permutations and covert channels. [CI](https://github.com/aprashnasuraj2-dev/videoj/actions/runs/46207619685/job/141173827255).
- [x] `V2-SEC-007` Run integrated prompt/document injection and poisoned-reference tests through the real workspace. Exact candidate acceptance: Actual UTF-8 document upload carries prompt overrides, executable markup, forged router/tool/authority records, confusable references and bidi/invisible text through the real workspace. Rendering stays inert, no bindings are auto-admitted, five hostile proposals refuse, approved model scope excludes source instructions and credentials, and zero external requests or POSTs occur. Exported conditional arithmetic independently replays in Python; source truth and live-model resistance are not certified. [CI](https://github.com/aprashnasuraj2-dev/videoj/actions/runs/46215584684/job/141198816226).
- [x] `V2-SEC-008` Enforce disclosure budgets consistently across model, peer and acquisition flows. Exact candidate acceptance: Cumulative byte/field disclosure reservation is exercised for provider/model operations, peer private publication and authenticated acquisition ingress; value-bearing paths still require exact one-use consent, uncertain provider outcomes retain reservation, and exported budget state is metadata-only. Monetary resource accounting is separate. [CI](https://github.com/aprashnasuraj2-dev/videoj/actions/runs/46227207947/job/141234852826).
- [ ] `V2-SEC-009` Verify coordinated rollback/recovery/refinement does not restore revoked authority.
- [x] `V2-SEC-010` Define secure deletion/lifetime guarantees for browser and host credential material without claiming impossible remote deletion.
- [x] `V2-SEC-011` Run final combined trust-boundary regression over the integrated product.

## B8. PR #58 — unified investigation workspace

Existing base: portable draft/history/baseline checkpoint, stale-safe restore, independent replay of actual browser export and automated keyboard/reflow/reduced-motion candidate.

- [x] `V2-UX-001` Finish newest exact browser/accessibility CI.
- [x] `V2-UX-002` Integrate #52 durable history into the workspace using its real APIs. Canonical-main browser evidence exercises the injected host API and real durable history contract, including stale-CAS recovery.
- [x] `V2-UX-003` Integrate #53 mapping/semantic review into the workspace using its real APIs.
- [x] `V2-UX-004` Integrate #56 counterfactual challenge and coverage state. Exact candidate acceptance: Reviewed investigation browser integrates counterfactual challenge and coverage state, including stale export invalidation and independent streaming replay; broader coherent journey is UX-007. [CI](https://github.com/aprashnasuraj2-dev/videoj/actions/runs/46183731093/job/141098855912).
- [x] `V2-UX-005` Integrate #54 acquisition planning/receipt admission under explicit consent. Exact candidate acceptance: Actual mobile-width Chromium workspace integrates acquisition planning, exact contact/disclosure preview, explicit one-use consent, browser-verified signed receipt, explicit path admission and separately pinned export. Cancellation after contact discards late data; hypothetical revision invalidates prior grants and exports. No observation endpoint or key is supplied by the browser and no empirical or external decision authority is granted. [CI](https://github.com/aprashnasuraj2-dev/videoj/actions/runs/46214033859/job/141193900797).
- [x] `V2-UX-006` Integrate #51 provider/operator approval without making model use mandatory. Exact candidate acceptance: Actual objective-first workspace offers the exact sealed question, bindings and contract digest to optional operator approval. The real common consent/vault/budget/council path binds profile, model, disclosure and one-use plan. Revision before or during dispatch revokes the grant and fences output; pinned evidence is unchanged. Scripted adapters remain explicitly synthetic; live provider interoperability is separately gated. [CI](https://github.com/aprashnasuraj2-dev/videoj/actions/runs/46213756049/job/141193020687).
- [x] `V2-UX-007` Complete one coherent flow: question → evidence → interpretations → review → investigation → conclusion → challenge → revision → impact → export. Exact candidate acceptance: One actual objective-first browser trace crosses evidence intake, reviewed bindings, interpretations, clarification, conditional computation/review, conclusion, challenge/counterfactual, evidence correction, impact reversal and exact export/replay using implementation surfaces under forced offline operation. This is engineering acceptance, not human usability or source-truth validation. [CI](https://github.com/aprashnasuraj2-dev/videoj/actions/runs/46227207906/job/141234852636).
- [ ] `V2-UX-008` Implement cancellation/error/recovery UX that distinguishes refused, failed, unknown and recoverable states.
- [x] `V2-UX-009` Support larger bounded portable investigations with deterministic refusal when size limits are exceeded. Exact candidate acceptance: Actual mobile-width workspace imports, replays, inspects and exactly exports a 32-version / 370,534-byte read-only portable history, exceeding inherited 12-version / 256-KiB history limits. Separate bounded records retain existing per-version and durable-store limits; total archive ceiling is 2 MiB. Wrong pins, malformed topology/count/reachability, over-limit files, stale previews and cancellation refuse without changing the private editable draft. Independent Python reconstructs every version and topology. This expands read-only portability, not durable storage or a single editable version limit. [CI](https://github.com/aprashnasuraj2-dev/videoj/actions/runs/46216224276/job/141200840684).
- [!] `V2-UX-010` Make the manual/offline/no-model path a first-class complete journey. Human-dependent acceptance blocked: The objective-first complete network-outage browser journey is verified under ORCH-008. Its separately required human usability acceptance has no actual consenting participant evidence.
- [ ] `V2-UX-011` Conduct human usability and human screen-reader/AT acceptance when consenting reviewers are available.
- [ ] `V2-UX-012` Conduct actual mobile/physical-device acceptance; automated 320px Chromium does not satisfy this.

## B9. PR #59 — specialist domain journeys

Existing base: finance/engineering revision journeys and pinned SEC/FHWA fact-card calculations with independent arithmetic replay.

- [x] `V2-DOM-001` Upgrade from compact derived fact cards to full-document provenance or an explicitly bounded source-extract contract.
- [ ] `V2-DOM-002` Add qualified source review for freshness, applicability, extraction and methodology.
- [ ] `V2-DOM-003` Run multi-document finance investigation with corrections/conflicts and no investment recommendation.
- [ ] `V2-DOM-004` Run multi-document engineering investigation with measurement conditions and no engineering certification.
- [x] `V2-DOM-005` Add statistical/measurement assumptions where those domains require them rather than treating deterministic arithmetic as empirical validity.
- [ ] `V2-DOM-006` Complete two genuinely end-to-end specialist journeys on the same unified workspace architecture.
- [ ] `V2-DOM-007` Add research/student/general investigation journeys after the two complete narrow domains.
- [x] `V2-DOM-008` Add a medical-research journey that explicitly excludes clinical treatment authority.
- [ ] `V2-DOM-009` Conduct independent specialist/human evaluation when qualified reviewers are available.

## B10. PR #60 — benchmark and prior art

Existing base: frozen 40-case FinQA held-out **gold-program execution** benchmark with seven offline arms and independent scorer. This is not natural-language program induction.

- [x] `V2-BENCH-001` Build end-to-end natural-language reasoning evaluation where the system must derive/review the executable interpretation rather than receive the gold program.
- [ ] `V2-BENCH-002` Freeze independently annotated real/public/expert cases separately from synthetic development cases.
- [x] `V2-BENCH-003` Complete 40 semantic cases.
- [x] `V2-BENCH-004` Complete 40 assumption/counterfactual cases.
- [x] `V2-BENCH-005` Complete 40 revision cases.
- [x] `V2-BENCH-006` Complete 30 structural-ancestry cases.
- [x] `V2-BENCH-007` Complete 30 acquisition cases.
- [x] `V2-BENCH-008` Complete 20 replay/tamper cases.
- [ ] `V2-BENCH-009` Keep synthetic/public/expert/held-out splits independently pinned and leakage-audited.
- [ ] `V2-BENCH-010` Run matched actual LLM baseline under the same declared resources when authorized.
- [ ] `V2-BENCH-011` Run matched tools, solver, debate and domain-software baselines where meaningful.
- [ ] `V2-BENCH-012` Run matched SUTRA full and offline/no-model ablations.
- [ ] `V2-BENCH-013` Record actual tokens, latency, cost, coverage, correctness, unsupported-decisive rate and failure IDs.
- [ ] `V2-BENCH-014` Measure review effort/time, revision latency, reproducibility and security outcomes.
- [x] `V2-BENCH-015` Report intervals and paired errors; explicitly preserve counterexamples where a simpler baseline ties or wins.
- [ ] `V2-BENCH-016` Complete prior-art comparison across semantic parsing/synthesis, belief revision/TMS, provenance, argumentation, incremental computation, decision theory, causal/statistical methods and robust optimization before novelty/superiority claims.

---

# C. Living Knowledge broad gate closures

These are **exit gates**, not substitutes for the detailed tasks above. Mark them complete only when their full acceptance is met.

- [x] `V2-LK01-SEMANTIC-TRIAGE` Multiple reviewed interpretations preserve divergence/agreement/refusal/unresolved states without voting or semantic approval.
- [x] `V2-LK02-INTENT-IR` Full versioned intent representation preserves source-bound facets/unknowns and passes omission/negation/scope adversaries.
- [ ] `V2-LK03-PATHWAYS` Structured, manual, document and optional model pathways converge on the same admissible contract with explicit consent/cost/review.
- [x] `V2-LK04-ROUNDTRIP` Controlled-language reconstruction detects changed scope, definition, negation, denominator and invented relations.
- [x] `V2-LK05-SEMANTIC-COUNTERFACTUAL` Material perturbations expose accidental agreement across required ambiguity families.
- [x] `V2-LK06-SEMANTIC-WORLDS` Bounded semantic/empirical worlds match brute force on small cases and expose truncation/completeness honestly.
- [ ] `V2-LK07-AMBIGUITY-REVIEW` Only consequential clarifications are asked and review time/residual error are measured.
- [x] `V2-LK08-KNOWLEDGE-GRAPH` Versioned claims/evidence/assumptions/hypotheses/definitions/observations/derived values/contradictions/questions/decisions/plans/proofs have typed provenance and cycle-safe executable edges. Exact candidate acceptance: Exact version replay materializes the full typed vocabulary including bounded conditional contradiction objects, rejects executable cycles, independently reconstructs invalidation in Python and projects the replayed graph into Event Horizon. Graph structure grants no empirical truth, consent, permission or execution authority. [CI](https://github.com/aprashnasuraj2-dev/videoj/actions/runs/46227207947/job/141234852826).
- [x] `V2-LK09-REVISION` Incremental correction/withdrawal equals full recompute under shared descendants, concurrency, stale cache and interrupted writes. Exact candidate acceptance: One integrated Linux/EXT lifecycle combines shared source descendants, simultaneous exact correction and withdrawal, provenance-bound cached/full replay parity, real separate-process SIGKILL at three publication boundaries, retained-head recovery and a two-process writer race. An unrelated follow-up executes zero arithmetic operations and reuses six outcomes with fresh/durable parity; the all-affected correction reexecutes six, giving no universal speedup. Independent isolated Python verifies both revision exports per crash point and refuses re-pinned invalidation mutations. Physical power loss and independent freshness remain separate. [CI](https://github.com/aprashnasuraj2-dev/videoj/actions/runs/46215584697/job/141198816639).
- [x] `V2-LK10-VERSION-CONTROL` Branch/diff/restore/merge preserves conflicting empirical claims and exact history. Exact candidate acceptance: Exact two-parent reviewed merge DAG preserves conflicting source and candidate claims, supports branch/diff/restore, and retains both parent revisions. Actual workspace browser produces a portable merge after explicit per-object review; independent Python verifies its five-version history and refuses mutated parents and review identity. Durable merge-store process-kill and contention evidence remains separate; the browser overlay is portable, not an implicit durable checkpoint replacement. [CI](https://github.com/aprashnasuraj2-dev/videoj/actions/runs/46209015811/job/141178262945).
- [!] `V2-LK11-IMPACT-REPORT` Two independent domains produce replayable change-impact reports with old snapshots retained. Human-dependent acceptance blocked: Two-domain deterministic impact and old-snapshot replay do not establish qualified factual/source evaluation. Full multi-document impact acceptance still needs that review as well as any unverified integration.
- [x] `V2-LK12-ACQUISITION` Noisy/failed observations, shared/uncertain costs and decision value are handled under explicit assumptions.
- [x] `V2-LK13-STRUCTURAL-WEAKNESS` Shared ancestry/exposure/cuts work across domains and unknown ancestry remains unknown.
- [x] `V2-LK14-STATISTICAL-PROFILES` Supported interval/statistical profiles have independent numerical checks plus explicit design/bias/missingness/multiple-testing/power/causal obligations.
- [ ] `V2-LK15-UNIFIED-WORKSPACE` Complete browser journey has persistence, recovery, accessibility, mobile readiness and a no-model path.
- [ ] `V2-LK16-SPECIALIST-JOURNEYS` At least two complete realistic specialist domains run on the same architecture and receive appropriate user/specialist evaluation.
- [ ] `V2-LK17-BENCHMARK` Full staged 200-case comparative evaluation reports coverage and accuracy plus cost/effort/revision/replay/security/ablations/intervals.
- [ ] `V2-LK18-PRIOR-ART` Evidence-based prior-art register clearly separates known algorithms, SUTRA implementation/integration and any defensible novelty.
- [x] `V2-LK19-TRUST-BOUNDARY` Integrated injection, poison, Unicode, overflow, exhaustion, stale/replay/credential, disclosure and cross-user adversaries pass without automatic external action.
- [ ] `V2-LK20-REPOSITORY-ISOLATION` Active repository/contributor entry points are SUTRA-only with clean SUTRA builds, legacy compatibility evidence and no unintended live-route cutover.
- [ ] `V2-LK21-FOUNDATION-QUEUE` All still-applicable V2 foundation obligations below are completed, explicitly deferred with rationale, or externally blocked.

---

# D. Remaining foundation/research phases

The two strong scoped foundation results `V2-P05-STORE` and `V2-P06-MODEL` are historical completed foundations and are not repeated here. The following remain open in whole or in part.

- [x] `V2-P00-REPRO` Reproducible clean builds, locked toolchain identities and documented hash differences.
- [ ] `V2-P00-EVIDENCE` Machine validator ensures promoted evidence is exact-source/job/artifact bound and failure history is append-only.
- [x] `V2-P01-THREAT` Complete principals/trust-boundary/capability/threat-to-test map for the integrated V2 product.
- [x] `V2-P02-RUNTIME` Verify host-owned closed admission, origin/nesting/cancellation and hard run budgets end-to-end.
- [x] `V2-P03-TAINT` Preserve typed untrusted provenance and prevent untrusted text/data from becoming authority.
- [x] `V2-P04-CONSENT` Bind exact operation/destination/lifetime/disclosure to revocable approval.
- [x] `V2-P05-RECOVERY` Complete durable recovery with unknown outcomes and bounded contacts.
- [x] `V2-P05-ROLLBACK` Complete rollback/equivocation protection relative to independently retained state.
- [x] `V2-P06-REFINE` Complete verified refinement between implementation traces and bounded formal model.
- [x] `V2-P07-WASM` Verify exact WASM build/resource profile and independent execution boundary.
- [ ] `V2-P08-CAUSAL` Add explicitly scoped causal assumptions/profiles without turning deterministic proof into causal validity.
- [x] `V2-P09-IR` Complete stable intermediate representation across supported semantic and execution pathways.
- [ ] `V2-P10-LEAN` Complete only the machine-checked proofs that materially reduce product risk; record scope and assumptions.
- [x] `V2-P11-UNCERTAINTY` Complete supported uncertainty/statistical semantics and independent parity.
- [ ] `V2-P12-ECON` Complete source/decision economics beyond synthetic fixed costs.
- [ ] `V2-P13-INTEROP` Verify independent peer/publisher interoperability under current V2 contracts.
- [x] `V2-P14-BUDGET` Complete provider/global budget accounting including unknown charges and concurrent calls.
- [ ] `V2-P14-BYOK-UX` Complete safe operator BYOM/BYOK UX after taint/consent/budget gates; real use requires explicit authorization.
- [ ] `V2-P16-LEARN` Adapt inherited learner/evidence capabilities to the living-investigation product where still useful.
- [x] `V2-P17-OBSERVE` Complete authentic observatory/evidence capture without confusing observation with authority.
- [ ] `V2-P18-KIT` Publish/verify V2 independent-consumer/Open-Kit contract only after the integrated contract stabilizes.
- [x] `V2-P19-PERF` Measure integrated performance, scaling and resource ceilings rather than component microbenchmarks only.
- [ ] `V2-P20-BENCH` Complete end-to-end comparative benchmark gate.
- [ ] `V2-P21-RESEARCH` Complete prior-art and research-limit evidence needed for defensible claims.
- [ ] `V2-P15-SUPERVISE` Reopen only if product need justifies supervised/long-running behavior; otherwise keep explicitly deferred.
- [ ] `V2-P22-RELEASE` Keep deferred until product/security/evaluation/human/external gates and explicit release authorization are satisfied.

## Cross-register foundation obligations

- [x] `V2-D24-DISCLOSURE-FRONTIER` Finish exact browser/independent verification of exposure-constrained acquisition and preserve “budget infeasible” versus “insufficient information”.
- [x] `V2-RUNTIME-02` Reconcile remaining runtime recovery/idempotency obligations into the V2 foundation gates.
- [x] `V2-RUNTIME-03` Reconcile remaining runtime consent/action-authority obligations into the integrated contract.
- [ ] `V2-F11b` Resolve remaining portable/external witness obligation or explicitly supersede it with a stronger current V2 mechanism and evidence.
- [ ] `V2-F12d` Resolve remaining WASM/formal integration obligation or explicitly supersede it with current bounded verification evidence.

---

## D1. Standalone optional web access (after foundation; no core gate dependency)

Web access is a standalone optional future capability, disabled and unregistered by default. No dependency from the core reasoning, evidence acquisition, knowledge compiler, investigation workspace or execution pipeline; no existing completion gate depends on it. Reuse security primitives in one direction only. Future integration requires a separate architectural decision. No live providers, paid calls or external deployment without explicit authorization. See [WEB-ACCESS.md](WEB-ACCESS.md). Priorities are local to this module.

- [x] `V2-WEB-001` **P0** — Build isolated disabled-by-default credentialless HTTPS admission and bounded transport: exact disclosure authorization, DNS/IP pinning, per-hop re-admission, robots policy, cancellation, byte/contact/deadline budgets and deterministic refusal/no-contact fixtures.
- [x] `V2-WEB-002` **P1** — Implement standalone bounded web_search/web_read with configured provider routing, accurate intent/status, deterministic ranking, inert extraction and typed untrusted snapshots with raw/extracted digests.
- [x] `V2-WEB-003` **P1** — Verify standalone interface and compatibility: explicit construction, disabled/unregistered defaults, no reverse dependencies or changes to core behavior; existing security primitive consumers retain their contracts.
- [x] `V2-WEB-004` **P1** — Verify isolated security, correctness and regression at exact revision with hostile deterministic fixtures, cancellation, resource/concurrency limits, offline snapshot integrity and foundation non-regression; no live provider claim.

# E. External/user-owned blockers — never simulate

- [!] `V2-EXT-001` Consenting human reviewers for usability/semantic-review evidence.
- [!] `V2-EXT-002` Actual physical mobile devices and human screen-reader/assistive-technology acceptance.
- [!] `V2-EXT-003` Operator-authorized real provider credentials/model choice and explicit spend ceiling for live interoperability/benchmarking.
- [!] `V2-EXT-004` Independently operated public HTTPS peer/publisher where required by interoperability acceptance.
- [!] `V2-EXT-005` Rights/factual/source-owner approval for any material that requires it.
- [!] `V2-EXT-006` Public deployment, DNS/domain, release/promotion or submission authorization.

External blockers do **not** stop independent engineering that does not depend on them.

---

# F. Default execution order for “continue with SUTRA”

Unless exact remote reconciliation shows a dependency change, execute in this order:

1. `V2-N001` #52 exact CI.
2. `V2-N002` #54 exact CI.
3. `V2-N003` #58 browser/accessibility CI.
4. `V2-N004` #61 current combined validation.
5. `V2-N005` confirm manifest-bound evidence; `V2-N006`–`V2-N012` normalize branches/registers and prepare reviewed integration.
6. Integrate `#52 history + #53 semantic review → #58 workspace`.
7. Integrate #57 trust boundaries and #51 operator/model approval around that path.
8. Integrate #56 counterfactual challenge and #54 acquisition into the same investigation.
9. Expand #55 statistical/semantic independent verification.
10. Exercise #59 complete specialist journeys.
11. Advance #60 to end-to-end natural-language and full staged benchmarking.
12. Close the 21 Living Knowledge gates and remaining foundations only when their acceptance is genuinely satisfied.
13. Develop WEB-001–004 independently when higher-priority foundation work permits; never make web access a foundation gate.

Do not choose a former SUTRA1 pending task merely because it once had a lower numeric phase or appeared in an old `next_task` queue.

---

# G. Checkpoint rule

For every material task:

**inspect → implement → adversarially challenge → verify exact source → update this checklist + machine registers + session/decision evidence → commit → re-read remote → continue**

A continuation session should keep executing dependency-ready items while safe and authorized work remains. Stop dependent work only for a genuine external/user-owned input, safety issue or explicit user instruction.


## 2026-11-27 — pre-release reconciliation evidence

See [pre-release checkpoint](DEVPOST-PRE-RELEASE.md#2026-11-27--incremental-integration-checkpoint) and [machine-readable inventory](release-integration-inventory.json). V2-ORCH-002 has exact integration CI at `02a2367e4ab1b05a768ae0738cc5d175e80fb5bb` (13/13 workflows successful); preserve host-declared versus verified capability distinction. V2-HIST-010 receives partial #63 recovery hardening at `12478b8824345c483ba96536dd452e412a027bea`; earlier completed evidence is not a substitute for new exact-revision verification. Lost-ack filesystem/browser regression is included in the next candidate; full #63 branch reconciliation remains open under REL-B03. Existing task states are retained deliberately until their complete acceptance evidence is reviewed. No external release authority granted.

- Pre-release integration candidate: REL-R06 exact source handoff and REL-C02/C03/C04/C07 published browser planner/critic graph are tracked in DEVPOST-PRE-RELEASE.md; these remain open until their complete acceptance evidence is available. No live provider or public conformance claim.


## 2026-11-29 — exact-head completion reconciliation

Reconciled against integration head `8168fd2a4261343d2c0d59a8fbe350b35d850784` after all 16 exact-head workflows completed successfully. Promotions above are limited to gates whose stated engineering acceptance is now evidenced at that head; human, physical-device, independently operated public-service, real-provider/spend, specialist-applicability, prior-art and production-release requirements remain open.

Evidence anchors:
- Knowledge kernel run `46239941004`: semantic induction/IR/pathways, controlled reconstruction, external human ambiguity evidence, semantic/counterfactual/world-grid replay, staged 40/40/40/30/30/20 development suites, 200-case development ledger, statistical replay, integrated performance, threat regressions, process-kill revision evidence, Go race/authority/rollback traces and independent refinement all passed.
- Autonomous research run `46239941011`: PostgreSQL 16 contention, separate-process invocation fencing, SIGKILL unresolved-outcome retention, cross-principal isolation, encrypted recovery/key migration, five-scope operation authority, and restricted PDF sandbox all passed.
- Workspace browser run `46239940858`: full browser journey/recovery, browser-owned research orchestration, signed observations, document-injection and cross-peer isolation, portable histories, neutral consumer, accessibility and performance passed.
- The separately frozen statistical benchmark at the same head contains 200 matched cases and an independent Python replay. It is synthetic development evidence, not a substitute for independently annotated real/expert/held-out evaluation.
- `V2-SEM-007` remains open intentionally: current semantic review priority is diagnostic-only and does not yet enforce a material-outcome clarification policy.
- Specialist-domain/human evaluation and full comparative benchmark gates remain open where their acceptance requires qualified source review, human effort/error measurement, real provider baselines or external reviewers.

## 2026-11-29 — source-bound register correction (PR #72)

The previous reconciliation changed markers without corresponding `progress.json` evidence receipts. Exact historical workflow/job evidence restores eight scoped entries; 37 other unbound completion markers return to open pending item-specific reconciliation. Historical candidate evidence and both failed CI attempts remain recorded. This correction changes candidate bookkeeping, not canonical main or implementation history. No broad gate is promoted from a generic green CI run.

## 2026-11-29 — twenty-gate exact acceptance batch (PR #72)

All eight triggered workflows succeeded at implementation source `2df59e53cc6edfdc27a66b93e80b5699dde61b59`; the twenty checked items have 35 individual job/step-linked receipts in [progress.json](progress.json). See [knowledge](https://github.com/aprashnasuraj2-dev/videoj/actions/runs/46245735569/job/141292336600) and [browser](https://github.com/aprashnasuraj2-dev/videoj/actions/runs/46245735569/job/141292336334). The batch includes prior implementation awaiting item-specific acceptance and new intent, source-passage review, adaptive clarification and exact named-step hardening. Earlier SEM-007 diagnostic-only limitation is superseded for bounded supplied-candidate material planning only.

**Candidate counts:** 77 → 97 checked; 88 → 68 open including active; 10 external blockers unchanged. ORCH-003 and all four optional web items remain open. Qualified human/expert evaluation, live provider measurement, production-wide security, broad comparative benchmarks, external interoperability and release gates retain separate requirements. No canonical main or deployment promotion.

## 2026-11-29 — concurrent integration reconciliation (PR #73)

Retained the checked markers and receipt history from integration `02402b90c9375a913115a2fdf178c2eaf8da4c29` and the prior candidate `9b07713ffde2d79f3ec768d94f62a5284b57bb3d` without overwriting either branch. 23 checked IDs were present only upstream; these are inherited status markers, not new acceptance work by this sprint. Combined candidate: 120 checked, 45 open/active, 10 external blockers. Exact combined CI remains required. No release promotion.


## 2026-11-29 — latest-base closure reconciliation

Successor branch `sutra/v2-phase2-closure-reconciled-20261129` is based on latest integration `90a7a34ed6f3d2f77be6bf26057b071ff0413b90`. It preserves the exact-source `V2-ORCH-003` acceptance at `71ab53b634ced6ac09398fd0c0f96b3dc642108f` and the later PR #74 semantic/domain/evaluation implementation history. The successor also repairs the divergent PostgreSQL dispatch schema by combining principal scoping with cost accounting. No new `[x]` credit is granted for successor-only code until its exact head executes required workflows. Canonical main and production remain unchanged.
