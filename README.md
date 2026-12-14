# SUTRA — Open Intelligence Web

SUTRA enables people to discover, configure and execute portable collaborative agent networks in their own browser. The new workspace supports Developer-provided AI when authorized capacity is available, free or paid BYOK including Otari and OpenRouter connections, and model-independent discovery and local tools.

**Try SUTRA:** https://sutra-agentic-web.pages.dev/ — click **Try locally** to run the browser network, then **Compare 36 months** to see the decision change. No key required. Developer-provided AI depends on runtime admission and provider capacity; bring-your-own-key (BYOK) is separate.

**Engineering authority:** [V3 master checklist](docs/sutra-v3/MASTER-CHECKLIST.md). Historical progress is preserved in [PROGRESS.md](docs/sutra-v3/PROGRESS.md). [Release reconciliation #103](https://github.com/aprashnasuraj2-dev/videoj/pull/103) and [fixed-route hardening #104](https://github.com/aprashnasuraj2-dev/videoj/pull/104) precede the current excellence candidate.

**Why use an independent specialist?** [Release-bound live interoperability evidence](docs/sutra-v3/LIVE-INDEPENDENT-QUALIFICATION-2026-12-13.md) documents both a successful live information-retrieval case and a translation counterexample where collaboration cost more and introduced an error. A completed agent call is not proof of factual truth.

## Run locally
```sh
npm ci --prefix apps/sutra-v2
rustup toolchain install 1.100.0 --profile minimal --target wasm32-unknown-unknown
RUSTUP_TOOLCHAIN=1.100.0 npm run build --prefix apps/sutra-v2
node --test apps/sutra-v2/test/build-contract.test.mjs
```
Serve the generated dist from a local static server; hosted account connections and provider access depend on secure origin and provider CORS. Do not put credentials in source or build variables. A static local build does not provide publisher inference. On a hosted release, consult `/api/status` for the configured route and current admission.

Published candidate entry points: /agents/agent-manifest.json, /runtime.js, /knowledge-runtime.js and /sutra-core-contract.json. The deterministic Core is reusable, not the main product.

## Reusable SDKs and exact release candidates

- [Workspace SDK](packages/sutra-workspace/README.md): the actual V3 studio, task brief, execution record and living-outcome data functions, with separate caller-controlled runtime and consent. Build a detached candidate with `node tools/sutra-open-kit/workspace-kit.mjs NEW_DIRECTORY`; run its verifier and synthetic example.
- [Core SDK](tools/sutra-open-kit/CORE-KIT.md): deterministic local verification/revision. Build the app first, then `node tools/sutra-open-kit/core-kit.mjs NEW_DIRECTORY`.
- [Open Kit](tools/sutra-open-kit/README.md): portable starter, evidence validator and consent inspector. Build and verify with `node tools/sutra-open-kit/build.mjs build NEW_DIRECTORY` and `node tools/sutra-open-kit/build.mjs verify DIRECTORY`.

The release candidate archives are retained by the exact-revision Actions workflows. These are development candidates, not published npm packages or evidence of live inference. Review [Cloudflare release runbook](deploy/sutra-pages/GIT-PAGES-RELEASE.md) and [live qualification](docs/sutra-v3/LIVE-QUALIFICATION.md) before promotion.

## Scope
Current V3 CI and frozen V2 historical checks are separate. Historical [PIVOT-CHECKLIST.md](docs/sutra-v2/PIVOT-CHECKLIST.md) is retained for provenance only. The public release and historical live evidence are separate from controlled fixtures; never infer current production availability or provider entitlement from CI alone. See [UI contract](docs/sutra-v3/IMMERSIVE-UI.md), [provider adaptation](docs/sutra-v3/LLMWORK-PORT.md) and [competition alignment](docs/sutra-v3/DEVPOST-ALIGNMENT.md).
