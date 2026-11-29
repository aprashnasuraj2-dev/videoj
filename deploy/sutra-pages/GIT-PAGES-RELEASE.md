# SUTRA — manual Cloudflare Pages Git release

Target: **https://sutra.pages.dev**. Project name: **sutra** (the exact hostname must be available to your Cloudflare account). Use this browser-first release path for the canonical `main` branch. Do not select a dist, historical learner, retired product or experimental branch.

| Dashboard setting | Value |
| --- | --- |
| Repository | aprashnasuraj2-dev/videoj |
| Production branch | main |
| Framework preset | None |
| Root directory | repository root (blank) |
| Build command | npm run build:pages |
| Build output directory | apps/sutra-v2/dist |
| Build image | v3 |
| NODE_VERSION | 22.23.5 |
| PYTHON_VERSION | 3.13.3 |
| SKIP_DEPENDENCY_INSTALL | true |

The root build command installs the locked V2 dependencies, prepares the exact Rust WASM target, runs the canonical V2 build and build-contract tests, and refuses an incomplete artifact. It does not call Wrangler deploy, change DNS, provision a Worker or enable publisher-funded inference. No secret or API token is needed to build.

## What the single Pages project publishes

- Full V2 orbital workspace, Event Horizon modules, reviewed semantic compiler and living knowledge UI.
- Canonical portable agent manifest, six-role network and runtime, browser direct BYOK, public action bridge and consent controls. Providers and external MCP must allow browser CORS.
- Knowledge links, pinned public investigation and revision artifacts, local replay/challenge/revision, source snapshots, Proof Capsule verifier.
- Local OCR assets: exact locked Tesseract worker, both core variants and English model; no remote runtime OCR dependency.
- Rust WASM support-lattice and local proof calculation; static security headers and optional offline shell.

## What is not a Pages static runtime

The repository retains Node/Linux research gateway, Obscura renderer, PDF sandbox, database recovery, source search adapters and private Worker code. Connecting main to Pages does not start those processes or deploy the guide peer, create storage, establish a private service binding, or enable a funded model route. Direct browser public reads are subject to CORS and cannot impersonate unrestricted browser rendering. The host-backed research panel must report unavailable if its separate trusted service is not configured. Do not expose an arbitrary URL proxy to work around these limits.

The isolated `deploy/sutra-pages` private-worker ingress is an optional separate deployment profile. Keep publisher inference disabled until its quotas, service binding, caller origin and operator credentials have been verified. It is not required for the standalone Pages browser build.

## Post-deploy checks

Open the exact new `https://sutra.pages.dev/` in a clean browser. Check the DevTools network/console, first paint, OCR on a small English image, local computation, portable replay/challenge/revision, canonical browser manifest/runtime and approved BYOK with a CORS-capable endpoint. Check the manifest and knowledge JSON response content types/CORS; deny an external peer contact and verify no request occurs. Inspect deployed SHA/build logs before calling this candidate production-tested.

Public interoperability involving a separate guide requires its independent HTTPS deployment. A loopback fixture or mocked model in CI is not proof of live external execution. Do not conflate source digest integrity with factual verification.

No automatic release or Cloudflare mutation is performed by this repository build.
