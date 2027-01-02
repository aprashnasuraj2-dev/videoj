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

## Open Web expansion candidate (2027-01-01)

The directory snapshot covers 65 organizer-listed sites (63 readable manifests,
20 with at least one compatible graph). The separately retained live-GET and
scripted-adapter audit completed 15 distinct single-site runs and one three-site
run (Deadline Desk, GrantMesh, Brief Desk); five single-site runs stopped and
remain recorded. This is transport, schema, pin and dispatch evidence, not
live-provider research or third-party truth. Listings are not a permission
grant, and the browser re-inspects selected publications before inference.

The optional opportunity graph declares those three exact external URLs;
the base consumer remains closed. Two additional portable reasoning graphs
expose verification and computation roles; the separate public review module
and existing exact Core contract supply deterministic operations. The consumer
can select up to three external networks under unchanged 8-model-call,
6-tool-call, 14-total-call and 60-second ceilings. Recipes export only public
URLs and digest pins; restoration requires fresh explicit approval. This
candidate does not change provider secrets, order, quota or free-only admission.
Production claims require exact-head deployment and post-deployment checks.

## Submission readiness (phase 10)

The organizer's current [linking guidance](https://github.com/cognizant-ai-labs/agentic-web#connect-to-other-agent-networks)
requires exact direct network URLs in agent tools and origin-level entries in
`allowed_peers`. The optional opportunity graph now has exactly the three
corresponding allow-list entries with closed policy; the default consumer graph
still has no declared remote tools. The initial landing HTML advertises
`rel=agent-manifest`.

The official upstream `check_partner.mjs` at commit
`e6dff3da8360aa374c775ca04c8e79b584e14475` returned OK for all three live peers
on 2027-01-01, with warnings about bridge redirects, GrantMesh's invalid
`links.json`, and Deadline Desk's own-origin MCP. SUTRA's separate runtime
retains its stricter contact boundary. Map indexing and actual factual output
are distinct observations; the organizer map snapshot was still dated
2026-12-30.

Local tools now expose actual arithmetic, plan comparison and deterministic text
preservation actions without implying an offline LLM. A separate browser
fixture checks three-site selection, recipe restoration, pin drift refusal,
local arithmetic and source-detail review without real provider traffic.

## Release-candidate qualification (2027-01-02)

The latest organizer partner-check script independently accepted all five
networks in the locally served candidate publication; the optional opportunities
graph exposes exactly the three consent-gated partner tools. The decision graph
warns that its own-origin MCP is not independently consent-gated by the reference
caller. This is contract/transport evidence, not a production deployment.
The existing consumer, browser-matrix and Cloudflare ingress CI workflows now
also trigger on pushes to this candidate branch, retaining all original tests
and adding the new three-network/digest/offline fixture and all five public
network checks. This allows qualification even before a pull request exists.

A bounded synthetic request through the existing production ingress on 2027-01-02
returned `42` from NVIDIA (HTTP 200 SSE, 40 reported tokens, 6.8s end-to-end).
The status read alone took 5.8s; the earlier 5s run-admission deadline stopped
before model contact. The candidate now uses a shared 15s status window, with
no change to exact route attestations, provider order, quotas, or run budgets.
The Groq fallback was not deliberately forced against production.

## Post-submission hardening (2027-01-02)

Production was observed serving release `72bd6f90a7a3d2ccbf424c776e931db2f6c3a868` with all five network URLs and NVIDIA-first/Groq-fallback status. The prior main revision is preserved at `sutra/rollback-before-phase10-20270102`. An explicitly scoped synthetic session against the deployed publisher route observed successful NVIDIA completions for Deadline Desk and GrantMesh. The third peer (Brief Desk) had changed both artifact digests; the runtime stopped before executing its unreviewed bytes. Fresh inspection and a second bounded trial completed the first two specialists again but the third returned HTTP 400. A no-provider replay isolated the rejection to the nested remote tool schema lacking an explicit additionalProperties:false field required by the publisher relay. The candidate closes the isolated model-facing schema without modifying the upstream vendor, pinned graph, or consent boundary. All 278 runtime tests passed, including the new nested handoff test. A separate two-call live trial using the patched local runtime and production NVIDIA route completed the freshly inspected Brief Desk contribution and planner synthesis (HTTP 200 for both). The candidate updates the downloadable team recipe to the freshly inspected and individually live-tested Brief Desk pins; the dated directory audit remains historical. No completed single three-site live-provider run or factual research is claimed. No Groq fallback dispatch was forced.

The next candidate adds `review_source_details` to the same-origin action module and the cross-origin read-only bridge. This is the existing deterministic source-detail comparison, with bounded text-only input, explicit not-applicable and authority-none results, no retrieval, storage or model inference. The caller should submit only public or synthetic text; transport and semantic checks are not factual verification. This makes eight discoverable public actions alongside the already published 18 Core operations.
