# Phase 2 closure evidence — 2026-11-29

This file records engineering evidence only. It does **not** authorize deployment,
production credentials, public release, or human acceptance.

## Exact closure targets

| Target | Engineering change | Acceptance evidence required |
| --- | --- | --- |
| V2-ORCH-003 | Existing five-scope PostgreSQL operation authority is the shared external-contact admission ledger; token/cost/disclosure authorities remain separate accounting dimensions. | PostgreSQL concurrency/crash suite + combined boundary regression green. |
| V2-SEC-001 | Authenticated principal + independently witnessed generation + exact intent are composed with durable operation identity before external effect. | Combined model/research/MCP/source logical-adapter regression green; existing credential and witness suites green. |
| V2-SEC-005 | Durable operation and recovery identities are principal scoped; cross-owner recovery and operation collisions do not grant capability. | Cross-principal PostgreSQL suite + operation authority suite green. |
| V2-SEC-009 | Recovery v3 pins principal and authority generation; encrypted store binds generation into AAD; stale/omitted/tampered generation is rejected. | Unit generation rollback test + PostgreSQL generation/tamper test + independent witness tests green. |
| V2-UX-008 | External operation lifecycle maps to awaiting_approval → running → verified_complete / outcome_unknown / refused for contact and disclosure intents. | Combined boundary regression and Event Horizon projection tests green. |
| V2-SEC-011 | Combined adversarial trace crosses authentication, witness rotation, consent, durable operation identity, cross-adapter fallback and persistent recovery. | Combined boundary regression green together with exact-head security suites. |

## New exact-head regression paths

- `packages/sutra-runtime/test/authority-recovery-boundary.test.mjs`
- `packages/sutra-research/test/cross-principal.integration.mjs`
- `packages/sutra-research/test/postgres-operation.integration.mjs`
- `packages/sutra-research/test/phase2-boundary.integration.mjs`
- `packages/sutra-knowledge/test/history-witness-client.test.mjs`

## State discipline

No target above is accepted merely because the implementation exists. The checklist
may move to `[x]` only after the PR head that contains these changes has green,
job-linked evidence. External/manual release gates remain separate and must not be
collapsed into engineering completion.
