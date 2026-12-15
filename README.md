# SUTRA — Open Intelligence Web

SUTRA is a browser-based open-agent workspace for composing local and independently published specialist networks with explicit consent, bounded inference, inspectable provenance and deterministic replay.

**Production:** https://sutra-agentic-web.pages.dev/

## Product surface

- **Local tools:** deterministic calculations, portable task briefs, network inspection and replay without model inference.
- **Developer-provided AI:** same-origin publisher route when `/api/status` reports an admitted provider/model.
- **BYOK:** caller-owned provider accounts and explicit model selection; credentials remain in the browser session and are sent only to the selected provider.
- **Independent agent networks:** generic manifest/graph inspection, digest pinning, explicit contact approval and caller-side execution.
- **SUTRA Core:** deterministic browser operations exposed through `/knowledge-runtime.js` and `/sutra-core-contract.json`.

The current interoperability gate exercises five independently operated publications through the same raw-URL loader: Plainly, BacaJelas, VoiceLoom, Brief Desk and Deadline Desk. A separate two-peer journey requires BacaJelas and VoiceLoom to complete before synthesis. These checks establish protocol compatibility and observed execution, not factual truth or permanent third-party availability.

## Repository map

- `apps/sutra-v2/` — production consumer application.
- `apps/sutra-peer/` — same-owner reference publication used for deterministic examples.
- `packages/sutra-runtime/` — graph execution and peer/runtime boundaries.
- `packages/sutra-inference/` — provider adapters, routing and BYOK support.
- `packages/sutra-knowledge/` — deterministic Core, evidence and revision logic.
- `packages/sutra-workspace/` — portable workspace records and living outcomes.
- `services/sutra-api/` — private edge service and same-origin publisher inference boundary.
- `tools/sutra-open-kit/` — detached SDK/starter tooling.
- `docs/engineering/` — current architecture, security, release and interoperability documentation.
- `docs/evaluation/` — retained engineering benchmark fixtures and third-party attribution.

Historical planning queues, event-specific scorecards and superseded release notes are kept in Git history rather than the active tree.

## Local verification

```sh
npm ci --prefix apps/sutra-v2
rustup toolchain install 1.100.0 --profile minimal --target wasm32-unknown-unknown
RUSTUP_TOOLCHAIN=1.100.0 npm run build:consumer
npm run test:consumer
npm run test:pages
```

## Engineering references

- [Engineering status](docs/engineering/ENGINEERING-STATUS.md)
- [Consumer UI architecture](docs/engineering/CONSUMER-UI.md)
- [Interoperability](docs/engineering/INTEROPERABILITY.md)
- [Security](docs/engineering/SECURITY.md)
- [Provider qualification](docs/engineering/PROVIDER-QUALIFICATION.md)
- [Cloudflare Pages release runbook](deploy/sutra-pages/GIT-PAGES-RELEASE.md)
- [Contributing](CONTRIBUTING.md)
