# SUTRA — Master Product & Devpost Checklist

**This is the single human execution checklist for the Corrigible Knowledge Web release.**  
The legacy `CHECKLIST.md` remains a detailed machine-checked acceptance/evidence ledger until its tooling is migrated; it is not the product roadmap. Event Horizon remains a UI idea inventory. The Devpost pre-release document remains historical evidence. New implementation work is selected from this file.

State: `[ ]` open · `[~]` active · `[!]` external/user-owned blocker · `[x]` verified.

## A. Canonical baseline and repository hygiene

- [x] **M-001** Merge verified master workspace PR #66 into `main` after exact-head CI passed all 16 workflows.
- [~] **M-002** Run/inspect exact current-`main` CI after merge and retain failures if any; do not inherit green status by assumption.
- [ ] **M-003** Reconcile unique Phase-2 work from PR #75 onto the new master line; do not merge #75 while its exact-head workflows fail.
- [x] **M-004** Closed PRs #72/#73/#74 as superseded; #75/new master retains the reconciliation responsibility and branches/history remain available for provenance.
- [ ] **M-005** Audit PRs #48/#49/#63/#65/#67/#71 for unique non-integrated commits before closing; no code loss for cleanup.
- [ ] **M-006** Keep one active integration PR to `main`; child PRs may exist only for isolated experiments with explicit reconciliation.
- [ ] **M-007** Preserve historical evidence, counterexamples, failed CI and exact source pins even when old task queues are retired.

## B. Devpost Stage-One pass/fail conformance

Official sources: https://cognizant-agenticweb.devpost.com/rules and https://github.com/cognizant-ai-labs/agentic-web

- [ ] **D-001** Freeze the exact specification applicable at submission-period start and record its commit; compare against current sponsor spec and satisfy the stricter compatible subset where feasible.
- [ ] **D-002** Public website works in a current browser and matches the submission description/video.
- [ ] **D-003** Publicly accessible conforming agent-network `.json` exists with correct content type and CORS.
- [ ] **D-004** Public browser runtime loads, validates and executes the published network in JavaScript.
- [ ] **D-005** User-facing interface can interact with the agent network; no hidden CLI-only dependency for the judged core journey.
- [ ] **D-006** LLM/model configuration path is available where required by the applicable profile; preserve provider neutrality and never expose visitor credentials to peer sites.
- [ ] **D-007** Network interacts with the SUTRA website and at least one grounded capability.
- [ ] **D-008** After explicit approval, load an exact named network from a second public origin and run it in the caller browser.
- [ ] **D-009** Demonstrate second site cannot receive the caller's LLM key or change the caller's router.
- [ ] **D-010** Demonstrate private context is absent from a peer unless a named field is explicitly allowed.
- [ ] **D-011** Visible fail-closed behavior for invalid network, composition cycle, over-budget execution and denied origin.
- [ ] **D-012** Use sponsor/reference validation scripts against local build and public site; retain exact output.
- [ ] **D-013** Public judging access is free and unrestricted through the end of judging.
- [ ] **D-014** Document significant post-Nov-11 updates because SUTRA predates the challenge.
- [!] **D-015** Entrant confirms age/residence/team/representative eligibility and any organization/employee status privately.
- [ ] **D-016** Complete license/IP/third-party data/asset audit; no submission component lacks required rights.
- [ ] **D-017** Open-source community assets clearly identify licenses, upstream nsDeploy/sponsor-spec attribution and SUTRA-specific contributions.

## C. Flagship invention — Corrigible Knowledge Web

- [ ] **K-001** Define bounded `sutra-knowledge-link/v1` schema with evidence, challenge, obligation, revision and fork semantics.
- [ ] **K-002** Publish the descriptor alongside a conforming agent network without altering the normative competition network format.
- [ ] **K-003** Import a knowledge link from another origin with exact version/digest binding and explicit contact consent.
- [ ] **K-004** Reuse semantic triage to keep competing meanings separate; never silently merge compatible-looking numbers with incompatible semantics.
- [ ] **K-005** Reuse semantic witness/counterfactual engines to generate a concrete distinguishing observation when two interpretations agree accidentally.
- [ ] **K-006** Reuse source economics/frontier logic to rank missing evidence by declared decision value/cost, not generic relevance.
- [ ] **K-007** Reuse structural exposure to show shared declared lineage/duplicate bytes so ten repetitions are not presented as ten independent confirmations.
- [ ] **K-008** Reuse evidence revision transactions to propose an exact child version against a pinned parent.
- [ ] **K-009** Compute affected and unaffected downstream conclusions after a correction/withdrawal.
- [ ] **K-010** Support Knowledge Forking: preserve original and alternative interpretation histories simultaneously.
- [ ] **K-011** Export a portable reasoning package / Proof Capsule and separate trusted pin.
- [ ] **K-012** Neutral consumer independently verifies/replays deterministic content without depending on SUTRA's hosted AI.
- [ ] **K-013** Allow a compatible third site to satisfy one evidence obligation without provider-specific integration code in SUTRA.
- [ ] **K-014** Provider/model replacement must not mutate already-pinned evidence or historical conclusions.
- [ ] **K-015** Publish at least one reusable challenge/revision capability for another agentic website to call.
- [ ] **K-016** Demonstrate the same architecture in a second domain without adding domain-specific orchestration code.

