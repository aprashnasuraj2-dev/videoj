# SUTRA engineering status

## Production

- Application: `apps/sutra-v2`
- Cloudflare Pages project: `sutra-agentic-web`
- Canonical origin: https://sutra-agentic-web.pages.dev
- Production branch: `main`
- `/api/status` is authoritative for publisher-provided inference admission and capacity.
- `/build-info.json` identifies the exact source revision used for each deployment.

## Architecture

The consumer is a static browser application backed by shared runtime, inference, consent, knowledge and workspace packages. The private edge service is reached through the same-origin Pages binding. Local deterministic operations do not require inference. BYOK calls go from the browser to the caller-selected provider. External agent publications are inspected and executed through the generic peer loader after explicit approval.

The production bundle is isolated from the retired frontend source tree by a build-time dependency check. Historical migration code that remains in the repository is not a production dependency.

## Release gates

A production change is expected to pass, as applicable: consumer unit/build/browser/accessibility tests; live-manifest interoperability checks; Chromium/Firefox/WebKit current-product smoke tests; runtime/inference/consent regressions; knowledge/replay checks; Cloudflare ingress and artifact verification; and provider approval/qualification checks.

CI establishes behavior only within the tested scope. Live provider entitlement, third-party factual accuracy and permanent external availability remain runtime observations.

## Current interoperability boundary

Five independently operated publications are release-gated through the generic peer path: Plainly, BacaJelas, VoiceLoom, Brief Desk and Deadline Desk. The two-peer consumer journey composes BacaJelas and VoiceLoom in one task. Brief Desk is separately qualified by entering its raw network URL rather than a curated shortcut.

## Documentation policy

Current engineering documentation lives in this directory. Superseded plans, scorecards, event-specific material and session logs are kept in Git history rather than the active tree.
