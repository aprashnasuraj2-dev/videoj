# SUTRA consumer application

`apps/sutra-v2` is the production browser application published at https://sutra-agentic-web.pages.dev/.

## Responsibilities

The consumer provides:

- local deterministic tools and replay;
- developer-provided inference when `/api/status` reports an admitted route;
- caller-owned BYOK provider/model selection;
- generic external agent-manifest/graph inspection with explicit contact approval;
- optional read-only MCP profiles;
- portable local network creation/inspection;
- execution receipts and explicit local outcome retention.

Remote data and model output remain untrusted. External contacts, provider disclosure and retained outcomes are explicit user decisions.

## Build

From the repository root:

```sh
npm ci --prefix apps/sutra-v2
rustup toolchain install 1.100.0 --profile minimal --target wasm32-unknown-unknown
RUSTUP_TOOLCHAIN=1.100.0 npm run build:consumer
npm run test:pages
```

The build records its exact source revision, stages the deterministic Core/runtime, copies pinned OCR assets, emits a bounded artifact inventory and refuses dependencies on the retired frontend source tree.

## Browser tests

The release suite covers local operation, hosted/BYOK routing fixtures, native streaming, two-peer composition, live public manifest/graph interoperability, generic raw-URL peer loading, five-publisher compatibility, portable studio export, accessibility/reflow and current-product Chromium/Firefox/WebKit smoke tests.

Fixture transport does not establish provider availability or factual correctness. Current publisher inference availability is determined at runtime by `/api/status`.

See [../../docs/engineering/ENGINEERING-STATUS.md](../../docs/engineering/ENGINEERING-STATUS.md) and [../../docs/engineering/SECURITY.md](../../docs/engineering/SECURITY.md).
