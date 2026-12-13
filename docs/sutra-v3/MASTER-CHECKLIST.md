# SUTRA V3 master engineering checklist — 2026-12-13 reconciliation

## Authority

The sole engineering authority for this release is `SUTRA_Core_Engineering_Plan.pdf` dated 13 December 2026, pages 5–12. This file is an execution index, not a competing plan.

Current release-reconciliation PR: **#103**.  
Application/source-tree identity: `088cfdc879bc8d86d71a1fe788b91abc88f41939`.  
Pre-reconciliation production: `b338bb9b811eedf211208a9767647b474c13999c`.

PR #80 remains isolated and must not be merged into this release.

## Evidence discipline

For each requirement, accept only current **AUTOMATED**, **LIVE PREVIEW**, **LIVE PRODUCTION**, or a precise **BLOCKED EXTERNAL** result. Controlled fixtures are valid only for the behavior they actually exercise. Historical runs remain historical.

The final release matrix and deployment evidence are attached to PR #103 so documentation does not create a self-referential SHA loop.

## Required matrix

- [ ] **T01 Baseline** — exact build identity; Local/Public/BYOK surface; deterministic demos/network/studio/brief/outcomes/export.
- [ ] **T02 Routes** — disabled, pending, admitted, expired, unreachable, slow status; no unexpected dispatch; late status cannot override manual mode; draft survives; no auto-submit; useful recovery.
- [ ] **T03 BYOK** — every supported provider synthetic path; endpoint/model discovery/manual model/pools/preview/cancel/stale clearing/custom endpoint/synthetic disconnect/no-secret; one existing live connected account only if already accessible.
- [ ] **T04 Public AI** — real public run, streaming/usage, **real internal tool**, cancellation/recovery, hosted environment. Plain text alone is insufficient.
- [ ] **T05 A/B isolation** — fixed same route/model/rubric, shared budget, no evidence crossing arms, no late cancelled success.
- [ ] **T06 Exact peer** — explicitly selected peer runs exactly once; denial/missing name/digest change/cycle/no fallback; identity pinned before and after.
- [ ] **T07 Read evidence** — distinguish discovery/empty/records/no-read/failure/linked-read; export excludes raw tool arguments.
- [ ] **T08 Pair integrity** — route/model change, missing usage/arm, wrong 2024 date, conflicting year and omission become incomplete/incomparable where required.
- [ ] **T09 Comparison UI** — 360px and 1280px, attribution, unknown fields, focus and no horizontal overflow.
- [ ] **T10 Export/replay** — metadata-only export, public fixture pack, offline deterministic replay, changed digest failure, earlier execution-record import, zero network/model during offline replay.
- [ ] **T11 Visitor actions** — Find deadlines / Try locally / Use my key / advanced tools; consent before live external contact.
- [ ] **T12 Reusable evaluation** — engineering tests only; no hiring/recruiting/outreach/human-testing work.
- [ ] **T13 Deterministic verification** — unit/browser/build matrix, cancellation at approval/read/model phases, quota and slow status, no skipped assertion relabelled successful.
- [ ] **T14 Release** — identifiable build, preview/prod evidence, rollback record, synchronized static/runtime metadata and final visitor path.

Checkboxes remain intentionally open here: repository text is not the authority that marks itself passed. The immutable PR checks and final deployment evidence determine PASS/BLOCKED_EXTERNAL/NOT_VERIFIED.

## Known current facts

- Production Public AI is configured through `sutra/public-pool`; runtime admission is reported by `/api/status`.
- Current configured pool order is Groq `openai/gpt-oss-120b` then NVIDIA `nvidia/nemotron-3.5-lightning-30b-a3b`.
- A fresh production plain Public AI call on `b338bb9...` completed with `SUTRA_OK`.
- A fresh production decision review on the same revision completed the exact local workspace read but then failed during delegated execution. The reconciliation candidate therefore keeps the read mandatory while making analyst/critic delegation optional.
- No already-connected SUTRA BYOK account is available in the accessible browser state. Do not reconnect a real account just to fill this row.
- Earlier Deadline Desk live execution/read evidence is retained as HISTORICAL until repeated on the final revision.
- Static manifest capability and runtime provider availability are now separate concepts: the manifest declares configured capability; `/api/status` controls current admission.

## Release commands / exact-head gates

From repository root, exact candidate CI must exercise the plan-equivalent commands and current superseding browser suites, including:

```text
node --version
python3 --version
rustup --version
npm run build:pages
npm run test:knowledge
npm run test:investigation-browser
```

The current comparison/browser suites may supersede an obsolete proposed filename; do not add a redundant test solely to match a historical name.

## Promotion / rollback

Before promotion retain:
- Pages: `686d2b44-a305-476f-b246-d6d51acb0dab`
- Worker deployment: `3bf7aef8-3639-4408-a589-76bdd3463d72`
- Worker version: `32831603-3bbf-4da1-b558-a3ae4e9f4d4f`

If Worker source is unchanged, do not redeploy it. Promote Pages only after exact-head checks. Verify `/build-info.json`, `/agents/agent-manifest.json`, `/api/status` and the key production visitor path after deployment.

After engineering-testable T01–T14 are closed or precisely externally blocked, stop adding unrelated engineering surface and move to demo/product presentation.
