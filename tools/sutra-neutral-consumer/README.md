# SUTRA neutral consumer laboratory

This tool verifies that published SUTRA/Open Agentic Web artifacts can be consumed by a separately authored browser harness without depending on the production UI.

The harness loads exact public manifest/graph bytes over distinct loopback origins, applies separate manifest/graph consent, runs a deterministic caller-owned adapter and checks artifact identity/refusal behavior. It does not use provider credentials or claim live-provider quality, factual truth or external adoption.

## Reproduce

```sh
npm ci --prefix apps/sutra-v2
node packages/sutra-runtime/verify-vendor.mjs
node apps/sutra-v2/node_modules/playwright/cli.js install chromium
node tools/sutra-neutral-consumer/browser.cjs --v2-dist
```

The `--v2-dist` flag is retained for command compatibility; it consumes the current `apps/sutra-v2/dist` production artifact.

## Deterministic Core SDK

Build the consumer first, then verify the generated Core entry:

```sh
node tools/sutra-neutral-consumer/core-sdk.mjs apps/sutra-v2/dist/knowledge-runtime.js
```

Result/error semantics and refusal behavior are documented in [../../docs/engineering/OPEN-CORE-CONTRACT.md](../../docs/engineering/OPEN-CORE-CONTRACT.md). Exact build artifacts must not be mixed across revisions.

Integration fixtures establish deterministic and browser boundaries only. Public availability and third-party content remain separately observed runtime properties.
