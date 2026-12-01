# SUTRA pivot operational qualification — December 1, 2026

Supporting evidence for PIV-006/009/040/041/048/049/052. Not a parallel task queue; no authorization to enable services or submit.

## Observed production versus scenario capacity

Cloudflare account configuration was inspected read-only in the previous evidence record. Inference disabled; 2 daily calls, 1 per client, max 512 output tokens per call, 1024 daily tokens, 67584 daily input bytes, concurrency 1. Subscription access returned HTTP 403: actual billing plan and remaining quota are unverified. Worker/Pages settings are not proof of real remaining credits. Both public projects remained on baseline 70f3d0e; all new work is an undeployed PR.

Official documentation checked 2026-12-01:

- Cloudflare [Workers limits](https://developers.cloudflare.com/workers/platform/limits/) and [pricing](https://developers.cloudflare.com/workers/platform/pricing/): published free-tier 100,000 Worker requests/day, 10ms CPU/request; no claim this account uses that plan. Pages [limits](https://developers.cloudflare.com/pages/platform/limits/) distinguish static assets from Functions, which consume Worker quotas. Durable Object and other service allowances are separate. Check actual account billing and analytics before extrapolating.
- [OpenRouter free model catalog](https://openrouter.ai/collections/free-models/) and [pricing](https://openrouter.ai/pricing): published :free limits of 50 requests/day and 20 requests/minute, with higher allowance tied to purchased credits. A specific zero-priced model and route must be approved; openrouter/free may change model identity and is not an exact-model qualification route. No top-up authorized.
- [Groq rate limits](https://console.groq.com/docs/rate-limits): plan/model-specific request and token quotas; inspect actual account before claiming capacity. HTTP 429/remaining-limit headers are diagnostic, not proof of future availability. No account-specific remaining quota verified.
- [Sponsor repository](https://github.com/cognizant-ai-labs/agentic-web) and [official rules](https://cognizant-agenticweb.devpost.com/rules) describe Otari access/credits for eligible entrants and browser-capable hosted route. Do not assume credits were claimed or still available. [Otari docs](https://github.com/mozilla-ai/otari/blob/main/docs/api-reference.md) describe OpenAI-compatible route; compatibility, exact model, CORS and actual costs still require measurement.

Capacity bound, assuming only inference reservations and no other usage:

| Requests per complete task | Present global calls/day 2 | Present per-client calls/day 1 | Illustrative OpenRouter 50 calls/day |
|---:|---:|---:|---:|
| 1 | 2 | 1 | 50 |
| 2 | 1 | 0 | 25 |
| 3 | 0 | 0 | 16 |
| 10 | 0 | 0 | 5 |

These are optimistic integer upper bounds, not available capacity: inference is disabled, account plan unknown, token limits and prior traffic can reduce each bound. A two-call tool challenge cannot fit the present one-call/client quota. Even if funded, 20 independent judge tasks at 3 calls each require at least 60 reservations, exceeding a 50/day shared route. Browser BYOK shifts provider quota to the caller and does not establish keyless judge access. Never silently substitute a provider, route or model.

## Exact candidate technical preflight

Use the existing release CI validator with a separate pivot profile. The old learner release materializer binds historical content packs and is not the current execution authority. Do not repurpose its evidence to certify this pivot.

Collect authenticated GitHub API run/job metadata for the exact PR head (name, ID, head SHA, status, conclusion; each job name, ID, run ID, head SHA where available, status, conclusion). Supply an array to:

`node tools/sutra-evaluation/pivot-candidate-ci-cli.mjs <exact-head> runs-with-jobs.json`

Required profile: 16 workflows / 28 jobs, including actual Pages root build, full browser matrix, historical regression, pivot observation scorer, workspace browser, sponsor/neutral compatibility, and read-only production probe. Missing or skipped work, duplicate IDs, stale heads and unknown exact runs fail. Technical pass is necessary but insufficient; the read-only public probe describes the older deployed revision.

The existing build-contract tests independently verify every distributable byte against release-inventory.json, compile metadata, public graph/SDK and offline verifier. Preserve those artifacts and separate expected pins. Run `node docs/sutra-v2/tools/pivot-checklist.mjs --json` to report the actual 52-gate dependency state; the tool rejects cycles, absent/duplicate gate IDs and acceptance before dependencies. It never changes a status. The one active gate remains PIV-009.

## Explicit external dependency order

1. Owner approves provider endpoint/model and actual credit/budget terms; enter credentials only in memory in candidate Model Studio. Export separate connection and two-call tool receipts for one healthy provider plus two additional configurations, retaining failures. Run local receipt verifier; external non-intercepted observation and exact account evidence still required.
2. Qualify PIV-009, then model studio, adaptive runtime and dependent tool execution against that exact provider. Record healthy model latency (PIV-040) and confirmed account limits/terms (PIV-041). Do not treat a 2-call probe as a representative full task benchmark.
3. Prepare keyless judge route with explicit authorization and bounded reserve; verify actual public candidate only after release approval.
4. Conduct the matched tool-enabled computational comparison (PIV-044) and exact-build automated product/integration maturity acceptance (PIV-045/046) under the revised [protocol](PIVOT-OBSERVATION-PROTOCOL.md). No recruitment or simulated human/developer observations; actual public HTTPS qualification remains separate.
5. Owner confirms eligibility, permissions, distribution rights and free judging-period access. Review actual artifacts/metrics and public release, then record human-narrated demo and final evidence map/dry-run. No automatic release or submission.

No live provider call, plan purchase, deployment, outreach, or submission in this audit.

## Operator-only real browser qualification

After building an exact clean candidate, generate a plan without reading any provider credential:

`node apps/sutra-v2/qualify-browser-provider.mjs --plan openrouter <exact-model-id-ending-:free> verified_free_only <owner-authorization-ref>`

For Otari or Groq use the exact provider preset, exact model ID, and `approved_credits_or_cost` only after independently checking the account and approving bounded cost/credits. No generic OpenRouter auto/free router or arbitrary URL is admitted. The free-only label does not verify actual current billing; check the exact model and account first.

The plan binds clean checkout revision, full build inventory digest, endpoint hash, maximum three POSTs (1 connection + 2 native tool), 288 requested output tokens, per-request input limits and no retries/fallback. To execute, the authorized operator supplies the credential through the local environment variable `SUTRA_BROWSER_QUALIFICATION_KEY` (never in command line, commit or chat) and runs:

`node apps/sutra-v2/qualify-browser-provider.mjs --execute --approve-provider-contact --approve-estimated-cost --approve-plan <planPin> <provider> <exactModel> <costMode> <authorizationRef>`

The script rejects dirty checkout or build digest mismatch, serves the actual candidate on a loopback port, drives the real Model Studio, allows only the exact provider endpoint and bounded POSTs, never fulfills or substitutes external responses, and retains downloaded synthetic receipts and offline validation. No credential, full endpoint, raw model response or private workspace is exported. Failed connection prevents the second stage. Preflights may be internal to Chromium. A successful report still requires review of authentic non-intercepted execution, authorized account, model identity and cost evidence. Ordinary CI validates only the plan and fixture paths, never executes this script against a provider.

## PIV-005 technical distribution audit (open)

The exact tesseract.js-core 5.1.1 source tree references nine native submodules. Ten license/notice files are retained with exact upstream commits and Git blob hashes under `apps/sutra-v2/third-party-notices/ocr-native/`. The libtiff notice is taken from an exact-commit mirror; OpenLibm includes LGPL-covered code. Native source presence does not prove which objects are linked into the shipped WASM. The build now retains available root license/notice files from the full non-dev lock closure (16 packages at this revision), verifies exact installed package identities, and records missing or mismatched metadata for review. All copied notices and their manifest are covered by the existing release byte inventory. Exact traineddata lineage, native binary composition, source/relinking obligations, additional toolchain notices, participant eligibility and owner distribution approval remain unresolved. Do not promote PIV-005 solely from notice collection.

## Current owner-approved BYOK-only scope

The earlier real-provider sequence is optional operator research only. No repository secrets read or used. No hosted inference requirement or quota assumption. Ordinary CI uses synthetic intercepted responses and exact local computation. The deterministic project must be public, keyless and freely testable; model-assisted work is optional caller-funded BYOK and unverified for specific live routes. Gemini uses Google's documented OpenAI-compatible base https://generativelanguage.googleapis.com/v1beta/openai; Groq uses https://api.groq.com/openai/v1. CORS, model availability and pricing are not certified by protocol tests. Account-level subscription HTTP 403 remains an explicit unknown, not a claim of available quota. The previous provider-focused performance and matched model requirements are superseded by the current checklist.

## Exact keyless public release rehearsal (new candidate)
After the retained candidate has been qualified and explicitly authorized for both public deployments, check out its exact revision and extract the trusted ingress artifact (pages, guide, worker, functions.mjs, policy.jsonc, fingerprint.json). Independently obtain the expected fingerprint SHA-256 from the exact candidate job; do not trust an unpinned file supplied by a publisher. With the pinned Playwright toolchain installed, run:
```sh
node apps/sutra-v2/test/pivot-release-browser.cjs --public /path/to/retained-candidate <40-char-revision> <64-char-fingerprint-sha256>
```
The command is read-only, fixed to the two configured HTTPS origins, rejects mismatched identity before the browser journey, verifies exact observed static bytes, loads/validates the actual published graph, dispatches a registered same-site read action, obtains three separate approvals for the external observation, confirms immutable parent and correct child, and independently replays parent/child while rejecting a stale report. It retains screenshots and receipt JSON; failures are retained. Ordinary CI uses the same code with actual built local Workspace and Guide bytes and **no** live-provider fixture or paid contact. The tool does not run a live model agent loop, so even a successful public report is not full sponsor conformance or PIV-006 acceptance. No release authorization, final legal declaration, or submission is implied.

## Latest rehearsal and owner handoff
Exact 9bfa608aa36dfbf77d676db4f6a3d61a0899f6e1 passed local preflight; use the [submission dossier](PIVOT-SUBMISSION-PACKET.md) for current release order and draft fields, not the historical live-provider sequence above. The next candidate expands actual downloaded proof and separately records local/public output. PIV-005 model reference bytes matched; native linkage and owner eligibility still open. No release or model contact authorized.