## D. Existing-code leverage — no architectural restart

- [ ] **R-001** Inventory every `packages/sutra-knowledge` engine and classify: used in V1 journey / supporting / later / historical; delete nothing solely for scope reduction.
- [ ] **R-002** Reuse current runtime, consent, inference, provider, evidence and history packages through adapters; no parallel duplicate frameworks.
- [ ] **R-003** Reuse orbital workspace and current visual system; do not replace it with a generic chatbot shell.
- [ ] **R-004** Preserve offline/manual deterministic usefulness when model routes are unavailable.
- [ ] **R-005** Preserve independent Python/replay consumers wherever already implemented.
- [ ] **R-006** Preserve current security budgets, cancellation, stale-state and unknown-outcome semantics when integrating cross-site knowledge links.
- [ ] **R-007** Remove only obsolete queue/governance duplication; historical engineering evidence stays reachable in Git history or clearly marked archive docs.

## E. UI/UX — no compromise

- [ ] **U-001** First viewport explains: conclusion, evidence, unresolved issue and next action within one screen.
- [ ] **U-002** Claim nucleus + evidence orbit + assumption orbit are interactive, readable and keyboard reachable.
- [ ] **U-003** Challenge trajectory visually explains why a requested observation matters.
- [ ] **U-004** Revision shockwave shows affected vs unaffected knowledge after evidence changes.
- [ ] **U-005** Fork comparison keeps alternative interpretations visible without forcing false consensus.
- [ ] **U-006** Proof/replay details are one action away but progressively disclosed.
- [ ] **U-007** Agent/network activity shows role, origin, consent, tool/capability, state and receipts—never hidden chain-of-thought.
- [ ] **U-008** Beautiful light/dark themes plus optional retro skin; no feature is allowed to degrade legibility.
- [ ] **U-009** 320px mobile, desktop and large-screen layouts pass without horizontal overflow or hidden primary actions.
- [ ] **U-010** Full primary journey is keyboard operable with visible focus and accessible names.
- [ ] **U-011** Reduced motion, contrast, screen-reader semantics and error announcements pass automated checks and later human checks.
- [ ] **U-012** Empty/loading/error/denied/unknown states receive deliberate design, not raw exception text.
- [ ] **U-013** Default experience is objective-first; chat may support the journey but cannot become the product's main interface.
- [ ] **U-014** No debug controls, giant forms or provider configuration dominate the first-run experience.
- [ ] **U-015** Capture release screenshots only from the exact public candidate revision.

## F. Security, truth and adversarial behavior

- [ ] **S-001** Malformed/oversized/duplicate-key knowledge links fail before model or external contact.
- [ ] **S-002** Cross-origin fetches require permitted HTTPS/CORS and exact origin/network identity.
- [ ] **S-003** External source/model/peer content stays untrusted text/data; no executable instructions cross the admission boundary.
- [ ] **S-004** User approval owns contact, disclosure and writes; model output cannot self-authorize.
- [ ] **S-005** Stale parent/version/digest prevents revision publication.
- [ ] **S-006** Tampered Proof Capsule or retained pin mismatch fails visibly.
- [ ] **S-007** Shared lineage is reported as dependence/possible duplication, not empirical independence.
- [ ] **S-008** Digest/replay wording never claims source truth, authenticity or freshness beyond what is actually established.
- [ ] **S-009** Budget exhaustion, cancellation and unknown remote outcomes remain distinct states.
- [ ] **S-010** No secret/provider key appears in public graphs, traces, exports, screenshots or logs.
- [ ] **S-011** Cross-site prompt injection tests prove peer content cannot widen tools, origin permissions or private-context scope.
- [ ] **S-012** Security regression suite runs on every master candidate.

## G. Evidence that can win Stage Two

The four official judging criteria are equally weighted: Technological Implementation, Design, Potential Impact and Quality of the Idea.

