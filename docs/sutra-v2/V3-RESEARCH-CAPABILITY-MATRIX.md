# SUTRA V3 research capability / deployment matrix

Audit date: 2026-11-30  
Audited branch: `feat/sutra-v3-ascension`  
Current audited head before this document: `d43ad599c806d1d141802cb91a9fe764f682751b`

This matrix separates source implementation, verification, runtime compatibility and public deployment. A green discovery adapter does not imply source retrieval; a local renderer does not imply a public browser service; a retrieved extraction does not imply reviewed/admitted evidence.

| Capability | Primary source | Implemented in source | Unit / integration coverage | Browser-capable locally | Requires Node / native host | Cloudflare Worker compatible | Cloudflare Browser Rendering compatible | Currently public | Missing deployment / acceptance |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Tier B fixed-provider discovery | `services/sutra-api/research.js`, `provider-contract.js` | yes | yes; Worker unit tests + Chromium Worker contract | yes, through same-origin API | no | **yes; deployed** | not required | **yes** | broad discovery still needs Brave/Tavily or equivalent credential/admission |
| Node provider discovery pool | `providers.js`, `research-source-router.js` | yes; Brave, Tavily, OpenAlex, Crossref, Europe PMC, Semantic Scholar, arXiv, Wikipedia | yes | yes through local research workspace | **yes** because transport is pinned Node HTTPS/DNS | no as written | discovery itself does not need rendering | no | deploy a trusted host or keep Worker adapter as Tier B |
| Browser-direct exact public URL | `apps/sutra-v2/src/browser-public-web.js` | yes | yes; real Chromium fixture journey | **yes** | no | browser-side, not Worker-dependent | not required | **yes** | limited by browser CORS; redirects refused |
| Browser-only Wikipedia discovery/read | `browser-public-web.js` | yes | yes; Chromium | **yes** | no | browser-side | not required | **yes** | deliberately limited-domain; never general-web claim |
| Tier A pinned static HTTPS retrieval | `pinned-public-http.js`, `document-reader.js`, `dynamic-public-route-policy.js` | **yes** | yes; URL/DNS/redirect/reader/frontier coverage | yes through loopback research workspace | **yes** | **no**; depends on Node DNS/TLS socket pinning | not directly; Browser Rendering is a different network boundary | no | deploy trusted compatible Node host without weakening DNS/public-IP/redirect controls |
| Static HTML/text/JSON/CSV extraction | `document-reader.js`, `html-parser*.js` | yes | yes | yes through host | yes in current composition | extraction core may be portable, acquisition is not | can consume a bounded rendered DOM through a new adapter | no through public host | public retrieval boundary missing |
| PDF text/OCR acquisition | `pdf-parser.js`, `pdf-intelligence.js` | yes | yes; Linux sandbox + hostile/isolation integration | yes through compatible local host | **yes; Linux + Bubblewrap/Poppler/Tesseract** | no | no equivalent currently implemented | no | separate compatible Linux research host required |
| Obscura development renderer | `obscura-adapter.js` | yes | yes | yes through local host | **yes; Node + native Rust binary** | no | no; different engine/boundary | no | intentionally development-only |
| Obscura production renderer | `obscura-production.mjs`, `obscura-egress-proxy.mjs` | **yes** | **yes; native Rust integration under netns/Bubblewrap/egress proxy** | yes on compatible Linux host | **yes; Linux namespace/firewall/native runtime privileges** | no | not as written; Browser Rendering would be a separate implementation | no | production host/runtime and public HTTPS integration absent |
| Local autonomous research host | `local-workspace-gateway.js`, `research-workspace.mjs` | yes | yes; browser orchestration + host tests | **yes** | **yes** | no | could delegate only rendering through a separate binding, not run as-is | no | trusted deployment target, tenancy/auth/recovery decisions |
| Public search/discovery adapter | Pages Function → private `sutra-api` Worker | **yes** | yes; Worker, ingress and public Chromium evidence | **yes** | no | **yes** | no renderer binding in current contract | **yes** | currently search-only: `fullTextFetch:false`, `jsRendering:'unavailable'` |
| Guarded Cloudflare Browser Run Tier A candidate | `services/sutra-api/browser-run-retrieval.js`, `services/sutra-api/research.js` | **yes, candidate** | unit + Chromium fixture coverage added; exact-head CI must pass | source is Worker-compatible; live service session not yet accepted | no Node requirement | **yes, via Browser binding** | **yes, Browser Run session guardrails** | **no; deployment flag remains false** | live Browser Run quota currently blocks session acquisition; positive/negative multi-site public acceptance still required |
| Extracted-source evidence handoff | `web-source-handoff.js`, `browser-web-source-handoff.js` | yes | yes | **yes** | no for browser-source path | frontend-compatible | compatible after renderer result is normalized | partially public | public host retrieval must feed the same unverified → review → admission path |
| Evidence review/admission separation | research reports + knowledge/source provenance UI | yes | yes across research/browser/knowledge suites | yes | mixed | mixed | renderer must not bypass it | yes for existing source paths | public Tier A result must remain unverified until explicit review/admission |
| Browser agent / external network execution | `external-network-explorer.js` and browser agent runtime | yes, separate concern | yes | yes in tested runtime paths | mixed | not the Tier A research boundary | separate from rendering | partially public/candidate | NET/PEER Stage-One acceptance remains distinct from V3-D001 research retrieval |

## Findings

