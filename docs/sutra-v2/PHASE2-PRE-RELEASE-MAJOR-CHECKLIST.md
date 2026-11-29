# SUTRA V2 — Phase 2 acceptance and pre-release major checklist

Observed 2026-11-29. This is the compact control plane for the 25 major tasks.
It does not replace the detailed canonical checklist; it prevents already-complete
components from being repeatedly treated as open.

Status discipline:

- `[x]` = requirement has prior exact-revision executable evidence and no changed
  code in this closure branch invalidates that evidence.
- `[~]` = implementation needed for the major requirement is on PR #74, but this
  exact head has not executed because connector-originated GitHub events did not
  launch Actions. Do not promote to `[x]` until exact-head execution is observed.
- `[ ]` = material engineering scope remains.
- `[!]` = completion materially depends on human, physical-device, public-HTTPS,
  production-account or owner release authorization. Synthetic evidence cannot close it.

A component can be complete while the system requirement remains open.

| # | Major task | State | Current evidence / exact residual |
|---:|---|:---:|---|
| 1 | Durable credential authority | [~] | PR #74 composes authenticated principal generation, independent witnessed authority, exact consent intent and the five-scope durable operation authority in `host-operation-boundary.mjs`. Provider protocol, research model broker, external MCP and source MCP now expose exact pre-I/O hooks; module tests prove refusal before credential/fetch handoff, and the combined PostgreSQL+witness regression drives all four concrete adapter classes through the common boundary. Remaining before `[x]`: exact-head execution and release-host composition evidence that enabled production entrypoints instantiate this boundary rather than bypassing it. |
| 2 | Multi-tenant isolation | [~] | PR #74 principal-scopes encrypted recovery, the five-scope operation ledger and the legacy dispatch ledger; adds principal-owned durable history/cache directories; proves credential handles are vault-session capabilities; and records why run-local browser receipts/private histories are not shared tenant stores. Cross-principal tests are staged. Coordinated rollback remains #3, not an isolation claim. Exact-head PostgreSQL/knowledge execution remains required. |
| 3 | Rollback-resistant recovery | [~] | Recovery v3 binds `principalPin + authorityGeneration`; encrypted PostgreSQL AAD includes generation; combined test rotates an independent witness and proves stale generation recovery refusal. Exact-head PostgreSQL execution remains required. |
| 4 | Unified operation lifecycle | [~] | The common lifecycle now supports explicit adapter dispatch: local validation can end as `refused`, durable state becomes `running` only immediately before network I/O, and post-dispatch failures remain `outcome_unknown`; successful observed effects settle `verified_complete`. Provider, research-model, MCP and source-RPC hooks are covered locally and in the combined PostgreSQL+witness trace, including cross-adapter no-fallback after unknown. Remaining: exact-head execution plus browser/Event Horizon presentation of the same common status for every enabled host path. |
| 5 | Credential lifetime and deletion | [x] | Canonical `V2-SEC-002` and `V2-SEC-010` are accepted: bounded credential generation/lifetime/revocation plus explicit secure-deletion limits without false remote-deletion claims. PR #74 only strengthens generation coupling. |
| 6 | Integrated security regression | [~] | Canonical `V2-SEC-011` is checked, but its reconciliation record lost exact job lineage. PR #74 now stages one stronger PostgreSQL + independently signed witness adversarial trace spanning authenticated principal generation, exact consent, concrete provider/research/MCP/source adapters, pre-I/O refusal, post-I/O unknown, cross-adapter no-fallback, typed resource governance and generation-bound persistent recovery. Exact-head execution is required to repair the evidence lineage; no new completion credit is taken from unexecuted tests. |
| 7 | Natural-language semantic induction | [x] | `V2-SEM-001..009` are accepted. Reviewed intent IR, unseen-question induction, controlled-language round-trip and semantic-world/counterfactual machinery already exist; do not rebuild this stream. |
| 8 | Advanced ambiguity resolution | [x] | Accepted semantic pathway covers denominator, timeframe, scope/qualifier review, negation/modality and consequence-directed clarification. Human review-time measurement remains a separate UX/evaluation gate, not a semantic implementation blocker. |
| 9 | Autonomous research planner | [x] | `packages/sutra-research` exact revision `995d69ed...` passed its whole `node --test test/*.test.mjs` suite in Actions run 46250899754, job 141308671169. Planner decomposes objectives/questions, ranks evidence gaps/counterevidence, enforces bounded priorities and stopping. |
| 10 | Recursive evidence discovery | [x] | Same exact research-package run verifies bounded frontier/link traversal, depth/contact limits, acquisition identity and counterevidence handling. Recursive discovery is authorization- and budget-bounded rather than an unrestricted crawler. |
| 11 | Multi-agent collaboration | [~] | PR #74 adds host-owned deterministic specialist composition and executes the selected exact approved routes through the existing council scheduler: structured analysis artifacts → dedicated challenge → synthesis, with exact ancestry and `decisionAuthority:'NONE'`. Route handles/provider identity never enter shared artifacts. Exact-head knowledge execution remains required. |
| 12 | Advanced knowledge synthesis | [x] | Exact research-package run 46250899754/141308671169 covers evidence packets, claim review, disagreement withholding, numeric/semantic conflict reconciliation and source identity. It does not convert unresolved conflict into false consensus. |
| 13 | Production-grade Obscura integration | [~] | PR #74 adds a separate production-only renderer requiring a runtime binary SHA match and executing the pinned Rust binary inside a dedicated Linux network namespace + Bubblewrap + `prlimit`. The namespace has no default route; iptables permits only a host-veth SUTRA CONNECT proxy, which exact-host allowlists, pins one public DNS address, refuses mixed/private DNS and unlisted redirect/subresource hosts, and meters tunnel bytes. A dedicated CI job builds upstream `efe1c959…` and exercises it against a runner-local HTTPS fixture while collecting CPU/RSS/network evidence. Exact-head execution remains required before `[x]`; isolation does not establish page/source trust. |
| 14 | Document intelligence | [~] | Prior exact Linux Bubblewrap/Poppler isolation passed at 995d. PR #74 adds explicitly consented bounded Tesseract OCR, native/OCR word rectangles, verifiable spans, coordinate-backed table candidates, no silent OCR truncation above the fixed ceiling, and an actual Ubuntu Poppler+Tesseract sandbox probe/table fixture. Exact-head PDF-sandbox execution remains required; table semantics remain explicitly unverified. |
| 15 | Persistent knowledge evolution | [~] | The existing Chromium journey already performs retained-baseline replay, exact source correction, selective binding invalidation, impact/reuse reporting, source withdrawal, missing-input recovery, pinned export and fresh-tab recovery replay in one continuous user workflow. PR #74 additionally binds durable recovery to principal authority generation. Exact-head browser + recovery execution is required before `[x]`. |
| 16 | Unified resource governance | [~] | PR #74 adds `resource-governance.mjs` and wires it into the authenticated host-operation boundary. Inference calls/input/output/cost, research searches/documents/download/cost and disclosure bytes/fields/classes remain separate snapshots with no aggregate score. Denied consent reserves nothing; partial pre-effect failure releases active inference capacity but preserves conservative non-refundable charges; contacted unknown remains unknown. Unit and combined PostgreSQL/witness regressions are wired to CI; exact-head execution remains required. |
| 17 | Statistical and causal reasoning | [~] | Statistical profiles are accepted. Existing `causal-assumption-review.js` explicitly models consistency, exchangeability, positivity, interference, temporal ordering, measurement, missingness and transportability with `causalAuthority:'NONE'`. PR #74 adds dedicated adversarial tests; exact-head knowledge execution pending. |
| 18 | Independent verification | [~] | PR #74 now exports complete frozen finance and engineering public-source investigation journeys and replays them in an independent Python implementation that recomputes byte pins, source spans, the closed arithmetic/constraint DAG, reported conditional outcomes, revision parentage and source-withdrawal effects. It explicitly grants no source-authenticity or professional-judgment authority. Exact-head execution remains required; qualified factual/source review is still a separate specialist-evaluation gate. |
| 19 | Procedural orbital universe | [~] | Event Horizon already projects actual runtime dependencies with arbitrary participant identities and tested 0/1/2/6/10/12/32/64-participant cases, deterministic/incremental layouts, run isolation, large-graph fallback and no fictional fixed-role substitution. The 100-gate enhancement register remains a finer-grained polish queue; this major capability now needs exact-head browser/runtime execution and evidence promotion rather than a topology rewrite. |
| 20 | Adaptive investigation workspace | [~] | The built Event Horizon workspace already has objective intake, domain lenses, capability composition, lazy/suspendable views, shared selection/navigation, notebook, proof/archive/scenario/network tools and mission-dock state, with 390px browser coverage. Remaining work is exact-head integrated execution plus residual cross-view/recovery polish; human physical-device/AT acceptance stays tracked separately under #23. |
| 21 | Open agentic-web explorer | [~] | PR #74 adds a consent-aware external-network lifecycle over the existing bounded peer runtime: publisher catalog discovery, exact network inspection, opaque inspection capability, offline local composition, and one-shot invocation. Invocation reconsents and re-fetches manifest/graph under the exact SHA-256 pins retained at inspection; changed publisher bytes fail before compilation/execution. Forged inspection copies, uninspected peers and automatic retries are refused. Scope is compatible data-only Profile 0.3 networks; arbitrary executable plugins, unrestricted proxying and MCP authority remain outside this peer path. Exact-head regression and independent public peer interoperability remain before `[x]`. |
| 22 | Live execution visualization | [~] | Event Horizon consumes retained runtime journals and actual task/consultation/provider events, preserves dependencies and artifacts, projects cancellation/post-dispatch uncertainty as `outcome_unknown`, supports historical prefix replay and run archives, and keeps one slot's response from masking another slot's unknown result. Exact-head synchronization and all-host-path regression remain before `[x]`. |
| 23 | Mobile and rendering efficiency | [!] | Automated narrow-screen/reflow/reduced-motion/performance candidates exist. Completion still requires physical mobile and assistive-technology/human acceptance; CI emulation cannot substitute for that evidence. |
| 24 | Comparative evaluation framework | [~] | PR #74 adds a strict release crosswalk over the existing staged 200-case development ledger. Structural acceptance requires exactly 40 semantic / 40 assumption / 40 revision / 30 ancestry / 30 acquisition / 20 replay cases and all seven required arms; every arm must cover every case and report abstention/error plus per-case calls, tokens, latency, cost and review time. Live-model arms reject `scripted` as a substitute, split/provenance/annotation classes remain separate, and paired SUTRA-vs-baseline cells are emitted without pooling unlike resource units. The crosswalk deliberately reports `EVIDENCE_INCOMPLETE` for the current developer-only corpus. Independently annotated/public/expert held-out cases, authorized live model/tool/debate runs, actual metering and human review effort remain before `[x]`. |
| 25 | Production infrastructure | [!] | Static/Cloudflare architecture, ingress tests, rollback concepts, observability/cost controls and dry-run evidence exist. Production deployment, DNS/public HTTPS, live quota/billing proof, repository protection and promotion/rollback rehearsal remain release-blocking and require owner/account authorization. |

