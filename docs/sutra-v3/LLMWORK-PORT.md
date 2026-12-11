# llmwork adaptation map
Source: https://github.com/aprashnasuraj2-dev/llmwork/tree/4df5a26ecdaa7bd598f733a9cc8458f131b6ef33 (MIT, Copyright 2026 Tashfeen Ahmed). Preserve notice for adapted code. Source inspected: server/src/services/model-discovery.ts, builtin-model-discovery.ts, scoring.ts, docs/en/architecture/01-routing-and-bandit-scoring.md and 05-catalog-sync.md.
| Source | SUTRA adaptation | State |
|---|---|---|
| model-discovery.ts | bounded aliases/envelopes, dedup, context, explicit price components; provider metadata not billing guarantee | initial pure helper |
| builtin-model-discovery.ts | explicit operator allowlist, provenance, tombstones, manual admission | planned |
| scoring.ts | bounded weighted reliability/speed/intelligence with headroom/rate-limit factors; separate admission/key choice | initial pure helper |
| router.ts / fallback-loop.ts | inspect implementation before adapting; capability-first selection, scoped cooldown, bounded retries | planned |
| docs/en/architecture/02-quota-and-cooldown-engine.md | inspect and adapt shared-account budget and reservations | planned |
| docs/en/architecture/03-streaming-pipeline.md | inspect and adapt SSE protocol qualification; reuse existing SUTRA parser | planned |
| catalog-sync.ts | inspect signed metadata/monotonic versions; no premium access or copied catalog entitlement | planned |
Do not copy desktop database, key management UI, unreviewed providers, proxy systems or paid catalog. No model accepted solely because its ID contains free or an API key is free to obtain. Positive zero pricing hints do not certify account entitlement; explicit approved policy + known quota + recent smoke are separate. No quota circumvention or hidden paid fallback. Deployment secrets are server-side. User-owned keys must remain separated. 

## Session 006 adaptation
Inspected pinned server/src/lib/error-classify.ts, server/src/services/router.ts, server/src/lib/fallback-loop.ts, server/src/services/builtin-model-discovery.ts, and docs/en/architecture/02-quota-and-cooldown-engine.md. Reused explicit registered destinations, metadata-only admission separation, structured HTTP status categories, and bounded cooldown parsing. Did not port SQLite, account rotation, paid fallback, 20-hop retry, automatic health probes, or key-level quota evasion. The new shared provider-catalog.js is an operator-only, explicitly approved fixed GET; supported Groq, Gemini and OpenRouter, one bounded response, 15-minute discovery freshness, no model execution, no automatic admission, no output of credentials or raw provider errors. Gemini pagination is explicitly partial; duplicate metadata is flagged. Quota remains actual Worker reservations, not the catalog hint. Source docs: https://console.groq.com/docs/models ; https://ai.google.dev/api/models ; https://openrouter.ai/docs/api/api-reference/models/get-models .

CI 48772897508 exposed the existing strict JSON scanner maximum (262144 chars). Discovery response and decoded-text caps are aligned to 256 KiB; no shared parser limit weakened. Larger catalogs are explicitly refused pending documented pagination/filter support.
