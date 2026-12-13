# SUTRA — core engineering restructure

**Authority:** SUTRA_Core_Engineering_Plan.pdf, 2026-12-13, pages 5–11, as amended by the owner. This is the only active engineering queue. Earlier checklists and progress registers are historical evidence. Reuse the active V3 application and shared packages; do not create a replacement frontend or parallel runtime.

**Source baseline:** `main` at `4444a6be10182fadb9eeecaf6dbe3deb8344bb97`.  
**Implementation candidate:** `173837d19bb3cd3233fd357c6d5d2950a681b8d6` on `feat/sutra-core-restructure`.  
**Review:** draft PR #98. Production remains unchanged.

## Work orders

| ID | Priority | Exit criterion | Engineering status |
|---|---|---|---|
| T01 | P0 | Reproducible source/test/deployment baseline with unavailable prerequisites recorded. | COMPLETE |
| T02 | P0 | Selection, availability and run state separated; safe local first visit; draft survives changes; stale status cannot override manual choice. | IMPLEMENTED · CI PENDING |
| T03 | P0 | Preserve provider, endpoint, model, credential/disconnect, catalog, pools, hosted sign-in, paid opt-in and limits. | IMPLEMENTED · CI PENDING |
| T04 | P0 | Existing public route, admission, expiry, quota, usage, streaming and cancellation qualified; no visitor fallback. | IMPLEMENTED · LIVE DEFAULT BLOCKED |
| T05 | P0 | Immutable isolated A/B plan with fixed route/model, independent state, shared budget and cancellation. | IMPLEMENTED · CI PENDING |
| T06 | P0 | Exact selected peer is pinned and invoked once before synthesis; denial/change/limits preserved. | IMPLEMENTED · CI PENDING |
| T07 | P0 | Successful declared peer reads produce bounded run-linked receipts; discovery/failure/raw rows stay distinct. | IMPLEMENTED · CI PENDING |
| T08 | P0 | One frozen 28-day board reference scores both answers; duplicate/expired/ambiguous handling; fixed date check. | IMPLEMENTED · CI PENDING |
| T09 | P0 | Accessible side-by-side result with neutral delta, source/read, route, usage and 360/1280 reflow evidence. | IMPLEMENTED · CI PENDING |
| T10 | P0 | Redacted versioned metadata export plus digest-pinned public fixture and zero-network offline replay. | IMPLEMENTED · CI PENDING |
| T11 | P0 | Find deadlines / Use my key / Try locally + general composer; controlled comparison uses existing runtime. | IMPLEMENTED · LIVE PUBLIC EVIDENCE BLOCKED |
| T12 | P1 | Existing detached kit exposes the same deterministic checks and a licensed synthetic fixture. | IMPLEMENTED · CI PENDING |
| T13 | P0 | Unit/build/Chromium regression coverage makes comparison guarantees mandatory and retains evidence. | IMPLEMENTED · CI PENDING |
| T14 | P0 | Identifiable candidate, exact checks, live-vs-fixture record and rollback; no promotion without authority. | CANDIDATE ASSEMBLED · CI/LIVE BLOCKED |

## Invariants

- Keep `apps/sutra-v2/`, `executeSession`, `runNetwork`, the current consumer shell and the shared runtime, inference, consent, workspace and knowledge packages. Extend rather than duplicate them.
- Preserve Local Core, Public AI, every registered BYOK integration and both published networks.
- Comparison uses one explicitly selected peer and two sequential isolated arms. The task, rubric, provider/model route and root graph are frozen. The pair has a **shared 12 model+tool call ceiling**; the stricter per-arm limits of eight model and six tool calls still apply. No whole-pair auto retry.
- The model provider can receive the task/instructions. The independent publisher receives only explicitly approved contacts. Peer graph loading never chooses the caller provider.
- Discovery is not a read; a manifest is not participation; a peer answer without a validated board call is not a source read.
- Raw board rows exist only in the opt-in run-local evaluation buffer. Metadata export carries bounded read receipts/digests, not the prompt, model answer, credential, tool arguments or raw rows.
- Missing usage is `Unavailable`, not zero. A changed route/model, missing arm or failed source reference makes the pair incomplete rather than comparable.
- Engineering verification is automated. Hiring, recruitment, outreach, participant acquisition and human-testing deliverables are outside this engineering queue.
- No paid fallback, production/DNS mutation, secret exposure, merge, deployment or submission is authorized by this checklist.

## Release boundary

A passing local/fixture path proves only that the product implementation works under the tested conditions. It does not prove live public inference, publisher truth, provider entitlement, judging-period capacity or formal competition acceptance.

T04 and the live-public portion of T11/T14 remain blocked until an authorized hosted candidate demonstrates a real default completion and tool/peer path without a visitor key under current admission/capacity evidence. Do not substitute Local, BYOK or a scripted fixture for that evidence.
