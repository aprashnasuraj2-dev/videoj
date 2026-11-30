# SUTRA — Open computational infrastructure & flagship workspace

**Explore, challenge and solve what matters.** Intelligence belongs to everyone. Capabilities belong to the open web.

**Current execution authority (2026-11-30): [SUTRA Pivot Checklist](docs/sutra-v2/PIVOT-CHECKLIST.md).** “Continue with SUTRA” follows this revision only. [Continuation contract](docs/sutra-v2/CONTINUE.md).

SUTRA Core exposes existing computational foundations; SUTRA Workspace is the objective-first product that uses the same engines. Understand · Challenge · Acquire · Compute · Revise · Replay. These are product capability families, not a claim that every public SDK operation is release-qualified. See the pivot checklist for actual acceptance status.

## Retained integration contract (2026-11-30; PR #76 candidate evidence)

The canonical static workspace publishes a data-only six-role network and stable browser runtime. The browser owns orchestration and the caller chooses inference. Direct browser BYOK is implemented for OpenAI-compatible CORS endpoints (HTTPS, plus literal loopback HTTP for local models): the exact endpoint/model is previewed before a one-shot run, credentials stay only in the in-memory adapter closure, browser cookies are omitted, redirects are refused, and the network graph cannot select or replace the provider/model. Presets are conveniences (currently Otari, OpenRouter and Groq); custom compatible endpoints and local Ollama are supported when their browser CORS policy permits. No key is bundled, persisted, exported to peers, or silently substituted to another provider. The separate publisher-funded same-origin route remains optional and is not required by the static Pages core.

Web research has two deliberately different capability levels. Static Pages includes zero-server browser access to an exact explicitly approved CORS-enabled public HTTPS text/HTML/JSON/CSV resource and English-Wikipedia-only discovery/read; each external GET receives a fresh exact approval, and approving discovery never approves reading a discovered page. Broader general-web/scholarly search, pinned DNS/TLS retrieval, robots enforcement, JavaScript rendering, PDF parsing/OCR and PostgreSQL persistence remain capabilities of the separate trusted local research host. Static Pages does not claim general browser search, browser PDF/DOCX parsing, or an unrestricted proxy. Model output, search leads, retrieved text and digests remain unverified until the existing review/admission flow is used; hashes establish byte integrity only.

Chromium and neutral-origin CI establish exact candidate behavior, not public certification or live-provider quality. Public HTTPS deployment, cross-site guide execution, provider-specific CORS/key behavior, and human usability/assistive-technology evidence are separate gates and must be recorded only after observation on the exact release revision.
## Inherited product architecture — Corrigible Knowledge Web

SUTRA now focuses its existing semantic, evidence, counterfactual, revision, consent, provider-neutral runtime and replay engines on one open-web primitive: **knowledge that independent sites can challenge, fork, correct and replay without rebuilding the investigation or trusting the original publisher**.

- [Product architecture](docs/sutra-v2/CORRIGIBLE-KNOWLEDGE-WEB.md)
- [Retired master checklist (historical evidence)](docs/sutra-v2/MASTER-CHECKLIST.md)
- [Continuation contract](docs/sutra-v2/CONTINUE.md)

The orbital investigation workspace and existing UI ambition remain part of the product; this is not a migration to a generic chatbot.

SUTRA is a living computational knowledge system for discovering, challenging, maintaining, revising and acting on important knowledge through persistent, accountable and model-replaceable investigations.

## Active architecture

- `apps/sutra-v2/` — current investigation workspace. The path name is historical; this is the current SUTRA application.
- `packages/sutra-knowledge/` — knowledge kernel, semantic compilation, revision, counterfactuals and independent replay.
- `packages/sutra-runtime/`, `packages/sutra-consent/`, `packages/sutra-inference/`, `services/sutra-api/` — reusable execution, permission, provider and service infrastructure.
- `apps/sutra/` and `docs/sutra/` — inherited SUTRA implementation and engineering evidence still used where referenced; not a separate released product.

The ten parallel development workstreams have been reconciled into `main`. Their branches remain historical provenance only.

[Product mandate](docs/sutra-v2/LIVING-KNOWLEDGE.md) · [Execution contract](docs/sutra-v2/CONTINUE.md) · [Roadmap](docs/sutra-v2/ROADMAP.md) · [Active pivot checklist](docs/sutra-v2/PIVOT-CHECKLIST.md)

Passing tests establish only their stated scope. Model output is not verification authority, and deterministic replay is not empirical truth.
