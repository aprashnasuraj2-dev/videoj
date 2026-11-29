# Event Horizon implementation journal

2026-11-28 — baseline 24fe8a16e5a28db410d0c56cfbc36998e245526d. First incremental frontend slice. No release authority or expanded runtime limits.

## Inventory and migration decisions (EH-A01 initial evidence)

| Existing code | Migration decision |
|---|---|
| orbit.js ROLE, STATIONS, numeric selected/selectedStation, reviewStations, avatar array, fixed rehearsal steps, frame, record, inspector | Preserve in explicit Ring map / swarm / legacy deterministic review. New default Adaptive universe uses independent stable-key read-only projection. |
| research-activity.js roles, agentRoles, stations, parentRole | Legacy map remains compatible; new host projection uses reported operation metadata rather than fabricated agent edges; browser projection uses recorded span IDs and ancestry. |
| orbit.js initialize/setMode/popstate/Explore | Default universe uses existing research/council/review forms, navigation and objective focus. Explicit Ring map remains available; debugger fixture unchanged. |
| execution-channel.js and packages/sutra-runtime/execution-events.js | Existing module-owned validated journal feeds actual task manifests. Do not accept custom DOM event telemetry. |
| investigation-role-review.js ROLE_REVIEW_TASKS/HYBRID_REVIEW_TASKS, checkpoint and recovery | Preserve exact profile and archive semantics. No runtime rewrite. |
| master.js, reviewed-workspace.js, agent-studio.js, operator-model-console.js | Unchanged controller and consent paths. |
| master.cjs | Explicitly enter legacy Ring map for original rehearsal assertions. Keep old assertions; add separate default-mode browser tests. |
| frame-driver.js | New static SVG needs no frame loop. Legacy frame driver retained. |

## Implementation slice

- New event-horizon/projection.js: task manifest, arbitrary IDs, actor/task separation, bounded browser invocation ancestry, host operations and evidence, unknown terminal outcomes and session isolation.
- New layout.js: deterministic adaptive layouts, stable visual identity, bounded list fallback.
- New workspace.js/CSS: read-only run selector, topology, filter, participant/operation list, inspectors, counts, timeline, responsive observatory shell.
- Existing orchestration and consent remain authoritative. This is not dynamic capability composition, independent verification or proof of arbitrary publisher compatibility.
- Existing six-role view remains explicitly selectable; research forms remain available in the new default mode. Browser invocations are not falsely counted as distinct agent instances; host roles are not agent identities.
- New unit and actual browser tests wired into workspace CI. V8 precommit pure-module smoke: 45 assertions passed. Node/Chromium exact-head CI pending. No gate formally accepted before relevant exact-head acceptance, and no 20,000-line claim.

Next: verify actual CI; expand legacy inventory, active-run selection semantics, browser trace contract, event burst batching, accessibility and real browser multi-agent fixtures. Then scope EH-A01/A02/A03/A04/A05 closure based on observed evidence.

## Second slice — direct computation and knowledge workspace
- First slice exact-head workspace run 46128111610, job 140927118752: unit suite, canonical build, four-width Chromium adaptive/default and legacy test, existing full browser journey, durable recovery, independent Python replay, and research bridge passed. Browser-research-orchestration failed on an existing assertion translating select_query to query rather than search. Corrected the expected operation mapping and strengthened adjacent sequence check; 10 actual contacts and per-permit checks unchanged. Later checks were skipped, not passed.
- Reparent existing objective field and primary prepare actions, preserving their real handlers and restoring the original location in legacy mode. Compact primary mast. No duplicated disclosure controls.
- Introduce actual zero-agent exact local unit conversion: 8 closed quantity kinds, integer/decimal/rational input, existing scope compiler SI factors and kernel division, same-kernel replay, exact graph/report download; operation projects as one tool, zero agent instances and zero observed invocations.
- Add knowledge inspector over existing workspace snapshot and canonical dependency graph, exact source spans, declared lineages, competing interpretations, upstream/downstream highlighting, and links to authoritative revision/export controls.
- Explicit research terminal state from existing controller; unknown dispatch outcome remains unknown. Skip expensive hidden-view rerenders. New acceptance in existing Node and Chromium suites; new head must pass. No formal gate closed yet.

