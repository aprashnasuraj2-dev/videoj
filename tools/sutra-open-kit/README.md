# SUTRA Open Kit

The Open Kit materializes reproducible developer artifacts from the current repository without granting network authority or provider credentials.

| Artifact | Purpose |
| --- | --- |
| Evidence validator | Receipt schema and exact catalog consistency checks |
| Consent inspector | Framework-neutral per-contact consent and redacted events |
| Publisher starter | Minimal two-agent publication example |
| Core kit | Detached deterministic Core SDK closure |
| Workspace kit | Detached portable workspace/data functions |

Generated manifests bind file names, lengths and SHA-256 digests to the selected source revision. This detects byte drift; it is not a publisher signature or factual certification.

Use the artifact-specific verifier after generation and retain included LICENSE/NOTICE/upstream attribution. Node 22+ and modern browsers are the supported development profile.

The generic starter is intentionally data-only. It does not support arbitrary executable peer code, authenticated/session MCP, remote writes or hidden provider credentials.

See [CORE-KIT.md](CORE-KIT.md) for the detached Core workflow and the generated workspace-kit README for workspace-specific limits.
