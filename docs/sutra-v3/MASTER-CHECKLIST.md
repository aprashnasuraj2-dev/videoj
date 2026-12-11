# SUTRA Consumer Rebuild — execution authority
2026-12-11 | Target release freeze 2027-01-09 | Competition deadline 2027-01-11 21:30 IST (verify official rules before release).
This replaces the V2/Pivot product plan for new work, not historical evidence. No claimed judging score; 98+/100 is an aspirational target. Preserve packages/sutra-runtime, sutra-knowledge, sutra-consent and public SDK contracts. Full frontend replacement is mandatory. No previous frontend logic may enter the new deployment, including controllers, CSS, navigation, offline shell or legacy service worker. Only shared non-UI packages and public SDK/protocol contracts survive. Retire legacy source after dependency reconciliation; Git history is the archive. See IMMERSIVE-UI.md. Work in feat/sutra-consumer-rebuild; do not merge or deploy until gates pass.
## Product contract
Three explicit, isolated modes: Public AI (publisher-owned approved free-tier keys server-side; default when healthy), BYOK (visitor chooses provider/model, session-only key), No provider (deterministic calculation/comparison and evidence replay, no inference or provider traffic). One composer, visible result, visible failure, cancel, accessible live multi-agent view. No mock presented as live. No-provider mode never silently switches. Public mode must not charge a user or send them to signup to complete the judge path. Never claim free availability without evidence; quotas and terms can change.
## P0 migration / recovery (Dec 11–14)
- [ ] MIG-01 Pin pre-rebuild Git revision and reproduce blank-input defect on exact current production build (record browser console/network sanitized).
- [ ] MIG-02 Replace active HTML, CSS and JS entry; verify no legacy DOM imports, obsolete routes or double submit handlers. Retire old frontend source only after inventory of dependencies and historical tests.
- [ ] MIG-03 Reconcile Vite build identity, build guard, release inventory, service worker/cache migration, legacy browser CI and accessibility; clean build and rollback tested.
- [ ] MIG-04 Every accepted submission enters running/success/partial/error/cancelled; rejected input gets inline help; Enter/touch/keyboard; no swallowed promises; stale runs fenced by run ID; first acknowledgement <200ms target.
- [ ] MIG-05 Production URLs, manifest, runtime, SDK, CORS, headers and exact revision match; no HTML fallback masquerading as JSON.
- [ ] MIG-06 Dedicated clean frontend deployment preview on new origin/project; separate release inventory and build identity, no legacy UI/public shell/service worker, verified cache isolation and rollback. Production cutover only after release gates.
- [ ] MIG-07 Delete retired UI/controller/CSS source and obsolete tests from active tree after import audit and replacement CI. Build rejects any legacy frontend module. Inspect all copied public assets too.
## Provider gateway / llmwork port (Dec 11–21)
- [ ] INF-01 Inventory actual configured publisher providers and per-project limits, verify terms allow public app access. Initial candidates OpenRouter, Groq, Google Gemini, NVIDIA, Cerebras; not claims of available free capacity. Add others only after qualification.
- [ ] INF-02 Server-side secret bindings only; admin provisions/rotates/revokes keys outside public app. No keys in JS bundle, Git, logs, network metadata, model prompts, URLs, receipts or local storage.
- [ ] INF-03 Port bounded catalog normalization from llmwork model-discovery.ts: supported envelope aliases, ID dedup, context/capability hints, strict pricing, model modality; cap bytes, records, time; no arbitrary server URL.
- [ ] INF-04 Discovery per registered provider/key scope via documented official model-list endpoints; normalize native Gemini and OpenAI-compatible shapes; keep discovered vs operator-approved vs live-verified separate, TTL and stale state; explicit tombstones.
- [ ] INF-05 Free-only publisher admission: documented account free tier and verified model pricing/limits; missing, ambiguous, negative, nonzero or expired pricing fails closed; unknown is never free; account-level spending caps and opt-out; no auto-upgrade paid models.
- [ ] INF-06 Capability qualification: chat, native tools, JSON, SSE, context/output, usage; catalog claims not verified until bounded smoke tests; no paid probes.
- [ ] INF-07 Adapt llmwork scoring presets (reliability/speed/quality), key-scoped failures, latency, headroom and cooldown; no random exploration on judge route; rank only eligible models, stable ties; exact requested model honored or explicit refusal.
- [ ] INF-08 Health per provider/model/credential scope; health state unknown/ready/degraded/cooldown/disabled; single-flight probes, bounded background refresh only on supported deployment; no secret IDs exposed publicly.
- [ ] INF-09 Quota: respect Retry-After, RPM/TPM/RPD and provider/account shared limits; atomic server-side reservations, release unused where proven, unknown usage conservative; do not rotate credentials to bypass shared quotas; hard global and session spend ceiling.
- [ ] INF-10 Bounded fallback before first visible output only; classify auth/payment/quota/transport/model retirement; terminal errors no retry; cancellation and overall deadline including queue; no duplicate side effects, no mid-stream silent splice.
- [ ] INF-11 Same-origin gateway: typed status/model list/completion contract; reuse existing SSE client, normalize native provider responses and tool calls; expose actual served provider/model separately from requested logical route. No arbitrary forwarding, public admin or unrestricted proxy.
- [ ] INF-12 Enforce public abuse controls, per-client/session/global limits, maximum body/tokens/tool calls, fixed endpoint allowlist, redaction, privacy disclosure; public quota exhaustion offers explicit switch to local/BYOK.
- [ ] INF-13 BYOK direct HTTPS to explicit provider endpoint (no secret to publisher/peer); browser CORS error clear; in-memory revoke on switch/end; model discovery requires explicit user action and exact destination; paid usage warning; no publisher credential fallback.
- [ ] INF-14 Provider picker: automatic/reliable/fastest/quality/manual, role-specific requirements, model metadata with observed latency/date and eligibility reason; prevent selecting unqualified routes.
- [ ] INF-15 Multi-model per-agent routing: maintain approved route set, pin identity per call, preserve Neuro SAN tool semantics, record actual model for each node; do not mislabel logical route as model; revise runtime contract with compatibility tests before enabling.
- [ ] INF-16 Verify each configured provider with real bounded chat and tool/SSE samples; simulate 401/402/403/404/429/5xx, empty/malformed/partial stream, disconnect, timeout, all exhausted; 100% expected failure semantics, record no secrets.
- [ ] INF-17 Load and contention test with mock quota, then authorized small real smoke; publish honest capacity and provider status; no promise of unlimited free access.
- [ ] INF-18 Vendor only reviewed reusable source or clean adaptations with MIT attribution and exact commit; reject desktop Electron, SQLite migration coupling, premium-only catalog, login automation, credential extraction and arbitrary relay behavior. See LLMWORK-PORT.md.
## Consumer UI and workflows (Dec 15–21)
- [ ] UX-01 Fresh responsive homepage: one input, three execution modes, example actions, keyboard/mobile; no old jargon above fold.
- [ ] UX-02 Default public route status, accessible BYOK settings, no-provider mode and explicit mode transitions; never show blank result.
- [ ] UX-03 Live HUD from real runtime events: agent/tool status, elapsed time, calls, provider/model, evidence counts, budget; reduced motion and textual equivalent; deterministic/scripted/live distinct.
- [ ] UX-04 Answer cards: sources, assumptions, confidence limits, edit inputs, alternative explanations, clear uncertainty; safe text rendering; no untrusted HTML.
- [ ] UX-05 Compare: input alternatives, one-time/recurring/discount/renewal cost, normalize units, adjustable weights, explain tradeoffs; missing inputs not zeros.
- [ ] UX-06 Calculate: exact decimal/rational math, bounded expressions and domains; reject division by zero, overflow, invalid units; no eval.
- [ ] UX-07 Verify: user-provided claim/evidence, source provenance, contradiction and missing-data handling, replay; never equate digest with truth.
- [ ] UX-08 Supported CSV and scenario analysis, explicit schema and size limit; optional later document/learning features only if P0 done.
- [ ] UX-09 No-provider router: supported natural-language grammar and editable structured forms, useful unsupported-input guidance; offline workflow after initial asset load; zero provider requests proven.
- [ ] UX-10 Living answers: edit assumptions, recompute affected nodes, preserve parent/child and replay export; tie UI to canonical Core rather than duplicate numerical engine.
- [ ] UX-11 Accessibility (WCAG-oriented checks), keyboard, touch, responsive 360/768/1440; no critical axe violations; real human screen-reader checks.
- [ ] UX-12 Iconic agent constellation with real role states, observed handoff edges and accessible reduced-motion behavior; distinguish inactive nodes from completed ones; event-backed counters and elapsed time.
- [ ] UX-13 Agent work conversation: actual handoffs, tool actions, approved user-facing specialist summaries, observed provider/model and completion/failure; no fabricated dialogue, raw prompts, private reasoning or credentials.
- [ ] UX-14 Immersive answer-first workspace with streaming, progressive evidence cards, responsive decision canvas and interactive revisions; no decorative loading that masks failures.
## Open agentic web (Dec 22–27)
- [ ] WEB-01 Pin official competition spec, map normative requirements and exceptions; qualify actual browser runtime/agent delegation, streaming and site actions.
- [ ] WEB-02 Inspect a user-approved public manifest URL with bounded credentialless fetch; display graph and capabilities, no automatic contact.
- [ ] WEB-03 Approved peer execution in caller browser via existing runtime, strict schemas, budgets and exact origin; read-only by default; no arbitrary code or remote authority.
- [ ] WEB-04 Cross-origin evidence admission and local deterministic revision; reject wrong digest, stale pins, denied consent, cancellation; prove independent replay.
- [ ] WEB-05 Independent peer integrations (target 3, disclose if unavailable); same-owner reference peer not counted.
- [ ] WEB-06 Developer Studio: public SDK quickstart, manifest inspector, portable publisher starter (P1), actual external consumer test and licenses.
## Qualification (Dec 28–Jan 3)
- [ ] QA-01 Fresh build exact commit; unit and integration tests, build contracts, browser matrix across all modes and unsupported cases; retain failed evidence.
- [ ] QA-02 Credential canaries for own isolated fixture; zero disclosures; deny unapproved outbound contacts; no prompt/key persistence.
- [ ] QA-03 Fake-model test: fixed text, scripted tools, missing provider; compare local computation/proof bytes; real inference never replaced silently.
- [ ] QA-04 100 representative supported tasks, correctness/replay 100% target; report coverage, limitations, baseline and actual outcomes.
- [ ] QA-05 At least 30 consenting new human testers target; first useful result and task completion measured, report actual sample; no fabricated results.
- [ ] QA-06 Production clean browser with publisher key absent/present, provider exhausted, BYOK CORS, local-only, reconnect and rollback; exact public release evidence.
## Release (Jan 4–10)
- [ ] REL-01 Conformance gate 100% mandatory; no P0 defect; published mode claims match deployed behavior.
- [ ] REL-02 Documentation: quickstart, privacy, supported providers, actual limits, source attribution, neutral judge steps and public demo.
- [ ] REL-03 Under-two-minute entrant-narrated demo: ordinary input, actual agent calls, external agent, corrected decision, independent replay, SDK. No simulated footage passed off as live.
- [ ] REL-04 Final release hash, public URLs, asset inventory, PR review and owner-authorized deployment; rollback pinned. No premature Devpost submission.
- [ ] REL-05 Review official eligibility/rules and deadline; submit only after owner review. Freeze Jan 9–10.
## Progress protocol
Every item has stable ID. Update PROGRESS.md with date, revision, status (NOT_STARTED / IN_PROGRESS / BLOCKED / IMPLEMENTED_UNVERIFIED / VERIFIED), evidence links, exact command and outcome, next action and risk. Never mark verified from source review alone. Historical V2 test results are not evidence for new UI. P0 gates block release. First continuation: finish MIG-02/03, then INF-01–06 and runnable local vertical slice before more design.