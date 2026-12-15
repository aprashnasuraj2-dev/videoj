# SUTRA security policy

Report vulnerabilities privately through the repository's private vulnerability-reporting channel when available.

SUTRA treats model output, documents, peer manifests/graphs, MCP responses, source metadata and imported records as untrusted. Security boundaries are structural: explicit contact approval, fixed or reviewed destinations, bounded schemas, exact artifact pins, fail-closed provider admission, quota/concurrency ceilings, cancellation and credential isolation.

Do not publish API keys, provider authorization URLs, admission records, HMAC secrets, private prompts or sensitive exported outcomes.

A digest proves byte identity, not publisher authenticity or factual truth. A successful model or peer call proves execution, not correctness. BYOK credentials remain caller-controlled and publisher-provided inference is admitted only when the server reports an eligible route.

See [docs/engineering/SECURITY.md](docs/engineering/SECURITY.md) for current threat boundaries and residual risks.
