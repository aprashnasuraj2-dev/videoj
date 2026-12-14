# SUTRA public production observation — 2026-12-14

This is a fresh read-only observation of the currently deployed predecessor at `https://sutra-c70.pages.dev/`. It is **not** evidence that PR #106 is deployed.

## Public frontend

The deployed page still presents the pre-PR-#106 first-use copy and “Agent constellation” experience. The candidate's six-step consumer flow, evidence ledger, generic manifest capability ranking, Living Outcome v2, three-way comparison and operational-health UI are therefore **not yet production observations**.

## Runtime status

A fresh public GET of `/api/status` returned:

- `inference: configured`
- `backend: hosted_pool`
- `provider: publisher_pool`
- logical model: `sutra/public-pool`
- routing policy: `chat-groq-first-tools-nvidia-first/v1`
- qualification: `publisher-configured`
- physical routes: Groq `openai/gpt-oss-120b`, NVIDIA `nvidia/nemotron-3.5-lightning-30b-a3b`
- comparison route: NVIDIA, fixed/no fallback
- factual truth label: `unverified`

This confirms the current deployment is the old pool contract. `publisher-configured` proves configuration, **not** zero-charge entitlement. PR #106 intentionally no longer admits this pool as Public AI.

## Public publication

A fresh public GET of `/agents/agent-manifest.json` returned the published `consumer` and `consumer_decision` networks, static self-contained browser runtime metadata, direct BYOK support, runtime status URL, closed automatic peer policy and browser-local link updates.

This establishes that the predecessor's public publication remains reachable. It does not transfer live interoperability acceptance to the PR #106 candidate.

## Release implication

Promoting the candidate frontend first is required but is not, by itself, a Public AI readiness claim: against the old Worker the candidate must correctly report the old pool as unqualified and remain fail-closed.

Authorized safe sequence for PR #106:

1. Confirm valid current `SUTRA_POOL_FREE_ADMISSION` records for each physical route intended for Public AI; do not fabricate or infer entitlement.
2. Preserve the current Pages and Worker rollback identities.
3. Promote the compatible candidate frontend first.
4. Verify the candidate frontend is live and remains safely fail-closed while the predecessor Worker still exposes the old `publisher-configured` pool.
5. Only then promote the strict candidate Worker policy when the valid admission records are configured.
6. Verify the candidate frontend + Worker pair reports `operator-attested-free-pool`, exact admitted routes, the fixed comparison route and no unqualified fallback; then perform revision-bound Public AI, internal-tool, cancellation/recovery and interoperability qualification.
7. If any gate fails, roll back without relabeling predecessor observations as candidate success.

No production mutation was performed while creating this observation.
