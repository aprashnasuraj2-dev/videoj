# Phase 2 → master PR #76 reconciliation

Status: **candidate reconciliation; exact-head CI required before closure credit**.

Source: PR #75, `sutra/v2-phase2-closure-reconciled-20261129` at `f2b8e16e0157d2514018a79a338f197a55705a7d`.

Target: PR #76, `sutra/master-corrigible-knowledge-web-20261129`.

A recursive blob comparison of the 136 paths changed by PR #75 against the target branch found **120 byte-identical paths**. The remaining 16 are intentionally different for the reasons below. This document is provenance, not a claim that either branch is releasable.

| Path | Master decision |
| --- | --- |
| `.github/workflows/sutra-v2-knowledge.yml` | Superset: retains Phase-2 acceptance jobs and adds Corrigible Knowledge publication/conformance checks. |
| `apps/sutra-v2/index.html` | Manual merge: retains Phase-2 public research journeys and adds the first-class Corrigible Knowledge workspace; no generic-chat regression. |
| `apps/sutra-v2/src/orbit.css` | Superset: retains narrow-viewport OCR control hardening while newer orbital presentation remains authoritative. |
| `apps/sutra-v2/test/browser.cjs` | Manual merge: Phase-2 durable/public-domain journeys plus cross-origin knowledge consent, replay, challenge, revision and fork acceptance. |
| `deploy/sutra-pages/verify-build.mjs` | Corrected replacement: avoids #75 duplicate OCR inventory defect, pins OCR package bytes and explicitly allowlists knowledge publication artifacts. |
| `docs/sutra-v2/CHECKLIST.md` | Intentionally not inherited as product queue; retained as detailed historical/machine acceptance ledger under MASTER-CHECKLIST authority. |
| `docs/sutra-v2/PHASE2-PRE-RELEASE-MAJOR-CHECKLIST.md` | Intentionally not promoted to active authority; would recreate a competing queue. Historical branch remains provenance. |
| `docs/sutra-v2/progress.json` | Stale Phase-2 execution cursor intentionally not copied over the new master governance. |
| `docs/sutra-v2/roadmap.json` | Stale Phase-2 execution cursor intentionally not copied over the new master governance. |
| `docs/sutra-v2/tools/checklist.mjs` | Existing ledger auditor retained until governance tooling is deliberately migrated; not replaced by stale Phase-2 authority. |
| `docs/sutra-v2/tools/checklist.test.mjs` | Same governance decision as checklist tool; exact existing ledger invariants remain tested. |
| `packages/sutra-consent/index.js` | Manual union: preserves Phase-2 `source_read` and adds explicit `knowledge_link` contact consent. |
| `packages/sutra-knowledge/examples/public-research-journeys.mjs` | Superset: preserves Phase-2 public research journeys and exposes exact parent-bound portable versions for knowledge challenge/revision. |
| `packages/sutra-knowledge/test/benchmark-reproducibility.test.mjs` | Corrected #75 failure: asserts the hardened exact refusal `BENCHMARK_CROSSWALK_ARM` instead of obsolete generic `/CASE/`. |
| `packages/sutra-research/test/phase2-boundary.integration.mjs` | Corrected #75 PostgreSQL failure: fixture now uses actual `tenant_limits(max_active,max_session_cost_micros,max_daily_cost_micros)` schema. |
| `tools/sutra-neutral-consumer/browser.cjs` | Superset: preserves neutral agent-network consumption and additionally consumes the independent peer knowledge publication and recomputes pins in Chromium. |

## Closure rule

PR #75 may be closed as superseded only after:
1. the current PR #76 exact head passes the relevant knowledge, research, workspace, ingress and neutral-consumer workflows;
2. no source-bound Phase-2 acceptance test has been silently removed;
3. failures remain recorded in PR #75 history;
4. PR #76 remains the single active integration line.

Closing PR #75 does not delete its branch or historical evidence.