## Third slice — capability proposals and Agent Atlas
- Added host-owned capability catalog and exact bounded inclusion-minimal coverage enumeration across nine reusable workflow entrypoints. User selects requirements and model/host/peer consideration. Recommendations show unresolved capability gaps, conditions, declared definitions and unknown costs; opening a route is navigation only. No model-driven composition authority or arbitrary execution is enabled.
- Added explicit same-origin Agent Atlas index and passport inspection with the existing bounded response transport, strict JSON parser and network compiler. Reads restricted to /agents manifest, links and *.network.json paths, credentialless GET, no redirects, no query/fragment or unapproved headers. Symbolic peer-link inspection resolves only local artifact data, never contacts a peer. User-supplied graph JSON can be inspected with local-only compiler, bounded 64KiB, exact digest and arbitrary valid definitions. Imported graphs are not executed or published.
- Extended frontend browser suite to actual capability recommendation navigation and real static artifact inspection. Node acceptance enumerates all 512 capability subsets, negative URL/credential checks, arbitrary ten-definition import and local-only cycle/external rejection. Exact-head CI required; no new gate accepted solely from code.

## Fourth slice — graph navigation and recorded replay
- Bounded graph filters by entity and relationship, accessible paginated roster for up to 512 retained entities, stable selection, pan/zoom/fit controls, clustered component layout, inspection of existing route/consultation phase receipts.
- Reconstruct historical journal prefixes with the original closed execution-event validator; sequence zero precedes manifest admission, invalid prefixes fail closed, return to current state is explicitly distinct. No runtime execution, restored permissions or contacts. Browser test exercises replay of actual retained deterministic review and zoom.
- Third slice CI 46128578774 passed its new unit and four-width browser gate; integrated checks still underway at authoring. Impact classification 46128578764 failed because the new machine register path was not mapped. Add one exact mapping and negative unknown-JSON test; no wildcard waiver.

## Fifth slice — real variable-owner local task workshop
- Bounded 1–12 exact conversion tasks, explicitly named logical owners, 1–4 concurrent tasks and per-owner concurrency 1. Optional typed predecessor output feeds the next computation; reject unknown dependencies, cycles, incompatible quantity kinds or units and ambiguous inputs before execution. Existing scheduler, exact kernel and same-kernel replay produce actual result artifacts and validated journal events; no model invocation or external transport.
- Explicit review then execute; editing invalidates plan and results, cancellation forwards to existing scheduler, download contains exact plan pin and admitted result receipts. Actual ten-owner browser acceptance and 1/10 owner local DAG tests added. This is not ten independent AI agents or live provider expansion. Normalize negative zero at viewport fit and preserve partial/timeout/stale run labels. Exact-head CI pending.

## Scoped verification and mobile refinement
- Third revision 45a0e122 passed the complete workspace browser workflow (46128578774 / 140928547824), including all retained screenshot, keyboard/reflow, performance, recovery, research-revision and independent Python replay steps. Artifact 15256731888 contains 12 screenshots, including 390px mobile; screenshot inspection found excessive legacy header height before the objective field. Added compact mobile layout, retained navigation, 390 × 844 first-viewport objective assertion, and latest observed run selection rather than grouping order. New exact-head browser test required.
- Fifth revision 9255a1d33d3763f9c5a1bb81f51ea94c923b10cb: workspace 46128941298 Node acceptance and canonical build passed, including actual ten-owner local DAG and chained exact computation. Browser and remaining integrated steps pending at observation. Impact classifier 46128941238 passed after exact register mapping. No deployment or inference.
- Structured and Markdown registers record 55 partial gates, not closed gates. The previous release register is unchanged. Actual implementation compare 24fe8a16…9255a1d: 5 commits, 26 files, +1432/−14 lines; includes tests/docs. 20,000-line request not reached.

