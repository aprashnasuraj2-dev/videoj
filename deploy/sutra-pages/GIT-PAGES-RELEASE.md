# SUTRA V3 — Cloudflare Pages release runbook

Current allocated main hostname: https://sutra-c70.pages.dev (project sutra). Reference peer: https://sutra-guide-hul.pages.dev (project sutra-guide; same-owner, not independent community adoption). Do not claim desired or unassigned hostnames. Prior production remains the rollback reference until an authorized promotion. Use a fresh isolated origin for the first V3 hosted qualification to avoid retired service-worker caches. Do not merge, switch aliases or enable inference simply because CI is green.

| Dashboard setting | Main V3 application | Reference peer |
| --- | --- | --- |
| Repository | aprashnasuraj2-dev/videoj | same |
| Production branch | main after approved promotion | main after approved promotion |
| Root | repository root | apps/sutra-peer |
| Build command | npm run build:pages | npm run build |
| Output | apps/sutra-v2/dist | dist |
| Build image | v3 | v3 |
| Node | 22.23.5 | 22+ |
| SKIP_DEPENDENCY_INSTALL | true | optional (no dependency install required) |

Main build installs the locked app dependencies, pins Rust 1.100.0, emits V3 browser/runtime/Core artifacts, checks contracts and excludes the old UI shell. No deploy command, secret or live provider contact occurs during build. Existing private Worker and Pages Functions are separately compiled/staged by the Cloudflare ingress workflow; the retained candidate includes disabled-inference policy and exact file fingerprint. Never copy prior Worker secret values to output or assume GitHub secrets configure Cloudflare. Preview and production bindings are distinct.

## V3 product surface
General-purpose composer, three modes, direct BYOK, explicitly selected local portable studio and one inspected external leaf in the bounded hybrid BYOK profile, per-contact approvals, completed role outputs, structured task briefs and portable living outcomes. No provider mode supports genuine local authoring/inspection and optional deterministic computation. Public AI has a configured same-origin publisher route, but static release metadata does not promise current availability. `/api/status` is authoritative for runtime admission, quota and provider capacity; an unavailable/expired runtime state must fail closed. BYOK remains a separate caller-owned route. No prior orbital UI or offline service worker is advertised. Runtime and Core SDK modules, licenses and release inventory remain included.

## Preview qualification boundary

Git-connected preview inference stays closed by default because the private Worker admits only the canonical production origin. During a non-`main` Cloudflare Pages build, `generate-preview-origin.mjs` accepts only Cloudflare's immutable eight-hex deployment URL for this project together with a 40-character commit SHA and generates that exact origin into the Functions bundle. The root Function injects that build-generated origin into the narrow ingress; the ingress translates only a request whose URL and browser `Origin` match it to the canonical Worker origin before the same-account service binding. Main/production builds generate `null`, no caller-selected destination is accepted, and wrong origins remain unmodified/refused. Automatic preview deployment must be returned to `none` after qualification.

## Exact release artifact family
The dedicated consumer job builds the actual application and detached Core SDK from the same source revision. Open Kit job builds the source starter/evidence/consent kit and detached V3 Workspace SDK; all are development candidates, not npm publication or certification. Cloudflare ingress job retains application, guide, private Worker, Functions and disabled-inference policy with fingerprint. Verify archive source revisions match, retain hashes and licenses, and keep candidate artifacts available through judging. No package credentials or public release automation is added.

## Ordered release gates
1. Exact revision: dedicated and broader workflows, candidate fingerprint and independent upstream conformance check. Record actual tested assets and licenses.
2. Owner-authorized provider catalog, exact preview plan and separately approved live request budget; review actual observations. Issued inference credentials only, not implementation/authorization codes. Strictly free Public AI must verify zero-charge conditions and bounded quota independently; account-owned paid BYOK remains separate.
3. Qualify isolated HTTPS preview with explicitly approved deployment and binding policy. Confirm no old service worker, exact build identity, both public publication origins, CORS, CSP, local experience, direct BYOK and consented hybrid runtime. Retain failures, not only happy paths.
4. Verify the actual no-key public route, a completed live internal-tool task, exact selected peer delegation/read, cancellation/recovery, daily capacity and valid admission renewals through judging. Use the existing bounded admission contract; never replace it with quota-only or assumed free access. Static manifest configuration is not runtime availability.
5. Confirm rights and entrant review, production binding/policy, rollback artifact and URLs. Promote only after mandatory gates pass. Record deployed revision, fingerprint and health observations; keep a rollback path. No Devpost submission until separate entrant review.

Do not claim successful production release from fixture execution, idle preview records or successful local build. See docs/sutra-v3/LIVE-QUALIFICATION.md, MASTER-CHECKLIST.md and DEVPOST-ALIGNMENT.md.
