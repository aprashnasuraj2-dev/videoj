# SUTRA Cloudflare Pages release runbook

## Production target

- Pages project: `sutra-agentic-web`
- Canonical origin: https://sutra-agentic-web.pages.dev
- Production branch: `main`
- Build command: `npm run build:pages`
- Output: `apps/sutra-v2/dist`
- Private edge service: `sutra-api-private` through the Pages service binding

The static application, private Worker and Pages ingress are separate release surfaces. Secrets never belong in the built artifact.

## Release sequence

1. Verify the exact source revision and build inventory.
2. Run the consumer, browser-matrix, knowledge, provider-approval and Cloudflare-ingress gates applicable to the change.
3. Build an isolated preview from the exact revision.
4. Verify `/build-info.json`, `/agents/agent-manifest.json`, `/api/status`, CSP/CORS, local mode, BYOK and explicitly approved external-network flows.
5. Verify publisher-provided inference only when an admitted route exists. Never infer provider entitlement from static metadata.
6. Record the previous known-good Pages deployment and Worker version.
7. Promote the exact tested revision to `main`; confirm Cloudflare reports a successful production deployment from the resulting main SHA.
8. Re-check production metadata and the bounded public path.

If production is inconsistent with the tested revision, revert to the previous known-good deployment rather than widening origin, provider, model or credential policy.

Fixture, preview and production observations are different evidence classes. A digest establishes byte identity only; remote content and model answers remain unverified unless separately established.
