# SUTRA — manual Cloudflare Pages Git release

Desired hostname: **https://sutra.pages.dev**. The currently allocated project hostname reported for this account is **https://sutra-c70.pages.dev**; do not claim the desired hostname until Cloudflare actually assigns it. Project name: **sutra**. Use this browser-first release path for the canonical `main` branch. Do not select a dist, historical learner, retired product or experimental branch.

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
- Knowledge links, pinned public investigation and revision artifacts, local replay/challenge/revision/fork export, source snapshots, Proof Capsule verifier.
- Zero-server browser web mode for explicitly approved CORS-enabled public HTTPS text/HTML/JSON/CSV, plus clearly limited English-Wikipedia discovery/read. Search leads remain discovery-only; retrieved text remains unverified until reviewed.
- Machine-readable release inventory with SHA-256 pins/license metadata, pinned Open Agentic Web conformance basis and master reconciliation evidence.
- Local OCR assets: exact locked Tesseract worker, both core variants and English model; no remote runtime OCR dependency.
- Rust WASM support-lattice and local proof calculation; static security headers and optional offline shell.

## What is not a Pages static runtime

The repository retains Node/Linux research gateway, Obscura renderer, PDF sandbox, database recovery, broader source-search adapters and private Worker code. Connecting main to Pages does not start those processes or deploy the guide peer, create storage, establish a private service binding, or enable a funded model route. Direct browser public reads are subject to CORS, bounded content types and explicit one-use approval; they cannot impersonate unrestricted browser rendering. Static Pages still has no browser PDF text/raster pipeline. The host-backed research panel must report unavailable if its separate trusted service is not configured. Do not expose an arbitrary URL proxy to work around these limits.

The isolated `deploy/sutra-pages` private-worker ingress is an optional separate deployment profile. Keep publisher inference disabled until its quotas, service binding, caller origin and operator credentials have been verified. It is not required for the standalone Pages browser build.

## Post-deploy checks

Open the exact hostname Cloudflare assigned to the deployment (currently expected to be `https://sutra-c70.pages.dev/` unless the desired hostname becomes available) in a clean browser. Check the DevTools network/console, first paint, OCR on a small English image, local computation, portable replay/challenge/revision, canonical browser manifest/runtime and approved BYOK with a CORS-capable endpoint. Check the manifest and knowledge JSON response content types/CORS; deny an external peer contact and verify no request occurs. Inspect deployed SHA/build logs before calling this candidate production-tested.

The configured guide hostname is a candidate only until retained HTTPS/CORS observations and an actual consented cross-origin execution exist. Public interoperability involving a separate guide therefore remains a release evidence gate. A loopback fixture or mocked model in CI is not proof of live external execution. Do not conflate source digest integrity with factual verification.

No automatic release or Cloudflare mutation is performed by this repository build.
