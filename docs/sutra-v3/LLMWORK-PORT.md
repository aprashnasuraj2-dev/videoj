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