- [ ] **J-001 Technology** Show real browser execution, exact cross-origin composition and reusable community artifacts—not slides or mock orchestration.
- [ ] **J-002 Technology** Freeze a held-out compatible site before SUTRA integration code; prove it can be discovered/consumed without provider-specific code.
- [ ] **J-003 Technology** Publish exact adversarial test results and limitations.
- [ ] **J-004 Design** Run five first-time users through the core journey; measure time-to-understand and completion friction.
- [ ] **J-005 Design** No feature needed for the two-minute demo requires documentation to discover.
- [ ] **J-006 Impact** Demonstrate one real audience problem: maintaining important conclusions when evidence/meaning changes.
- [ ] **J-007 Impact** Quantify revision work avoided on a dependency graph while stating assumptions; do not market theoretical savings as measured production savings.
- [ ] **J-008 Impact** Release publisher helper + neutral consumer/conformance tests for community reuse.
- [ ] **J-009 Idea** Clearly differentiate “search for information” from “search for the missing observation that distinguishes competing conclusions.”
- [ ] **J-010 Idea** Clearly differentiate “agent communication” from “portable, challengeable knowledge with accountable revision.”
- [ ] **J-011 Counterexample** Show a case where two agents agree but SUTRA finds a semantic counterexample, proving agreement is not equivalent to corroboration.
- [ ] **J-012 Counterexample** Show a correction that changes only a subset of conclusions, proving revision is dependency-aware rather than full regeneration.

## H. Public release gate — first 72 hours

- [ ] **P-001 0–12h** Exact main CI and repository reconciliation.
- [ ] **P-002 0–12h** Knowledge-link schema + two existing SUTRA investigations exported through it.
- [ ] **P-003 12–24h** Browser publish/import/challenge/fork/revise/replay vertical slice.
- [ ] **P-004 12–24h** Canonical conforming manifest/network/runtime integrated into the flagship journey.
- [ ] **P-005 24–36h** Two public origins + third evidence capability candidate.
- [ ] **P-006 24–36h** Neutral consumer and provider/model replacement path.
- [ ] **P-007 36–48h** Adversarial/security/regression suite green.
- [ ] **P-008 36–48h** Mobile/accessibility/first-run polish complete.
- [ ] **P-009 48–60h** Public candidate deployed; clean browser and external-network checks pass.
- [ ] **P-010 48–60h** Outside developer follows publisher starter without private instructions.
- [ ] **P-011 60–72h** Release candidate frozen, rollback path tested, screenshots captured.
- [ ] **P-012 60–72h** Devpost submission dry run complete; no missing field or inaccessible artifact.

## I. Ten release → test → improve cycles

- [ ] **I-01** V1: conforming public product + one complete correction loop.
- [ ] **I-02** V2: previously unseen compatible site; zero SUTRA-specific integration code.
- [ ] **I-03** V3: challenge/obligation quality; fewer irrelevant evidence requests.
- [ ] **I-04** V4: knowledge forks and revision shockwave UX.
- [ ] **I-05** V5: provider/model substitution + failure recovery.
- [ ] **I-06** V6: stronger adversarial and prompt-injection resistance.
- [ ] **I-07** V7: external developer adoption/usability evidence.
- [ ] **I-08** V8: larger graph/knowledge-link scale and latency evidence.
- [ ] **I-09** V9: second-domain portability and community tool polish.
- [ ] **I-10** V10: final judging narrative, independent test and submission freeze.

Each cycle records: exact revision, hypothesis, observed failure, metric, fix, regression result, limitation and next decision. A cycle with no measured learning does not count.

## J. Devpost submission package

- [ ] **SUB-001** Public project URL.
- [ ] **SUB-002** Public conforming JSON network URL.
- [ ] **SUB-003** Public runtime URL/file and browser execution instructions.
- [ ] **SUB-004** Concise English project description: problem → invention → proof → limitations → community tools.
- [ ] **SUB-005** Human-narrated YouTube demo under two minutes showing the exact public browser product.
- [ ] **SUB-006** Demo includes publish/import → challenge → missing evidence → cross-site acquisition → revision → replay.
- [ ] **SUB-007** One or more exact-candidate screenshots.
- [ ] **SUB-008** Significant-update explanation for pre-existing SUTRA.
- [ ] **SUB-009** Community tools links and licenses.
- [ ] **SUB-010** Third-party rights/attribution statement.
- [ ] **SUB-011** Test instructions require no paid account or hidden setup.
- [ ] **SUB-012** Recheck Devpost rules/spec immediately before final submission and keep judging deployment operational through the judging period.

## Active decision

Do not add another feature merely because SUTRA already contains code for it. The release is complete when the existing engines cooperate to prove one new web primitive convincingly:

> **Independent websites can publish conclusions that other agents can challenge, fork, correct and replay without trusting the original publisher or rebuilding the investigation.**