## Integrated frontend continuation — 2026-11-28

- `08f821d9fcaeb321207f6fee8699999c0f452314`: 16/16 exact-head PR workflows passed. Proof workbench with exact conditional revision, replayable archives, notebook, network authoring, zero-agent objective route, scenario matrix, lazy mounting and validated execution archive are implemented. No live model or deployment claim.
- `cf311bf2d884ff9f39e4a6382b626c74418c4a80`: 16/16 PR workflows passed. Custom local network designer now supports publisher-router status preflight, frozen objective/definition/limits, exact pin approval, one-shot execution, no external capabilities, transport counters and redacted metadata. No model request during preview.
- `8732b30e4812f033942106e1b8616a1b20f3dc52`: full workspace workflow 46130912182 passed, including arbitrary named child delegation in Chromium with three injected HTTP model requests, changed-definition approval revocation, grouped navigation and searchable keyboard finder. This does not attest live upstream inference.
- `b6f02da8f96eaab54d4a4091ae179390ebfbcb20`: workspace 46131023900 passed Node/build/adaptive Chromium steps. Responsibility-first user input produces 1–10 alternative graph definitions and estimates the serial full-visit lower bound (2n−1 model requests). The eight-call limit remains; ten definitions may be exported but cannot all be visited under that cap. Full workflow pending at observation.
- `ad855eb276dca81ee1886b8cc03aeb7b1e52a8d9`: desktop side rail, compact mobile directory, persistent custom operation status and cancellation controls, and stale candidate clearing committed; integrated CI pending at observation.
- Structured register now contains scoped evidence for 72/100 gates. No gate is formally accepted, and no existing release gate is changed. Human usability/physical-device tests, live inference and public HTTPS remain unresolved. No merge, deployment, paid calls or credentials used.

## Incremental topology continuity — 2026-11-28

- Baseline 3cf5271f6346dca655149d95dc8c3e89f5cffb83; 16/16 exact-head PR workflows were green before this change. The structured register already contains 72 scoped partial gates, not 55; the older summary is stale.
- Preserve existing entity positions during additions, removals and runtime status updates; place new entities in bounded extension cells, retain accessible list fallback and provide explicit Reorganize graph. Wider layout spacing reduces label collisions. This is display-only; no authority or runtime limits change.
- When a selected entity is no longer retained, explain the reset. Relationship navigation clears all three filters when necessary. New unit tests cover continuity, bounds, list fallback and label spacing. Browser and exact-head CI must verify the changes; no formal gate closure from implementation alone. Rollback: revert this commit on the integration branch; legacy Ring map unchanged.

## Local graph revision inspection — 2026-11-28

- Retain an in-memory validated definition and SHA-256 digest, compare separately validated current draft, and show added/removed/changed/unchanged definitions, link changes, entry, order and network fields. Changed declarations do not imply reusable artifacts; the existing exact execution preview remains the authority. No raw instructions or parameters included in the diff. No automatic execution, publishing or persistence.
- Unapplied network metadata and rename edits now invalidate any staged execution preview as other editable fields do; selecting a definition explicitly discards unapplied metadata. Add unit negative controls for invalid graph and unchanged declaration. New integrated browser acceptance still required. No EH-F03/F04 formal closure. Rollback: revert this commit, retaining previous designer and old execution controls.

- Chromium regression extension: retain/diff a validated draft; unapplied metadata revokes preview with zero model requests; deliberately hold the second injected model request to verify selected entity position and pressed state survive subsequent recorded events; then complete the existing three-request fixture. No assertion is weakened. Fresh exact-head CI required.

## Publisher studio — 2026-11-28

