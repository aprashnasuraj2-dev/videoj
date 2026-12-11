# SUTRA V3 consumer rebuild — progress register
Date: 2026-12-11. Source baseline videoj 85b8c56b9651db81eeff620e7f482762a043fbd4; llmwork 4df5a26ecdaa7bd598f733a9cc8458f131b6ef33. Branch feat/sutra-consumer-rebuild.
Authority: MASTER-CHECKLIST.md. All unlisted IDs NOT_STARTED. No release or conformance qualification yet.
| ID | State | Evidence / next action |
|---|---|---|
| MIG-01 | IN_PROGRESS | User reports main input no response; source entry/build inspected, exact production reproduction pending. |
| MIG-02 | IMPLEMENTED_UNVERIFIED | index.html replaced, consumer entry/styles; old UI no longer loaded by index. Legacy source remains until safe dependency cleanup. |
| MIG-03 | IN_PROGRESS | Build identity guard adapted; build, legacy CI, cache and rollback checks pending. |
| INF-03 | IN_PROGRESS | Bounded discovery normalization and strict pricing hints in src/consumer/catalog.mjs; transport integration pending. |
| INF-07 | IN_PROGRESS | Pure score and eligibility functions, no live routing yet. |
| INF-11 | IN_PROGRESS | UI uses existing same-origin status/SSE investigation client; no new gateway or public keys configured. |
| INF-13 | IN_PROGRESS | Session-only BYOK uses existing adapter and one user-selected model; discovery and streaming qualification pending. |
| INF-18 | IN_PROGRESS | Source pinned; MIT notice included for adapted discovery/scoring. |
| UX-01 | IMPLEMENTED_UNVERIFIED | New homepage and three selectable modes. |
| UX-02 | IN_PROGRESS | Explicit mode controls and visible errors; live availability unverified. |
| UX-03 | IN_PROGRESS | Runtime event log/counters; full graph visualization and real provider identity pending. |
| UX-05 | IN_PROGRESS | Two-plan exact minor-unit comparison, user inputs; canonical Core integration pending. |
| UX-06 | IN_PROGRESS | Bounded two-term arithmetic starter; expanded Core integration pending. |
| UX-09 | IN_PROGRESS | Local inputs and explicit unsupported request response; offline and provider-network assertions pending. |
| QA-01 | NOT_STARTED | Four pure unit tests passed on byte-identical source blobs (see session evidence below); full build/browser and integration tests pending. |
| REL-01 | BLOCKED | Must qualify live publisher route, spec and all P0 gates. |
## Session 001
Created branch and initial replacement slice plus plan. No production deployment, no secrets supplied, no claim that live routes work. The current investigation graph produces a candidate plan/critique, not live research. Public mode currently relies on the existing configured route; if none, show failure and local mode option. BYOK currently single-provider per run; real multi-provider council routing remains INF-15. Source pruning deferred to preserve independent runtime/test assets; old entry is not mounted.
Next: reproduce baseline failure, run npm ci/build and new tests; fix build/browser regressions. Confirm server deployment topology and provision approved free-tier keys through secret manager; then implement actual provider discovery/routing and use canonical Core for comparison/replay. 
## Evidence entry template
Date | ID | revision | status | command/result or public artifact | blocker | next action.

### Session 001 local unit evidence
2026-12-11 | QA-01 partial | 4a3f5aac403f3773c9cdf583bcec3145cf5c995a | Node v22.16.0 | node --test local.test.mjs | 4 pass, 0 fail. The three files were reconstructed from connector output and git hash-object matched committed blob IDs exactly: local.mjs 921515d113862fa4d9b5c6b96768c41ab363c791; catalog.mjs 94f2d8eaa1730674de158673e85387a4fc8f4074; local.test.mjs 597d1aa3fa7dab359f2573d7f3a2b6b325d09b8e. Full git checkout blocked by DNS (Could not resolve host: github.com). No browser, live-provider, build or conformance pass claimed. Follow-up clarifies comparison defaults are examples, not extracted data; final counters include observed model calls.