## Current closure branch

Draft PR #74: `sutra/v2-phase2-closure-20261129`.

New closure work on this branch includes:

- generation-bound recovery v3 with legacy v1/v2 compatibility;
- authenticated PostgreSQL recovery generation injection and AAD binding;
- immediate sticky unknown transition in the existing five-scope operation authority;
- common authenticated + witnessed + consent-bound host operation lifecycle;
- typed unified resource governance integrated at that host boundary without cross-unit conversion;
- combined Phase-2 adversarial PostgreSQL regression with independent witness process;
- causal-assumption profile adversarial tests;
- independent whole-investigation finance/engineering replay across byte pins, spans, DAG outcomes and withdrawal revision;
- Event Horizon F08 dynamic recovery tamper/plan/dependency/bound tests;
- J03 browser credential canary across DOM, URL, browser storage, logs, receipts and unrelated contact metadata;
- E09 explicit caller/peer ancestry and authorization evidence;
- E11 explicit two-source graph provenance, neutral-name assertion and unchanged neutral-consumer frontend digest.

## Immediate promotion rule

Do not change PR #74 candidate rows from `[~]` to `[x]` until an exact-head run
executes the affected Node, PostgreSQL and browser suites. The current absence of an
Actions run is an evidence-transport blocker, not a passing test and not a failing test.
