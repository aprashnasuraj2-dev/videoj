# SUTRA V3 core-restructure qualification — 2026-12-13

> **Historical qualification record.** The Worker-first rollout wording retained later in this document describes the earlier v1 transition and is **superseded for PR #106** by the strict-pool order in `MASTER-CHECKLIST.md`: compatible candidate frontend first, verify it live/fail-closed, then strict Worker after valid provider admission records are confirmed. Do not execute the older ordering for PR #106.

This is the current engineering qualification record for the 13 December 2026 SUTRA Core plan. The authoritative requirements remain `SUTRA_Core_Engineering_Plan.pdf` pages 5–12. Earlier checklists are historical evidence only.

## Evidence rules

Acceptance is evidence-based. Use these labels only:

- **HISTORICAL** — valid observation from an earlier revision; useful context, not current-release acceptance.
- **AUTOMATED** — deterministic unit/browser/build evidence on an exact source revision.
- **CONTROLLED FIXTURE** — deterministic injected transport/peer/provider evidence; never relabelled live.
- **LIVE PREVIEW** — observation on an isolated deployed preview bound to a revision.
- **LIVE PRODUCTION** — observation on production bound to a revision.
- **BLOCKED EXTERNAL** — required live evidence cannot be produced without an unavailable external account/provider/publisher capability.
- **NOT VERIFIED** — no adequate evidence yet.

A source file, passing build, synthetic peer, or plain model completion is not by itself functional acceptance.

## Release identity

- Pre-reconciliation production source: `b338bb9b811eedf211208a9767647b474c13999c`.
- Pre-reconciliation Pages deployment: `686d2b44-a305-476f-b246-d6d51acb0dab`.
- Pre-reconciliation Worker deployment: `3bf7aef8-3639-4408-a589-76bdd3463d72`.
- Pre-reconciliation Worker version: `32831603-3bbf-4da1-b558-a3ae4e9f4d4f`.
- Reconciliation application/source-tree identity: `088cfdc879bc8d86d71a1fe788b91abc88f41939`.
- Release-reconciliation PR: **#103**.

The application/source-tree identity above includes the functional and regression changes. Later documentation-only commits may move the PR head without changing application behavior. The exact final PR head, merge SHA and deployment ID are recorded by GitHub/Cloudflare evidence attached to PR #103 rather than embedding a documentation commit's own SHA here.

PR #80 is excluded from this release.

## Current production observations before promotion

These observations are revision-bound to `b338bb9...`, not automatically transferred to the reconciliation candidate.

| Observation | Evidence class | Result |
| --- | --- | --- |
| Local 36-month comparison | LIVE PRODUCTION | A = 38,000; B = 38,400; Plan A saves 400; zero model calls |
| Public AI plain completion | LIVE PRODUCTION | Completed with exact `SUTRA_OK`; one model call, zero tools |
| Public AI exact comparison read | LIVE PRODUCTION | The planner invoked and completed the required local workspace tool |
| Public AI full decision run | LIVE PRODUCTION | Failed after the tool read during delegated analyst execution; no completed answer was admitted |
| Static manifest vs runtime status | LIVE PRODUCTION | Contradiction observed: static manifest said unavailable while `/api/status` admitted the configured publisher pool |
| BYOK live account | BLOCKED EXTERNAL | No already-connected SUTRA browser account is accessible in the available browser state; reconnecting solely for qualification is prohibited |

The decision-run failure is why this release removes *mandatory* second-agent participation from that local decision helper. The exact local read remains mandatory; analyst and critic remain available. Exact required peer participation is still enforced separately by the peer/comparison runtime.

## T01–T14 reconciliation

This table states what the source tree and already-observed evidence support. Final PASS/BLOCKED_EXTERNAL/NOT_VERIFIED disposition for the promoted revision is attached to PR #103 after exact-head CI and deployment.

