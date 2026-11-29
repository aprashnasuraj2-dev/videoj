# SUTRA — Corrigible Knowledge Web

**Product thesis:** the ordinary web made information linkable; the open agentic web makes agent capabilities callable; SUTRA makes important knowledge **challengeable, forkable, revisable, replayable and composable across independent websites**.

This is not a rewrite. It is an integration layer over the existing SUTRA knowledge, runtime, consent, provider, revision, evidence, replay and orbital-workspace code. Existing verified engineering is reused first; new code is added only where the cross-site knowledge loop has a concrete missing boundary.

## 1. New web primitives

SUTRA introduces five product-level primitives above the open agentic web transport:

1. **Evidence Link** — points to the evidence, scope, version and semantic meaning supporting a conclusion.
2. **Challenge Link** — publishes an executable way to test where a conclusion may fail or where apparently agreeing interpretations diverge.
3. **Obligation Link** — identifies the smallest missing observation/evidence that could distinguish unresolved alternatives.
4. **Revision Link** — proposes a source correction/withdrawal against an exact parent and computes downstream impact without silently rewriting history.
5. **Fork Link** — preserves an alternative interpretation or hypothesis as a first-class branch rather than forcing premature consensus.

These links are portable data. They do not replace the competition's agent-network manifest/runtime. The open agentic web provides discovery/execution; SUTRA provides the knowledge object, challenge semantics, revision mechanics and replay.

## 2. Flagship behavior

A judge should be able to watch one complete cross-site correction loop:

1. Website A publishes a conforming agent network plus a versioned SUTRA investigation.
2. Website B discovers and loads it in-browser without publisher-specific integration code.
3. SUTRA identifies an unresolved semantic distinction or a counterexample-producing observation.
4. With explicit consent, Website C contributes a compatible evidence capability.
5. SUTRA prepares a new child investigation, shows exactly which conclusions change and which remain valid, and preserves unresolved branches.
6. The updated investigation is exported as a portable reasoning package / Proof Capsule.
7. A neutral consumer replays the deterministic parts independently.
8. The original and revised investigation remain inspectable side-by-side.

The demonstration must use at least two genuinely distinct origins and preferably a third evidence provider. Loopback fixtures prove engineering behavior but do not count as public interoperability evidence.

## 3. Existing SUTRA engines to reuse

| Product function | Existing implementation to reuse |
| --- | --- |
| Semantic disagreement and review | `semantic-triage.js`, `semantic-investigation.js`, `controlled-roundtrip.js` |
| Distinguishing counterexamples | `semantic-witness-search.js`, `semantic-counterfactual.js`, `semantic-probe-suite.js` |
| Missing-evidence planning | `frontier.js`, `clarification-plan.js`, `source-economics.js`, `robust-acquisition.js` |
| Claim dependency / shared ancestry | `structural-exposure.js`, knowledge graph/revision modules |
| Corrections and withdrawals | `evidence-revision-transaction.js`, `withdrawal-revision.js`, `investigation-revision.js` |
| Portable verification | `proof-capsule.js`, aligned capsule/replay, independent Python verifiers |
| Provider-neutral agents | `sutra-runtime`, `sutra-inference`, agent council/bridge |
| Consent and disclosure | `sutra-consent`, council disclosure and action protocol |
| Browser product | `apps/sutra-v2` orbital investigation workspace |
| Cross-site execution | peer loader/runtime, public manifests, neutral consumer and publisher starter |
| Durable history/recovery | durable investigation history, checkpoints, recovery and revision reuse |
| Source acquisition | authenticated acquisition / research package, subject to existing security gates |

No existing engine is deleted because it does not appear in the first demo. The first release exposes a coherent vertical slice while retaining the broader engine for later domains.

## 4. Knowledge Dependency Protocol candidate

The first profile should be deliberately small and data-only:

```json
{
  "profile": "sutra-knowledge-link/v1",
  "investigation": "https://example.org/investigations/acme-fy26",
  "version": "sha256:...",
  "claim": {
    "id": "cash-obligations",
    "status": "conditional"
  },
  "dependsOn": [
    {
      "source": "https://example.org/evidence/report",
      "digest": "sha256:...",
      "scope": "FY2026",
      "meaning": "operating_cash_flow"
    }
  ],
  "unresolved": ["restricted_cash_definition"],
  "operations": ["replay", "challenge", "fork", "propose_revision"]
}
```

