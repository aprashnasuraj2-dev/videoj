# SUTRA Cloudflare Pages integration

This directory builds and verifies the production Pages artifact and its same-origin API binding.

## Topology

- Pages project: `sutra-agentic-web`
- Production origin: https://sutra-agentic-web.pages.dev
- Static source: `apps/sutra-v2/dist`
- Pages Function scope: `/api/*` only
- Private service binding: `sutra-api-private`

Ordinary static requests should not invoke the Worker. The Worker remains private behind the Pages binding.

## Build and verification

```sh
npm ci --prefix apps/sutra-v2
rustup toolchain install 1.100.0 --profile minimal --target wasm32-unknown-unknown
RUSTUP_TOOLCHAIN=1.100.0 npm run build:consumer
npm --prefix apps/sutra-peer run build
node deploy/sutra-pages/prepare.mjs
node deploy/sutra-pages/verify-build.mjs
```

Verification checks the static inventory, exact publication identities, security headers, API-only routes, guide CORS isolation, OCR asset bounds and release metadata. Wrangler packaging checks compile the Worker/Pages Function without embedding credentials.

## Runtime verification

Use `deploy/sutra-pages/check-public.mjs` only against an explicitly selected deployed origin. Verify build identity, agent artifacts, `/api/status`, ingress, CORS/CSP and the intended inference expectation. A source configuration or successful dry-run does not prove a deployed route is live.

For promotion/rollback procedure, use [GIT-PAGES-RELEASE.md](GIT-PAGES-RELEASE.md).
