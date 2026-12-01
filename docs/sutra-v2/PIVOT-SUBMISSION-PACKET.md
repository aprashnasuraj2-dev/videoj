# SUTRA — competition submission dossier

**Status: owner-review draft | 1 December 2026 | Cognizant Open Agentic Web Challenge**

Single execution authority: [PIVOT-CHECKLIST.md](PIVOT-CHECKLIST.md). This dossier prepares the narrative, judge journey, proof and release handoff; it is not approval to publish or submit, a certification, or a judging score. The following copy is for use **only after final public qualification**. Replace evidence references with the actual released revision; do not present prior CI as exact final-release evidence.

## 1. Project identity and positioning

**Name:** SUTRA — Open Core & Investigation Workspace

**Tagline:** Publish knowledge. Challenge conclusions. Recompute with evidence.

**Elevator pitch:** SUTRA makes browser-based agentic investigations corrigible: data can be published by another website, reviewed and admitted by the caller, used in exact computation, revised without losing the original, and replayed by an independent implementation.

**Primary audience:** researchers, analysts and technical decision-makers who must defend a changing conclusion, and developers who need portable computation and evidence exchange without handing execution or private credentials to another site.

**Problem:** a plausible agent answer may be based on the wrong comparison, a missing observation or an unsupported assumption. Re-running a conversation can obscure exactly what changed. A correct arithmetic result also does not establish that its assumptions or sources are true. SUTRA preserves these distinctions.

## 2. Devpost project story — copy-ready draft

### Inspiration

A decision often starts with a number that appears decisive. But the conclusion can reverse when the population, scope, or underlying evidence changes. Existing agent workflows can produce convincing answers without giving the next reader a reproducible chain from the observations to the result. We wanted the open agentic web to exchange more than responses: it should be able to exchange reviewable observations and computational evidence that other systems can independently challenge.

### What it does

SUTRA is a browser-first investigation workspace and versioned computational Core. Start with an objective, inspect declared observations, challenge an assumption, request missing evidence, compute exact quantities, review a proposed correction, and export a replayable result. The human remains responsible for admission and revision. In the flagship synthetic example, overall service resolution rises by 10.83 percentage points. At a common urban/rural mix, newly admitted grouped observations reveal a decline of 4.50 percentage points. Both results can be correct under different questions; the distinction matters.

SUTRA Guide is a separate, same-owner observation publisher and agentic peer. Its machine-readable manifest describes a compatible data-only observation, its Core contract identifies the permitted operation scope, and a digest pins the capsule. The caller approves each retrieval separately. No peer can automatically execute code, acquire the model key or change the current result. The caller recomputes locally and explicitly retains the revised child while preserving the parent.

### How we built it

We integrated a portable Neuro SAN-style resolved JSON agent network with a browser runtime, scoped agent roles, registered site actions, a consent-aware peer loader and optional user-selected model routing. The computational Core exposes 18 operations across six capability families: Understand, Challenge, Acquire, Compute, Revise and Replay. Exact rational arithmetic, dependency receipts, bounded schemas and versioned artifacts provide a deterministic computation path separate from model suggestions.

One engine serves the flagship UI, public SDK and independent consumer implementations. The Guide publishes observations rather than executing a caller's private query. The detached developer kit contains the actual SDK dependency closure, declarations, versioned contract, runnable example, inventory verifier and license notices. A separate Python implementation checks exported graph/report computations.

### Challenges we addressed

We had to make portable execution useful without confusing computational integrity with factual truth or granting external action authority. We separated acquisition approval from correction approval, handled refusal and revocation, preserved original conclusions, and bound outputs to exact release artifacts. Browser testing exposed mobile reflow and accessibility problems that ordinary functional tests missed; we corrected them and retained the failed evidence. Another challenge was packaging the same Core for independent consumers without duplicating the flagship or introducing mandatory hosted inference.

### Accomplishments and limitations

