# SUTRA knowledge publisher checker

Validate a static Corrigible Knowledge publication before hosting it:

```sh
node tools/sutra-knowledge-publisher/check.mjs apps/sutra-v2/dist
```

The checker validates `/.well-known/sutra-knowledge.json`, every indexed `*.knowledge.json` descriptor, exact local investigation/revision/evidence pins, bounded paths and descriptor schemas. It never executes published code and never fetches external URLs; external resources are reported as `EXTERNAL_NOT_FETCHED` so a local check cannot be mistaken for network or source verification.

A conforming SUTRA knowledge publication is an extension to—not a replacement for—the Open Agentic Web manifest/network/runtime. The same site can expose knowledge discovery through read-only site actions while keeping its normative agent network data-only.
