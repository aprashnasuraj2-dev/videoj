# SUTRA V3 defect register — initial Project Ascension recovery

This register records observed architectural/deployment defects separately from feature ideas. A defect is not closed by source code alone.

## V3-D001 — host research path was absent from the public Pages origin

**Severity:** P0 judged-core capability  
**Status:** **partial/open — bounded discovery recovered 2026-11-30; public Tier-A source retrieval not yet accepted**  
**Evidence class:** PUBLIC_HTTPS + Cloudflare deployment metadata + Cloudflare Worker telemetry  
**Evidence record:** `docs/sutra-v2/evidence/V3-PUBLIC-RESEARCH-2026-11-30.json`

Verified recovery:
- Public Pages deployment `dfecdb42-5157-4350-b229-27261e3761b6` serves V3 static build `a7000ace191c2e364ceee3e461c08f59da2aa4ce` with `uses_functions=true`.
- Same-origin Pages Functions expose only the four exact research routes and bind privately to `sutra-api-private`; Workers.dev and preview URLs are disabled.
- Private Worker release source is `021b9657b96e741a0e06936855fa7128b1250424`; inference remains disabled.
- Production research budget is 200 sessions/day global, 20/client/day, 2 concurrent sessions, max provider fan-out 3.
- No Brave/Tavily credential exists. `generalWeb=false`; broad general-web discovery is **not** claimed.
- A public Chromium run used the visible default `auto` path with query `machine learning`, selected release-qualified Crossref, returned three real DOI discovery rows, recorded 2,192 upstream bytes, and completed with no provider failure or browser console error.
- Cloudflare trace `56e87032203e5bea7de766d7949b09a0` binds the accepted browser operation to `/research-reserve` 200 → `/api/research/web/auto/start` 200 → `/research-release` 200.
- Wrong-session and arbitrary-fetch negative controls returned 403 and 400 respectively without quota subcalls.
- Earlier public diagnostics are retained rather than hidden: Wikipedia/Semantic Scholar/OpenAlex failed; arXiv returned no rows; Europe PMC later timed out in a multi-provider default run. Those routes are not advertised in the production release.

**Original mechanism:** the UI exposed a same-origin host research control while the production Pages deployment had no `/api/research/web/*` service. The browser-only fallback was intentionally narrower.

**Recovery boundary:** the original missing-service failure is recovered for bounded discovery: a clean public browser completes a real search through the deployed service and receives logged provider-returned URLs. **V3-D001 itself remains partial/open for the broader research claim.** Crossref rows are discovery metadata, not retrieved target evidence, and therefore cannot close source retrieval or evidence admission.

**Current Tier-A continuation:** branch `feat/sutra-v3-ascension` now contains a guarded Cloudflare Browser Run retrieval candidate plus unit/Chromium acceptance fixtures. The production Worker remains search-only because `SUTRA_ENABLE_BROWSER_RETRIEVAL=false`; live Browser Run acceptance is also pending after the account returned a Browser Run acquisition quota response on 2026-11-30. The candidate must not be enabled until public HTTPS negative controls and multi-site retrieval succeed. This still does **not** close `WEB-004` (broad general-web discovery), `WEB-006` public host exact-URL retrieval, `EVAL-004`, or `DONE-005`.

**Rollback:** prior production deployment is `83ccd5ba-e9c3-44ea-b5d3-8df083191b60` at source `92cd97299a4d23372d3d0dfb7374d52379c99939`; use deployment ID plus project configuration as rollback authority rather than assuming a deployment hostname alone is immutable API evidence.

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

## V3-D005 — Tier-A release qualification remains blocked

**Status:** open; no candidate deployment or promotion. The existing canonical discovery path passed a fresh Chromium run (46368369813), returning three Crossref results and no provider failures. The tested production source was `a7000ace191c2e364ceee3e461c08f59da2aa4ce`, not the V3 candidate. Browser Run quota and live runtime negatives remain unresolved; the static Worker candidate also requires actual HTTPS acceptance. A malformed knowledge-workflow YAML flow list was identified and repaired; the corrected exact-head workflow must execute successfully. Broad web credentials and live inference remain absent. Preserve V3-D001 partial/open and all existing completion gates. See `evidence/V3-TIER-A-QUALIFICATION-BLOCKED-2026-11-30.json`.

## Operator-authorized release scope — 2026-11-30

Public API smoke run [46371350450](https://github.com/aprashnasuraj2-dev/videoj/actions/runs/46371350450): Tavily 10 live results (12,097 bytes), Crossref 8 live results (2,181 bytes), wrong session HTTP 403. Gemini returned HTTP 200 but lacked a valid terminal SSE event; inference was disabled again. Both provider keys are encrypted Worker secrets. Production Worker deployment `9b0ef53c-91d9-4b7c-9199-de7e9bba57f0` / version `c83171c2-79f2-4bd7-bfd6-ae248c6c6098` retains search and disables inference. Search quota 25/day, 5/client/day. Operator requested skipping live LLM testing and direct main promotion; no inference, browser acquisition, or external evidence-qualification credit is taken. Existing earlier observations above are historical.