| Task | Requirement focus | Current evidence before final promotion |
| --- | --- | --- |
| T01 | Reproducible baseline and fresh local/public/BYOK surface | AUTOMATED suites exist; current production Local and plain Public AI observed live; live BYOK is externally blocked as described above |
| T02 | Mode selection, late status, draft preservation, cancellation/recovery | AUTOMATED browser regressions cover late status, mode fences, draft preservation and no automatic submission |
| T03 | BYOK providers, discovery/manual/pools/custom endpoint/cancel/disconnect/no-secret | AUTOMATED/CONTROLLED FIXTURE coverage retained; live connected-account row only is BLOCKED EXTERNAL |
| T04 | Public route, streaming, usage, internal tool, cancellation, hosted deployment | Plain public route and internal tool reachability observed LIVE PRODUCTION on the predecessor; full predecessor decision run failed. Candidate adds direct grounded completion regression and requires new live acceptance |
| T05 | Isolated A/B with shared fixed route/model and no evidence leakage | AUTOMATED coordinator now binds routeRef + physical provider + physical model. Publisher-pool comparisons require the status-declared NVIDIA no-fallback pin; the logical `sutra/public-pool` alias alone is not accepted as model identity. |
| T06 | Exact required peer once, denial/digest/cycle/no fallback, identity pinned | AUTOMATED/CONTROLLED FIXTURE coverage; earlier live independent peer evidence is HISTORICAL until repeated on the final revision |
| T07 | Linked read receipt and sanitized export | AUTOMATED/CONTROLLED FIXTURE coverage; earlier live Deadline Desk MCP read is HISTORICAL until repeated on the final revision |
| T08 | Frozen-window scoring and deterministic integrity failures | AUTOMATED comparison/browser coverage including date/year and incomplete-pair rejection |
| T09 | Side-by-side comparison UI at 360px and 1280px | AUTOMATED browser coverage; final deployed desktop/mobile pass still required |
| T10 | Metadata/public fixture export and zero-network deterministic replay | AUTOMATED export/replay coverage including digest change and prior record import |
| T11 | Top actions and live lookup consent | AUTOMATED UI coverage; final live lookup remains revision-bound work |
| T12 | Reusable evaluation tests only; no recruiting/human outreach | AUTOMATED engineering scope only; human recruitment is explicitly outside this release |
| T13 | Deterministic unit/browser route, cancellation, evidence and pair checks | AUTOMATED suites retained; exact final head must be green |
| T14 | Identifiable build, preview/production, rollback | Current production identity and rollback targets are known; final Pages deployment and any preview limitation must be recorded after promotion |

## Controlled Public-AI comparison identity

The publisher pool is intentionally resilient for ordinary use: plain chat can prefer Groq, tool-bearing turns can prefer NVIDIA, and pre-stream fallback may select another configured route. Therefore `sutra/public-pool` is a logical service alias, **not** sufficient evidence that two comparison arms used the same physical provider/model.

For controlled comparisons only, runtime status may advertise an exact `comparisonRoute` bound to NVIDIA `nvidia/nemotron-3.5-lightning-30b-a3b`, request header `X-Sutra-Publisher-Route`, and `fallback:false`. The comparison coordinator freezes route reference, physical provider and physical model; both arms must match all three. The Worker accepts the pin only for that declared pool route and does not fail over a pinned request. Runtime status also advertises the exact `chat-groq-first-tools-nvidia-first/v1` routing policy. Rollout is intentionally asymmetric: deploy the new Worker first because the preceding frontend ignores additive status fields; the new frontend refuses an older Worker that lacks this routing-policy contract. Controlled comparisons additionally fail closed until the physical pin is present.

## Authorized preview ingress

The private inference Worker remains production-origin restricted. PR #103 adds a fail-closed Pages preview bridge whose authorization is generated during a non-`main` Cloudflare Pages build from the platform-provided immutable deployment URL and 40-character commit SHA. Only this project's eight-hex immutable preview hostname is accepted. The root Function injects that generated origin into the narrow ingress, which rewrites only a request whose URL and browser `Origin` match it to the canonical Worker origin. Main/production builds generate no preview origin, and another hostname or browser `Origin` cannot use the translation. Automatic previews are enabled only for the release branch during qualification and must be disabled again after production promotion.

This mechanism exists to satisfy live-preview qualification without widening the Worker's production origin allowlist, copying credentials, dashboard-injected runtime secrets, or reconnecting an account.

## Static capability versus runtime availability

The public manifest now states that a publisher route is **configured** and points callers to `/api/status` for current admission/capacity. It no longer hard-codes an availability claim. Runtime status remains authoritative for provider admission, quota and current capacity.

This distinction is intentional: configured capability is release metadata; operational availability is a time-varying runtime fact.

## Rollback record

Do not intentionally roll a healthy production deployment backwards merely to prove rollback.

- Pages rollback target before reconciliation: `686d2b44-a305-476f-b246-d6d51acb0dab`.
- Worker rollback target before reconciliation: deployment `3bf7aef8-3639-4408-a589-76bdd3463d72`, version `32831603-3bbf-4da1-b558-a3ae4e9f4d4f`.
- Cloudflare control-plane inspection confirms prior Pages deployments and Worker versions remain addressable/selectable.

## Historical evidence retained

Earlier live independent interoperability observations (including Deadline Desk and its same-origin read-only MCP) remain valuable evidence of architecture capability, but they were recorded on earlier product revisions. They are not silently promoted to current-release acceptance.

Likewise, earlier statements that Public AI was disabled were correct for the revisions/times in which they were recorded. They are historical, not current production truth.

## Final evidence location

PR #103 is the durable release evidence thread. After the exact final head is green and production is promoted, record there:

- exact tested PR head and merged `main` SHA;
- all triggered workflow names/conclusions;
- final Pages deployment ID and build identity;
- Worker deployment/version, or explicit confirmation that Worker source did not change;
- final `/build-info.json`, static manifest and `/api/status` observations;
- local, Public AI + internal tool, cancellation/recovery, desktop/mobile, export/replay observations;
- current Deadline Desk peer/read result or precise external blocker;
- BYOK live result or precise existing-account blocker;
- no-secret result and rollback IDs.

Do not declare the restructure complete from this document alone.
