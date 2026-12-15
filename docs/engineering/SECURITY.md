# SUTRA security architecture

Remote text never becomes execution authority. Peer manifests, agent graphs, MCP results, model output and imported records are parsed as untrusted data. Authority is granted only by host-owned code and explicit user decisions.

| Boundary | Control |
| --- | --- |
| Peer publication | HTTPS validation, bounded schema, separate manifest/graph approval, digest pinning, cycle/depth limits |
| Provider inference | fixed adapters, exact route/model admission, bounded payload/output, quota/concurrency and stream deadlines |
| BYOK | in-memory caller-owned credentials, direct provider destination, omission from receipts/exports |
| MCP | reviewed read-only profiles, explicit endpoint/call approval, bounded result shapes |
| Browser rendering | text rendering for remote/model content, CSP/security headers, no release source maps |
| Persistence | explicit local export/import only; no automatic memory |
| Deterministic Core | authority `NONE`; replay proves consistency, not empirical truth |

Residual risks include misleading valid publisher text, model misinterpretation of malicious prose, provider-side entitlement changes, compromised browsers/devices and supply-chain compromise. Artifact hashes establish byte identity, not publisher identity or truth.
