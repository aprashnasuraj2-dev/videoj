# SUTRA — Open Intelligence Web

SUTRA enables people to discover, configure and execute portable collaborative agent networks in their own browser. The new workspace supports publisher-funded Public AI when authorized capacity is available, free or paid BYOK including Otari and OpenRouter connections, and model-independent discovery and local tools.

**Active engineering authority:** [V3 master checklist](docs/sutra-v3/MASTER-CHECKLIST.md) and [progress register](docs/sutra-v3/PROGRESS.md). Current candidate: [draft PR #79](https://github.com/aprashnasuraj2-dev/videoj/pull/79).

## Run locally
```sh
npm ci --prefix apps/sutra-v2
rustup toolchain install 1.100.0 --profile minimal --target wasm32-unknown-unknown
RUSTUP_TOOLCHAIN=1.100.0 npm run build --prefix apps/sutra-v2
node --test apps/sutra-v2/test/build-contract.test.mjs
```
Serve the generated dist from a local static server; hosted account connections and provider access depend on secure origin and provider CORS. Do not put credentials in source or build variables. The default public route is disabled until independently qualified.

Published candidate entry points: /agents/agent-manifest.json, /runtime.js, /knowledge-runtime.js and /sutra-core-contract.json. The deterministic Core is reusable, not the main product.

## Scope
Current V3 CI and frozen V2 historical checks are separate. Historical [PIVOT-CHECKLIST.md](docs/sutra-v2/PIVOT-CHECKLIST.md) is retained for provenance only. No V3 public release or live account availability is claimed from controlled fixtures. See [UI contract](docs/sutra-v3/IMMERSIVE-UI.md), [provider adaptation](docs/sutra-v3/LLMWORK-PORT.md) and [competition alignment](docs/sutra-v3/DEVPOST-ALIGNMENT.md).