In controlled exact-build qualification, 108 named journeys across three browser engines, three viewport widths and fresh/restored states passed on their first recorded attempts. Thirty-one frozen adverse workspace cases passed. Two separately implemented consumers exercised all 18 operations with strict TypeScript and independent replay. A 30-case deterministic comparison reused 108 of 162 arithmetic-node outcomes (66.7%); it did not establish a meaningful wall-time speed advantage. This is a technical result, not a measured human-productivity, adoption or business-impact claim.

The guided deterministic workflow does not require a key. Optional model-assisted execution depends on the visitor's approved route and provider availability; model-generated suggestions are not verified evidence. The Guide is a same-owner reference publisher, not an independent partner. Hashes establish byte identity against a trusted pin, not empirical truth, authorship or freshness.

### What's next

Make compatible evidence publishing easier for other developers, broaden the reviewed observation contracts, improve accessibility beyond automated checks, and qualify actual integrations with independent implementers. Evaluate impact in real research and technical workflows without claiming that the current synthetic tests establish causality or economic value.

### Significant changes during the submission period

The repository creation date is not proof of original product creation. The documented Nov 30–Dec 1 Open Core pivot integrated existing computation/replay capabilities into the flagship objective-first workspace and added the stable 18-operation contract, generated SDK types, explicit external observation admission, immutable correction, detached kit, and cross-engine maturity/negative tests. The Guide was extended into a data-only observation publisher using the canonical contract. Evidence: [pivot register](PIVOT-CHECKLIST.md), [continuation ledger](CONTINUE.md), [Core contract](OPEN-CORE-CONTRACT.md), [draft PR #78](https://github.com/aprashnasuraj2-dev/videoj/pull/78). Retain inherited source and attribution; owner must confirm actual authorship and rights.

## 3. Judge walkthrough — 90 seconds, no model key for deterministic portion

| Step | Actual interaction | What to observe |
| --- | --- | --- |
| 1 | Open qualified Workspace in a clean browser; select guided investigation, start | Aggregate +10.83 pp from declared synthetic counts |
| 2 | Open compatible observation publisher; enter qualified Guide manifest URL; decline once | No contact/adoption; current result remains |
| 3 | Inspect again and approve manifest and contract separately | Exact destination, compatible contract, no observation adopted |
| 4 | Fetch grouped observation, approve its GET | Preview −4.50 pp; old result unchanged until review |
| 5 | Check exact correction approval and retain child | Original aggregate preserved; conditional standardized result shown |
| 6 | Download graph/report, capsule, digest and observation receipts; import selected proof | Actual replay matches; tampering/stale mismatch refused |
| 7 | Inspect Developer Studio and public developer artifacts | Same Core and stable schema; no claim of outside adoption |

This is an interaction guide, not a guarantee of actual duration. Current candidate receipts use local origins; the public URL path must pass the exact release rehearsal before recording.

### Technical reviewer map (intended public origins; not verified for current candidate)

| Artifact | Intended URL or source |
| --- | --- |
| Workspace | https://sutra-c70.pages.dev/ |
| Published manifest | https://sutra-c70.pages.dev/agents/agent-manifest.json |
| Canonical graph | https://sutra-c70.pages.dev/agents/sutra.network.json |
| Browser runtime | https://sutra-c70.pages.dev/runtime.js |
| Local action catalog | https://sutra-c70.pages.dev/agents/site-actions.js |
| Peer bindings | https://sutra-c70.pages.dev/agents/links.json |
| Core entry and contract | https://sutra-c70.pages.dev/knowledge-runtime.js ; https://sutra-c70.pages.dev/sutra-core-contract.json |
| SDK types | https://sutra-c70.pages.dev/knowledge-runtime.d.ts |
| Guide publisher | https://sutra-guide-hul.pages.dev/ |
| Guide manifest and graph | https://sutra-guide-hul.pages.dev/agents/agent-manifest.json ; https://sutra-guide-hul.pages.dev/agents/checklist.network.json |
| Guide input-only observation | https://sutra-guide-hul.pages.dev/knowledge/grouped-breakdown.capsule.json |
| Source and reuse instructions | https://github.com/aprashnasuraj2-dev/videoj ; [SDK kit](../../tools/sutra-open-kit/CORE-KIT.md) ; [publisher starter](../../tools/sutra-knowledge-publisher/README.md) |
| Final detached SDK public archive | **Pending:** owner-authorized immutable release asset with verified manifest digest and notices |
| Final video | **Pending:** actual public YouTube URL |

## 4. Architecture in one diagram

```mermaid
flowchart LR
  U[Human objective and review] --> W[Workspace on caller origin]
  W --> N[Portable agent network and browser runtime]
  N --> A[Registered bounded site actions]
  N -. optional approved route .-> M[Visitor-selected LLM]
  W --> C[Explicit contact consent]
  C --> G[Guide manifest / contract / pinned observation]
  G --> R[Reviewed input admission]
  R --> K[Canonical deterministic Core]
  A --> K
  K --> P[Parent and revised child]
  P --> V[Portable proof and independent graph replay]
  K --> S[Detached SDK for other developers]
```

No arbitrary remote execution, shared provider credential, hidden write, or funded relay is implied by this architecture. The dotted model route is optional and unverified live. The deterministic path and model-agent conformance are distinct.

## 5. Two-minute recording plan

Target **110–115 seconds** including natural pauses. Entrant narrates personally (not AI narration). Use real, qualified HTTPS footage, clean browser, synthetic data only. Record the actual action, not a simulated result. The following narration is approximately 170 words before pauses.

| Time | Frame | Narration |
| --- | --- | --- |
| 00–10 | Title over real Workspace, URL visible | “SUTRA makes agentic investigations open to challenge. A convincing result can still answer the wrong question.” |
| 10–24 | Start the guided example, show +10.83 pp | “These synthetic support observations suggest an improvement of ten point eight three percentage points. But the comparison mixes different customer groups.” |
| 24–43 | Separate Guide origin, manifest and contract approvals | “The Guide publishes a versioned observation contract. SUTRA asks permission for each contact; the publisher receives no private model credential.” |
| 43–63 | Fetch, preview, explicitly approve correction | “After reviewing the grouped observation at a common mix, the result reverses: minus four point five points. The original remains intact. Neither calculation proves causality.” |
| 63–81 | Proof download, actual import, independent replay output | “The revised result is a portable artifact. A separate implementation can reproduce the arithmetic, and stale or tampered evidence is refused.” |
| 81–99 | Developer Studio, manifest/graph, SDK example | “Developers can reuse eighteen operations through the same versioned Core, with typed contracts and an executable quickstart. The browser hosts the portable agent network.” |
| 99–113 | Return to corrected result, concise conclusion | “Deterministic computation needs no model key. SUTRA turns conclusions into knowledge that can be inspected, corrected and replayed.” |

**Conformance footage requirement:** If genuine model-agent execution is qualified, allocate 10–15 seconds to showing the actual browser network, internal delegation and site action; shorten other shots to stay under two minutes. Do not depict a fixture as a live LLM response. If conformance remains unresolved, do not label this recording a qualified submission.

**Recording setup:** 1920×1080 capture, 100% browser zoom, readable UI, close credentials/accounts/notifications, no unrelated trademarks or copyrighted audio. Use a silent background, consistent crop, simple cuts, spoken English and optional accurate captions. Verify playback and duration after export; publicly upload to YouTube only after approval. Do not record a real key.

### Screenshot selection

Use 4–5 clean frames from the actual public release. The new rehearsal retains aggregate, correction preview, approved child and import replay screenshots; capture a fifth Developer Studio/SDK screenshot manually. Avoid stitched or altered UI, invented figures, credentials, and unqualified local fixture labeling. Suggested captions:

1. **A meaningful question, not just an answer** — initial synthetic support comparison.
2. **Evidence crosses origins only with consent** — exact source and pending correction.
3. **The conclusion changes; the original survives** — adjusted decline and preserved baseline.
4. **A result another implementation can replay** — actual imported proof.
5. **One Core, many consumers** — developer-facing contract and runnable SDK.

## 6. Judging evidence, not predicted scores

| Criterion | Main claim | Strongest evidence | Limitation |
| --- | --- | --- | --- |
| Technological implementation (25%) | Portable agent publication + exact conditional computation + approved revision | Actual graph loading/site action, separate origins, strict data contracts, independent graph replay, security/adverse tests | Genuine live-model network execution and final HTTPS release still separate |
| Design (25%) | Coherent objective-to-proof journey and safe recovery | 108 first-attempt journeys, reflow and keyboard, zero critical/serious automated axe findings | Moderate/incomplete findings; no human comprehension or full accessibility certification |
| Potential impact (25%) | Reusable tools for analysts, researchers and developers | 18 operations × 2 consumers, detached SDK, Guide, 30 matched deterministic cases | No independent adoption or real-world productivity result |
| Quality of idea (25%) | Open web as an exchange of corrigible, replayable observations | Aggregate/standardized reversal, explicit assumption and scope, parent/child receipts | Not universal novelty, source truth or causal proof |

Stage One is pass/fail conformance; Stage Two criteria cannot compensate for failing Stage One. The official rules permit judging solely from submission media; make the main narrative understandable without opening source.

## 7. Evidence ledger (qualified local candidate, not final public release)

Exact `9bfa608aa36dfbf77d676db4f6a3d61a0899f6e1`: [all checks](https://github.com/aprashnasuraj2-dev/videoj/commit/9bfa608aa36dfbf77d676db4f6a3d61a0899f6e1/checks), 16/16 workflows and 28/28 required jobs; raw GitHub API heads, PR #78, run/job IDs and run attempt 1 verified. [Machine-readable CI receipts](evidence/pivot-ci-9bfa608a.json) are a normalized snapshot of retrieved metadata, not a signature. [Browser matrix](https://github.com/aprashnasuraj2-dev/videoj/actions/runs/46594791059): 108/108 first attempts, zero serious/critical axe findings, moderate landmark findings/incomplete checks retained. Chromium median/p95 2372/2968ms; Firefox 2231/2945ms; WebKit 3016/3728ms. U01 max first meaningful result 506/1003/989ms respectively. [Workspace job](https://github.com/aprashnasuraj2-dev/videoj/actions/runs/46594790975/job/142461132954): 31/31 frozen adverse cases; 18 operations, 36 positive executions, 24 Core adverse and 17 provider/lifecycle cases, four origins, strict TypeScript and five independent Python replay cases. Detached kit 42 files / 510,170 bytes, manifest pin sha256:a2b1d02d2c9420fb99eb8dbefc912a7fe5a92773668a15b2f87fb09f590218e4; tamper refused. Keyless release rehearsal passed with 20 observed browser responses, 3 separate approvals, registered read_workspace, 3 independent graph/report replays; no live-model execution or public deployment. [Ingress](https://github.com/aprashnasuraj2-dev/videoj/actions/runs/46594791027/job/142461133025): 93 Workspace files, 16 Guide files, 114 retained component files / 19,690,816 bytes; exact rebuild/restore matched fingerprint 58331404ad7294200b021dce1c76ffbd5f7fa1bde7aa3da9d685fe9e52e63c91. Workspace inventory pin sha256:89dfa1888dc5922a5bf8da6a0b537f55c151925c183bf25c76c159dfcb7f0861. Actual installed/published OCR model matched upstream compressed blob 730a6a59010b9440e38dd85f9fe6b6bf0637e6eb, 2,952,873 bytes, SHA-256 45b4cb346724ac1774f1c36f42f182b887bcdb28ebe63e6fff90ac41f3fcff91. Native linkage and owner rights remain open.

| Evidence | Retained artifact |
| --- | --- |
| Exact release fingerprint and build | [Candidate ZIP](https://github.com/aprashnasuraj2-dev/videoj/actions/runs/46594791027/artifacts/15461430877) |
| Core SDK and clean-room results | [SDK and integration](https://github.com/aprashnasuraj2-dev/videoj/actions/runs/46594790975/artifacts/15460488560) |
| Keyless local rehearsal | [Report/screenshots](https://github.com/aprashnasuraj2-dev/videoj/actions/runs/46594790975/artifacts/15460463743) |
| Adverse workspace cases | [31-case evidence](https://github.com/aprashnasuraj2-dev/videoj/actions/runs/46594790975/artifacts/15461446138) |
| Chromium, Firefox, WebKit | [Chromium](https://github.com/aprashnasuraj2-dev/videoj/actions/runs/46594791059/artifacts/15460818684) · [Firefox](https://github.com/aprashnasuraj2-dev/videoj/actions/runs/46594791059/artifacts/15460443632) · [WebKit](https://github.com/aprashnasuraj2-dev/videoj/actions/runs/46594791059/artifacts/15460639305) |
| Earlier controlled matched evaluation | [30 distinct pairs](https://github.com/aprashnasuraj2-dev/videoj/actions/runs/46564384843) |

CI downloads may require GitHub authentication and expire; preserve the exact approved final artifacts locally and publish only rights-cleared public proof/examples and SDK. Do not distribute private Worker bundles, CI tokens, raw source data or private configuration. CI evidence is not a public-facing testing prerequisite.

Verify the normalized CI receipt snapshot offline:

```sh
node tools/sutra-evaluation/pivot-candidate-ci-cli.mjs 9bfa608aa36dfbf77d676db4f6a3d61a0899f6e1 docs/sutra-v2/evidence/pivot-ci-9bfa608a.json
```

## 8. Conformance and release handoff

Official [rules](https://cognizant-agenticweb.devpost.com/rules) and [overview](https://cognizant-agenticweb.devpost.com/) rechecked 2026-12-01. The specification at opening is [MVP 0.2 at main e4a8727](https://github.com/cognizant-ai-labs/agentic-web/blob/e4a8727d5c6807233b8976f28494bbdac7bc1c6e/docs/worldwide_agentic_web_mvp_spec.md), committed 2026-11-12 03:57:53 UTC, before 04:00 UTC opening. Exact spec blob 7a09be795cc3eee47f601f1a6bc7dc26d408f7a9 matches earlier pin and the existing upstream record. Current engineering also tests a pinned 0.3 validator. Sections 3/4/6 require portable browser execution and distinguish default inference and BYOK; the optional LLM configuration UI in Devpost does not establish that deterministic computation alone is conformance. The existing manifest contains Otari router metadata; no actual default-model availability, free judge use, or real provider response has been established. No provider keys are used by the automated qualification.

**Release order** (no action authorized by the dossier):
1. Owner confirms eligibility, rights and third-party terms; complete native-linkage review or choose an explicitly approved rights-cleared distribution. Confirm registration and sponsor conflict/support restrictions.
2. Resolve actual agent execution/free judging access under the BYOK-only constraint. Use a genuinely authorized and bounded visitor route, or obtain written organizer clarification of what qualifies; do not silently remove or pretend to satisfy requirements.
3. Freeze exact accepted revision and 16/28 CI receipts. Retrieve retained candidate and SDK. Verify expected fingerprint independently and retain prior production deployment IDs before any deployment. Review public-only artifact set, routes and disabled inference policy. Obtain explicit authorization for both releases.
4. Publish exact Guide and Workspace artifacts via approved Cloudflare deployment path; inspect response headers, deployment IDs and rollback state; no new DNS or paid services implied. If either site drifts or a required check fails, stop promotion and use the separately approved restoration plan.
5. From a clean browser run:
```sh
node apps/sutra-v2/test/pivot-release-browser.cjs --public /path/to/retained-candidate EXACT_REVISION EXPECTED_FINGERPRINT_SHA256
```
   This verifies observed public bytes and performs a deterministic browser rehearsal. It is not a real model execution test. Retain the report and actual UI exports/screenshots, then verify live conformance separately. Never use local-only receipts as public proof.
6. Publish rights-cleared SDK release with checksum, notices and example; test download without a GitHub account if intended as a judge resource. Update all intended links to exact qualified release.
7. Record and verify entrant-narrated YouTube video; attach actual screenshots, story, testing instructions and evidence links in Devpost draft. Owner approves actual final submission; no automatic submit.

### Final dry-run record (empty until actual evidence)

| Field | Required value | Status |
| --- | --- | --- |
| PIV-005 | Owner confirmation + rights review references | Pending |
| PIV-006 | Exact public HTTPS and actual graph/site interaction, free access decision | Pending |
| PIV-048 | Exact release revision, both deployment IDs, rollback IDs, complete CI and public qualification | Pending |
| PIV-049 | Public receipts, reproducible artifacts, stable judge and SDK links | Pending |
| PIV-050 | Public YouTube URL, duration <120s, entrant narration verified | Pending |
| PIV-051 | Evidence map updated to exact final release | Draft prepared |
| PIV-052 | All required Devpost fields, screenshots, rights, final owner approval | Pending |

**Timing:** submission closes 11 January 2027 16:00 UTC / 21:45 Nepal. Judging ends 19 January 2027 01:00 UTC / 06:45 Nepal (18 January 17:00 PST). Recommended internal freeze 7 January, final dry-run 9 January; preserve at least 48 hours for corrections. These are planning choices, not scheduled actions. Keep the tested project freely available through judging end. The overview additionally requests Otari account email and feedback only when actually used; do not fabricate usage or share an account email without owner confirmation.

**No submission clearance:** Owner declaration, native linkage/source obligations, genuine live-model execution or organizer clarification, public release, final recordings and submission remain unresolved. No claim of complete eligibility, public adoption, score or production uptime.

## Owner review handoff (not an attestation)
The project owner must confirm the actual rules, age/eligibility, residency and any employment or sponsor conflict restrictions; original/inherited contributions and permissions; third-party licenses, relevant native/toolchain distribution obligations; and availability of free judge access through judging. Do not paste identity documents or provider credentials into the repository. Record only an approved yes/no decision and rights-review reference. Explicit deployment authorization must name both intended origins and exact release revision, and specify whether promotion and restoration are authorized. No license clearance is inferred from the source recipe or artifact equality. The entrant must personally narrate the final recording and authorize publication. No decision is prefilled on the owner's behalf.

### Owner confirmation and scoped PIV-005 acceptance — 2026-12-01
The owner explicitly confirmed competition eligibility and review of necessary project and third-party distribution rights, and authorized release of the qualified candidate to both existing Cloudflare websites, including restoration if qualification fails. Record this as OWNER_ATTESTATION, not independent legal clearance, source authorship proof, or a license opinion. Exact technical evidence: candidate fc3c679578b052ccefa5f3b018bae3da39520278, [Pages build job 142470971983](https://github.com/aprashnasuraj2-dev/videoj/actions/runs/46597738662/job/142470971983) observed all four OCR core binary references and the English model matched byte-for-byte; pinned upstream source recipe separates LGPL tests from the static archive target; existing source and third-party attribution records retained. PIV-005 accepted as OWNER_ATTESTATION + exact BUILD/STATIC evidence, within the owner's confirmed rights review; continued free judging access is a release obligation, not a measured availability claim. No keys, paid inference, new services, DNS, outreach or final submission authorized. Owner confirmed the agent-execution decision in the prior list but did not specify which branch of the either/or; preserve the BYOK-only scope and leave genuine live execution/organizer clarification unresolved until actual evidence. Do not interpret confirmation as successful live model execution or permission to read configured secrets.
**Authorized release remains conditional on exact CI and public checks.** Prior production restoration IDs: Workspace ee59d684-30a3-4b72-b01e-247bf5749ba7; Guide e710460e-86cb-4fd4-b7ef-0048ce9fec87, both main `70f3d0ebe312bb1d8b22537722791bdc031d5ecb` (last verified before this change). Reobserve immediately before promotion. No production promotion yet. The newest rehearsal tests actual HTTP-byte capture and a separate native browser consent path; these are not live LLM execution.
