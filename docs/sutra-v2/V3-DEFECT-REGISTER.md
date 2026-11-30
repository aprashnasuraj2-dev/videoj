# SUTRA V3 defect register — initial Project Ascension recovery

This register records observed architectural/deployment defects separately from feature ideas. A defect is not closed by source code alone.

## V3-D001 — host “Search the web” path is not deployed on the public Pages origin

**Severity:** P0 judged-core capability  
**Status:** source-side recovery implementation active; public deployment and clean-browser acceptance still required  
**Evidence class:** repository + Cloudflare deployment metadata

Observed facts:
- Production `sutra-c70.pages.dev` is a static Cloudflare Pages deployment with `uses_functions=false`.
- Its current production source is `main` commit `92cd97299a4d23372d3d0dfb7374d52379c99939`.
- The host panel calls same-origin `/api/research/web/*`.
- The richer research stack exists in `packages/sutra-research` and supports Brave, Tavily, OpenAlex, Crossref, Europe PMC, Semantic Scholar, arXiv and Wikipedia.
- The static browser fallback implements exact CORS URL reads plus English Wikipedia search only and explicitly says it is not general web search.
- The checked-in SUTRA Worker is a separate service; inference is disabled by default and it does not make the static Pages project a deployed research host.
- V3 branch commit `2ce96618767cffb13d4d3443eb5011192f1e286d` adds a Worker-safe search-only adapter around the shared provider/router contract. It uses fixed provider origins/paths, bounded responses/timeouts, server-side optional Brave/Tavily credentials, zero-key scholarly/public providers, and no arbitrary URL relay. This is source implementation, not public evidence. The V3 adapter also reuses the existing Durable Object authority for server-enforced research-session quota, caps automatic fan-out at three providers, fails closed when quota governance is absent, and uses non-following manual redirect handling compatible with Workerd.

**Mechanism:** the UI exposes a host research control whose required same-origin service is absent from the deployed static Pages architecture. The browser fallback is intentionally limited, so it cannot satisfy the “broad web search” product claim.

**Acceptance:** a clean public browser completes a real supported search through a deployed, bounded research service or the product removes/changes the host claim until such service exists; returned URLs and passages must be actually retrieved and logged.

## V3-D002 — live inference is not yet a public judge-usable capability

**Severity:** P0 Stage-One/technology  
**Status:** open  
**Evidence:** public manifest advertises direct BYOK support, but current public Provider Lab/local council paths include synthetic/local rehearsal and the checked-in Worker keeps inference disabled.

**Acceptance:** at least one authorized provider-backed browser trace proves model-selected tool → validated arguments → actual tool result → evidence-dependent next step → workspace update, plus a bounded judge route that requires no paid account or personal key.

## V3-D003 — V3 deployment provenance was previously implicit

**Severity:** P1 release correctness  
**Status:** implementation active  
**Fix on V3 branch:** generated `build-info.json` plus browser build-information surface; exact-head CI pending.

**Acceptance:** build metadata is deterministic, included in release inventory, displayed unobtrusively, and the public production deployment SHA matches the intended release candidate.

## V3-D004 — Cloudflare preview deployments are intentionally disabled

**Severity:** informational / release workflow constraint  
**Status:** known constraint  
**Evidence:** both SUTRA Pages projects have `preview_deployment_setting: none`; V3 branch pushes are skipped by Cloudflare.

**Consequence:** V3 pre-merge browser evidence must come from GitHub/Playwright against the exact branch build. Public HTTPS candidate testing requires an explicitly approved deployment/promotion workflow; branch existence is not public evidence.