The exact schema must be versioned, bounded, JSON-only and validated before use. It is a SUTRA extension descriptor, not a competing replacement for the Neuro SAN/open-agentic-web network definition.

## 5. Product architecture

```text
Independent site A                 Independent site C
manifest + agent network           evidence capability
knowledge-link descriptor          manifest + network
        |                                 |
        +------------- HTTPS/CORS --------+
                          |
                    SUTRA browser
                          |
      +-------------------+--------------------+
      | semantic compiler / challenge engine   |
      | evidence obligations / source economics|
      | revision + dependency impact           |
      | consent + provider-neutral runtime      |
      | proof capsule / independent replay      |
      +-------------------+--------------------+
                          |
                   local user authority
                          |
               export / fork / publish
```

## 6. UI is a scoring surface, not decoration

The orbital workspace remains. It should become the visual debugger for living knowledge rather than a dashboard full of unrelated controls.

### First 15 seconds

The first screen must communicate four things without documentation:
- the conclusion being investigated;
- the evidence/assumptions it depends on;
- what is unresolved or challenged;
- the next action the user can take.

### Core visual objects

- **Claim nucleus:** current conditional conclusion and status.
- **Evidence orbit:** source cards with freshness, lineage, scope and integrity state.
- **Assumption orbit:** explicit assumptions and semantic choices.
- **Challenge trajectory:** animated path from a disputed claim to the distinguishing observation.
- **Revision shockwave:** when evidence changes, affected nodes visibly propagate while unaffected nodes remain stable.
- **Fork view:** original and alternative interpretations coexist side by side.
- **Proof drawer:** exact version, digest, replay and export without overwhelming the default view.
- **Agent activity:** visible origin, role, consent, tool/capability and outcome; never fabricated chain-of-thought.

### Non-negotiable UX

- objective-first, not chat-first;
- beautiful desktop and mobile layouts;
- light/dark plus the existing retro personality as optional skins;
- keyboard-complete primary journey;
- reduced-motion support;
- visible focus and accessible names;
- no horizontal overflow at 320px;
- progressive disclosure of engineering controls;
- no fake visitor traffic, fake confidence, fake model metrics or simulated external success presented as real;
- failure/unknown states must be as visually designed as success.

## 7. Security and epistemic boundaries

SUTRA may prove that bytes, declared dependencies and deterministic computations are internally consistent. It must not imply that a digest proves truth, that repeated sources are independent, or that a model proposal is verified evidence.

Cross-site execution must fail closed for malformed networks, denied origins, exceeded budgets, incompatible contracts, stale revisions and unauthorized disclosure. External model/provider/source output remains untrusted until admitted through the relevant reviewed boundary.

## 8. What makes this more than a demo

The release should ship reusable community assets:
- a small knowledge-link schema and examples;
- a publisher helper/starter;
- a neutral consumer/verifier;
- conformance tests for the SUTRA extension profile;
- reference challenge/revision examples in at least two domains;
- documentation showing how an existing agentic website can publish one challengeable investigation without adopting the entire SUTRA application.

## 9. Three-day first release

**0–12h:** canonical main CI, freeze competition requirements, define knowledge-link v1, map existing code, build one internal vertical slice.

**12–24h:** expose publish/import/challenge/fork/revision/replay through the browser and canonical agent network; preserve the orbital UX.

**24–36h:** second-origin and third-origin interoperability, user consent, neutral consumer, provider substitution where already supported.

**36–48h:** adversarial testing: wrong semantics, duplicate lineage, stale source, denied origin, budget exhaustion, tampered capsule, failed peer, unavailable model.

**48–60h:** public candidate deployment, accessibility/mobile pass, external clean-browser testing, developer starter.

**60–72h:** video-ready product polish, benchmark evidence, Devpost submission dry run, first public release.

After that, release → test → improve ten times. Every iteration must produce observed evidence rather than a larger feature list.