1. **The strongest existing retrieval implementation is not the deployed Worker.** The Worker is a bounded search/discovery adapter. It intentionally returns discovery metadata and exposes neither arbitrary target-document fetch nor JavaScript rendering.
2. **SUTRA already has a real Tier A static retrieval boundary.** `pinnedPublicHttp` performs public-DNS admission and a pinned TLS connection; `document-reader` adds robots, redirect, media, byte, domain, cancellation and provenance controls. It is Node-host specific.
3. **SUTRA already has a stronger rendered-page candidate.** `obscura-production.mjs` runs the pinned Obscura binary inside a Linux network namespace and Bubblewrap boundary whose only egress is an exact-host CONNECT proxy with public-address checks and byte metering. It is verified in CI but not deployed publicly.
4. **Static Pages already preserves Tier C.** Direct credentialless browser retrieval works for CORS-enabled public HTTPS resources and stays separately approved and unverified.
5. **Cloudflare Browser Rendering is not an existing SUTRA capability.** It may be added as a separate constrained Tier A boundary, but must not be represented as equivalent to the Node pinned transport or production Obscura until its own egress, redirect, subresource, timeout, byte, provenance and negative controls are proven.
6. **PR #75 has no known unaccounted research capability.** The current reconciliation records 120/136 paths byte-identical and 16 intentional supersets/fixes/governance exclusions; its Phase-2 research/Obscura/PDF/persistence work was reconciled into PR #76/main and remains present on V3.
7. **Current public truth:** scholarly/public discovery is deployed; broad general-web discovery is not configured; public host target-document retrieval is missing; public browser-rendered retrieval is missing.

## V3-D001 / checklist interpretation

Do not allow one provider-search test to satisfy all layers. Track independently:

1. provider discovery,
2. broad general-web discovery,
3. exact URL retrieval,
4. browser-rendered retrieval,
5. source extraction/provenance,
6. evidence review/admission.

The prior narrow closure of V3-D001 for bounded public discovery does not close the broader research target. The product may claim only what the deployed layers actually support.

## Post-audit implementation update — 2026-11-30

The audit was intentionally committed before modification. After that gate, V3 added a **guarded Cloudflare Browser Run Tier-A candidate** in `services/sutra-api/browser-run-retrieval.js`, integrated through `services/sutra-api/research.js`, with unit coverage and a Chromium approval-UX fixture. It is gated by both a Browser binding and `SUTRA_ENABLE_BROWSER_RETRIEVAL=true`; the checked-in private Worker config leaves that flag **false**.

The candidate is narrower than the Node/Obscura host: it uses exact-host Browser Run guardrails, blocks cross-host subresources and heavy resource classes, accepts no caller JavaScript/authentication, caps requests/extracted text/observed transfer, records final URL + digest + retrieval mode, and emits `RETRIEVED_UNVERIFIED`. It does **not** claim Node-equivalent DNS/IP pinning. A live Browser Run session could not be acquired during this continuation because Cloudflare returned HTTP 429 with a long retry interval; therefore no public Tier-A acceptance or enablement credit is taken.

A second, narrower Tier-A candidate now exists for **static exact-URL retrieval**: `services/sutra-api/worker-public-retrieval.js` performs an approved HTTPS GET through the Cloudflare Worker outbound HTTP path, refuses credentials, non-HTTPS targets, IP literals/private-like hostnames, cross-host redirects and unsupported media, caps response bodies at 768 KiB, parses HTML without executing page JavaScript, and records the actual retrieved response-body digest plus extracted-text digests. This path reuses the mature shared HTML parser and the same `source_1` unverified evidence-handoff contract.

The static Worker path is architecturally distinct from the Node pinned reader. Its egress policy records `publicInternetOnly:true` and `dnsIpPinning:false`; it must not be described as Node-equivalent DNS rebinding protection. The checked-in candidate configuration sets `SUTRA_ENABLE_STATIC_RETRIEVAL=true`, but the deployed production Worker does not enable this route. The source flag is not production acceptance. Unit/integration coverage is present, including static-first UI behavior and an explicit static-failure → separately reviewed Browser Run fallback. Public deployment/HTTPS acceptance credit is **not** taken until exact-head CI and release acceptance pass.

Browser Run also now has an independent admission budget (20/day, 3/client/day, 1 concurrent, 20 s minimum starts in the candidate config) rather than sharing the 200/day search budget. This prevents the rendered fallback from consuming browser capacity at the same structural rate as metadata discovery.


### Subsequent hardening and release gate

The rendered candidate uses a fresh context with service workers/downloads disabled, HTTPS exact-origin GET/HEAD routing, credential/header and resource restrictions, WebSocket denial, and redirect observations. The candidate remains disabled: Playwright request interception cannot establish pinned DNS/IP or guaranteed pre-transfer byte accounting, and live positive/negative acceptance is still required. Existing production discovery passed fresh Chromium; the candidate has not been deployed. See `evidence/V3-TIER-A-QUALIFICATION-BLOCKED-2026-11-30.json`.

## Live provider update — 2026-11-30

Public HTTPS API smoke run 46371350450 verified Tavily (10 results), Crossref (8 results) and wrong-session rejection (403). The earlier Crossref-only statements are historical. Gemini HTTP 200 did not yield a complete valid stream and was disabled. Production remains discovery-only; the operator requested main promotion with live LLM omitted. Static and rendered host retrieval remain separate unaccepted capabilities.