- Author portable manifest + local-only network with exact intended origin, closed name, no allowed peers and explicit rights/attribution notice. Preview feeds the actual bounded runtime manifest/graph loader using exactly two in-memory artifact reads; no external fetch, provider call, DNS or publication. Expose digest and exact content for review, then allow separate local downloads only after explicit review checkbox. Changing draft or publisher inputs invalidates the preview and export. Unit tests compare independent SHA-256 calculations and deny unsafe IDs/origins; browser fixture checks consent and invalidation and retains zero external network requests. New gate EH-E06 remains scoped pending exact-head CI and dependent acceptance.

## Scoped verification reconciliation — 2026-11-28

- `4d5543a62b46b264b9baa48c1edb24bf30f6247f` workspace [46169586604](https://github.com/aprashnasuraj2-dev/videoj/actions/runs/46169586604) / 141054734287: Event Horizon Node suite, canonical build, adaptive Chromium acceptance and screenshot retention passed. Actual fixture held the second model response and confirmed existing entity coordinates and selection stayed stable; metadata edits disabled model execution before fresh explicit approval. Full workspace workflow still in progress at observation.
- `b6301e2afe3a91e8957c90ab843709bdf0903e9f` workspace [46169684864](https://github.com/aprashnasuraj2-dev/videoj/actions/runs/46169684864) / 141055045667: Event Horizon Node suite and canonical build passed. Publisher studio Chromium step in progress at observation; do not claim it passed before the job reports success.
- Structured register reconciled from 72 to 77/100 gates carrying partial evidence, 0 formally accepted. No release register changes, no core engineering changes, no production action. Full acceptance/dependency and human/public deployment evidence still required. Retain these exact source/run identities; latest documentation commit needs its own verification.

## Domain lenses and guided conditional proof — 2026-11-28

- Eight closed domain profiles, explicit capability staging and scope limitations; no model-generated UI or execution on navigation. Separate guided proof session walks a synthetic capacity correction from 120 to 90 against 100, retains unaffected control receipts, replays exact export locally and enables a download. Existing workbench declarations stay untouched. Node and Chromium assertions added; exact-head acceptance pending. No independent-language replay or human usability claim. Rollback: revert this commit only.

## Evidence observatory and semantic inspection — 2026-11-28

- Attach event-to-entity links only from exact recorded task/span identities; single finite CSS pulse for an observed execution start (no recurring animation, reduced-motion suppresses), distinguish terminal states, expose recorded event details and bounded inspection breadcrumbs. Count retained model, tool, search, document and peer consent records separately; no peer call or billing inference. Side-by-side competing candidates show recorded dependencies and explicit unavailable direction of evidence; no consensus or truth claim. Touch controls remain explicit. Node and actual Chromium assertions added; full acceptance remains open. Rollback: revert this commit.

## Presentation modes and lab measurements — 2026-11-28

- Add three local presentation palettes (dark observatory, scientific paper, phosphor/retro) using shared foreground/surface/focus/state tokens. Retain dark graph canvas for glyph contrast. Chromium checks nine foreground/surface contrast pairs per palette at 4.5:1 and preserves screenshots; no human WCAG certification. Named runtime region, graph region and entity group improve navigation. Extend existing cold desktop/emulated phone performance report with LCP, CLS session-window calculation and Event Timing maximum proxy plus p75 lab summary; no field INP or production measurements. No runtime changes or contacts. Exact-head evidence required.

## First-fold refinement from actual screenshots — 2026-11-28

- Inspected 1440px and 390px screenshots and the guided journey from actual Chromium artifact 15273513204 at 16788a6c. Initial desktop canvas was below fold and mobile duplicated lengthy introductory copy. Compact legacy mast and adaptive heading; keep objective/actions and original navigation intact. Empty workspace now prioritizes domain lenses and the guided proof rather than four zero counters and an unused inspector. No fictional activity; live metrics remain in nonempty runs. Correct completion marker in guided journey. Added stronger above-fold assertions, not weaker existing assertions. Fresh browser acceptance pending.

## Cold-start layout stability — 2026-11-28

- Actual prior lab report artifact 15273638057 (8d037394) recorded p75 CLS 0.9222 desktop / 0.9361 emulated phone, 398217 transferred bytes, zero idle frames and zero external requests. This is a failed CLS target, not a pass. Source inspection found legacy static debugger content is rendered before the canonical shell is injected. Add a static accessible startup status and reveal the initialized shell atomically; preserve same header geometry and all legacy controls. Capture largest layout-shift node/rect diagnostics to verify the hypothesis. No fake LCP/INP target claim or test relaxation. Fresh exact-head build and lab measurement required.

## Scoped frontend evidence reconciliation — 2026-11-28

- Domain/guided proof revision 29ea07315ebbd93c1623c941bc46dd7c1748f05e passed all 16 workflows. Workspace runs 46170661371 and 46170733607 completed successfully. First-fold revision 893ba84f63f244ef9c97f666c15a43af89c6c334 passed Node, canonical build, adaptive Chromium, independent replay and research-revision steps; full job pending at observation. Real screenshot artifacts 15273513204, 15273672281, 15273796643 inspected. Cloudflare ingress failures on 16788a6c and 893ba84f remain separately visible (first failure in local Workerd quota/lease test); no core or production changes attempted.
- 91/100 gates now carry scoped implementation observations, including the FAILED CLS target; zero formal acceptance. This is evidence coverage, not a 90% completed product. Nine or more remaining items may need public HTTPS, human reviewers, physical devices, dynamic recovery or security acceptance. No scope reduction, paid calls, deployment, or merging. Latest startup-fix executable head 677c9551bc875c481bf00c808cc53b798c5a889e needs its own fresh CI and performance results.


## Formal A/B engineering acceptance — 2026-11-29

Exact executable source `71ab53b634ced6ac09398fd0c0f96b3dc642108f` passed 16/16 PR workflows. Workspace/browser run 46253334492 / job 141316298321 passed the dedicated 24-gate Event Horizon acceptance suite before the canonical build and then completed the full Chromium path: local OCR with mobile/offline/cancellation/replacement, adaptive and explicit legacy workspace, recovery and independent replay, research bridge, browser-owned retrieval, signed observation admission, disagreement/revision/proof, document/peer isolation, portable-history replay, independent conformance, keyboard/reflow/reduced-motion and cold desktop/mobile measurements.

Accepted engineering gates: EH-A01–EH-A12 and EH-B01–EH-B12. The machine register and human-readable overlay now report 24 accepted and 76 remaining.

Key closure mechanics added at this checkpoint:
- closed capability descriptors with typed input/output ports, execution kind, constraints, publisher claims and allowed tools;
- run/definition/instance/invocation identity separation and collision/rebinding refusal;
- evidence-bearing objective requirement projection with manual admission and untrusted proposal status;
- deterministic-first routing and explicit unsupported/clarification refusal;
- capability compatibility checks across I/O, units, tools and runtime availability;
- feasible composition alternatives with distinct tool-only, specialist, multi-workflow and peer-augmented topology;
- structural feasibility estimates with capability coverage, agent/depth/model/tool/context/deadline limits and explicitly unknown cost/latency unless assumptions are supplied;
- explicit smallest-feasible selection with caller-verified independent-evidence requirement rather than URL/model-count inference;
- non-dispatching composition draft editing, exact plan pinning and a non-authoritative handoff into the existing admitted design contract;
- exact runtime-profile preservation at handoff and unchanged execution ceilings;
- 24 held-out deterministic fixture cases across direct, one-agent, multi-agent, insufficient-capability and denial families.

Counterexample retained as acceptance evidence: a ten-definition model graph is authorable/renderable, but its 19-call structural lower bound exceeds the existing eight-model-call ceiling and is refused. Renderer/editor capacity is not system execution authority.

No deployment, merge, paid model request, release approval, human usability certification, factual-validity claim or runtime-bound increase is implied by these 24 gate closures.
