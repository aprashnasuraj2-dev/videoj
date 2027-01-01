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

### SUTRA team recipes and deterministic reviews

`workflow-kit.mjs` supports `serializeWorkflow(selections)` and
`parseWorkflow(json)` for the bounded `sutra-team/v1` profile (1–3 distinct
public HTTPS graph references with exact manifest and definition SHA-256 pins).
Use the parsed recipe as a review proposal only; the consumer re-inspects each
artifact with separate approval and checks the exact digests before selecting
the team. Neither a recipe nor a graph declaration grants permission.
`verification-kit.mjs` exposes source-detail preservation and pairwise
specialist-value review. They compare supplied text only; agreement is not
evidence of truth.

The public directory snapshot and its separate scripted qualification receipts
live in `apps/sutra-v2/public/agents/`. The explicit operator refresh scripts
in this directory use public GETs; do not run them on visitors' behalf.
