# SUTRA knowledge publisher checker

Validate a static Corrigible Knowledge publication before hosting it:

```sh
node tools/sutra-knowledge-publisher/check.mjs apps/sutra-v2/dist
```

The checker validates `/.well-known/sutra-knowledge.json`, every indexed `*.knowledge.json` descriptor, exact local investigation/revision/evidence pins, bounded paths and descriptor schemas. It never executes published code and never fetches external URLs; external resources are reported as `EXTERNAL_NOT_FETCHED` so a local check cannot be mistaken for network or source verification.

A conforming SUTRA knowledge publication is an extension to—not a replacement for—the Open Agentic Web manifest/network/runtime. The same site can expose knowledge discovery through read-only site actions while keeping its normative agent network data-only.

## Data-only Core observation reference (local build)

```sh
node tools/sutra-knowledge-publisher/core-observation.mjs ./new-synthetic-provider
node tools/sutra-knowledge-publisher/core-observation.mjs ./new-heldout-provider --alternate
```

This emits a minimal manifest extension, the exact Core contract, and an existing v2 input-only computational capsule. It is not an agent network or remote execution service. The existing caller-local engine executes typed graph calculations. The provider contains only fixed synthetic grouped counts, not ISP records; minimum group denominator 20 is a bounded admission policy, not anonymity or differential privacy. No query parameter, individual rows, or dynamic filtering is supported. Repeated releases and overlapping groups may reveal individual changes, so do not treat these examples as a privacy guarantee. Static hosting is separate, owner-approved work. The manifest advertises `core.execution=caller-local` and `core.observations`; no unknown remote code is imported. Consumers inspect the manifest and contract through separate credentialless GET approvals, fetch the exact pinned capsule with another approval, then locally validate its fixed scope before any reviewed correction. A publisher-supplied digest binds bytes, not publisher identity.
