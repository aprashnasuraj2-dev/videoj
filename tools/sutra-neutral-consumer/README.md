# Neutral consumer laboratory (P071)

This independent consumer page imports only the unchanged nsDeploy upstream kernel, runner and trace modules from the verified vendor snapshot. It does not import the SUTRA runtime adapter, learner application, private endpoints or starter. It consumes the actual checked-in public guide manifest and graph bytes over a separate loopback HTTP origin. The deliberately narrow generic JSON profile supports local agents with bounded request schemas, no cycles or remote/executable tools. It does not claim full HOCON/profile compatibility.

Reproduce from repository root with Node 22+: npm --prefix apps/sutra ci; npm --prefix apps/sutra exec -- playwright install chromium; node packages/sutra-runtime/verify-vendor.mjs; node tools/sutra-neutral-consumer/browser.cjs. Playwright is test infrastructure only; the standalone page needs no player.

Consent is separate for manifest and graph GETs. Denial is terminal. Exact names only, no prefix/fallback. A deterministic caller-owned adapter runs the published graph in browser memory and ignores a publisher model hint; no provider call, key, private API, write, or user data is involved. Both origins are temporary same-owner loopback servers. This is independent implementation compatibility evidence, not outside-builder adoption, live provider validation, production HTTPS, or official certification. No deployment is required.

When run with `--v2-dist`, the harness also records a neutral-interoperability pair: the byte-pinned, unmodified upstream `link_demo_airline.hocon` example and the separately authored V3 `consumer.network.json` publication. The same `consumer.js` digest is used for both; the V3 consumer graph is rejected by the test if its graph bytes depend on SUTRA/AafnaiPatro/videoj/Event-Horizon names. This is still same-owner loopback compatibility evidence, not independent public adoption or production HTTPS.


## Open Core SDK — versioned public source candidate

This repository is public. For a reproducible source distribution, clone the exact reviewed revision of the pivot branch and retain its commit SHA. The package remains private to the workspace (not an npm package). The existing repository LICENSE and NOTICE apply; do not omit them when redistributing the build. The supported stable source entry is `packages/sutra-knowledge/public-core.js`, with `public-core.d.ts`; the generated entry is `knowledge-runtime.js` alongside `knowledge-runtime.d.ts`, `sutra-core-contract.json` and referenced hashed chunks under `assets/`. Use the same exact candidate's files, never mix release chunks.

```sh
# Node 22.12+; no installation, network or model needed after checkout:
node tools/sutra-neutral-consumer/core-sdk.mjs

# Build the existing distribution and test the actual built SDK:
npm ci --prefix apps/sutra-v2
npm run build --prefix apps/sutra-v2
node tools/sutra-neutral-consumer/core-sdk.mjs apps/sutra-v2/dist/knowledge-runtime.js

# Optional local strict type qualification with TypeScript 5.8.3 installed:
mkdir -p /tmp/sutra-core-typecheck
cp apps/sutra-v2/dist/knowledge-runtime.d.ts /tmp/sutra-core-typecheck/
cp tools/sutra-neutral-consumer/core-sdk-consumer.mts /tmp/sutra-core-typecheck/
printf '{"type":"module"}\n' > /tmp/sutra-core-typecheck/package.json
(cd /tmp/sutra-core-typecheck && tsc --strict --noEmit --target ES2022 --module NodeNext --moduleResolution NodeNext core-sdk-consumer.mts)
```

The fixture checks exact graph calculation, generalized capsule creation, correction preview, explicit local approval, verification and tamper refusal. Its expected conclusion changes from constraint refuted to satisfied, affecting the input and its claim while retaining the threshold. The TypeScript fixture includes deliberate compile-time negatives and must not be executed as a real application. Public source and generated candidate are distinct from a production HTTPS release; no npm publication or deployed new version is asserted.

### Optional consented Core observation adapter

The generated browser SDK additionally exports `inspectCoreProvider`; the source adapter is `packages/sutra-knowledge/core-provider.js` with its matching declaration. It performs only separately approved exact public manifest, contract and input-only capsule GETs; use the explicit `decide` callback (deny by default in noninteractive examples), an optional abort signal, and `revoke()` when done. Inspect `description.observations` before calling `readObservation(id, scope)`. A returned receipt has authority NONE and needs separate local review; it cannot execute remote tools, restore permissions or prove source truth. Source-only deterministic `public-core.js` does not export this adapter. Generated declarations combine the deterministic and optional provider surfaces; use the same exact build's module and declaration. No external adoption or publication of the pivot release is implied.

## PIV-046 clean-room maturity candidate

From an exact checkout, `npm ci --prefix apps/sutra-v2`, `node apps/sutra-v2/build.mjs`, `node apps/sutra-v2/node_modules/playwright/cli.js install chromium`, then `node tools/sutra-neutral-consumer/maturity.cjs`. This copies only pinned generated SDK assets, public contract and test request data to a temporary Node project with no runtime dependencies, installs offline, and runs a separately authored browser consumer on another origin against the real generated module. The case producer is harness-only; neither consumer imports private workspace or source kernel modules. All advertised operations, 24 named negative/scoped outcomes, real controlled reference/held-out provider contacts and independent Python replay are retained in test-output/core-integration-maturity/integration.json. The test is not a public release or external developer trial. The full PIV-046 contract still requires strict types, revision lifecycle and all other acceptance assertions at an exact qualified revision.

The clean-room integration runner additionally requires the pinned TypeScript compiler: install exactly `typescript@5.8.3` in a separate toolchain directory (not the consumer project), then set `SUTRA_MATURITY_TSC` to its absolute `lib/tsc.js` path when running the above command. Strict noEmit compilation checks seven deliberate negative type expectations. The neutral browser consumer independently builds its own declared graph from the documented observation IDs, applies a separately approved correction, refuses stale parents and reused tokens, verifies both exact capsules, and passes the original and revised graph/report bytes to Python Fraction/hashlib replay. Package-manager installation is build tooling only, not an inference service. The Python check verifies extracted graph/report semantics, not the entire generalized capsule envelope.

### Reproduce the accepted integration scope

```sh
npm ci --prefix apps/sutra-v2
node apps/sutra-v2/build.mjs
node apps/sutra-v2/node_modules/playwright/cli.js install chromium
TSDIR=$(mktemp -d)
npm install --prefix "$TSDIR" --ignore-scripts --no-audit --no-fund --save-exact typescript@5.8.3
SUTRA_MATURITY_TSC="$TSDIR/node_modules/typescript/lib/tsc.js" node tools/sutra-neutral-consumer/maturity.cjs
rm -rf "$TSDIR"
```

Use the exact same revision/build inventory; Python 3 is required for independent offline graph/report replay. Result/error semantics and provider refusal handling: [Open Core contract](../../docs/sutra-v2/OPEN-CORE-CONTRACT.md#public-refusal-handling-v1-contract). Exact ecfd59a7 evidence: 36 positive operation executions, 24 distinct Core adverse cases, 17 provider/lifecycle cases, four controlled loopback origins, strict TypeScript and five independent replay assertions; artifact 15446796098 from [successful workspace job](https://github.com/aprashnasuraj2-dev/videoj/actions/runs/46562659990/job/142353782759). The separate product maturity matrix was not green. This is maintainer-authored integration evidence, not independent developer adoption or a deployed release.

The reference provider now uses the exact locally built SUTRA Guide public manifest, Core contract and input-only capsule. The integration report records all three artifact hashes. The held-out provider remains a separate controlled synthetic fixture; no public HTTPS or independent adoption is claimed.

### Detached developer kit
After the exact workspace build, create a new directory outside the deployed dist with `node tools/sutra-open-kit/core-kit.mjs /tmp/sutra-core-sdk`. The kit contains only the real bundler-declared SDK JS closure, contract, declarations, notices and runnable example. Run `node verify.mjs` and `node example.mjs ./knowledge-runtime.js` in the kit. The maturity harness now uses this same kit for both consumers and retains the verified distribution under its artifact, with byte-tamper refusal. Use a fresh test-output/core-integration-maturity/sdk-kit location for each qualification run. Actual publication remains owner-authorized.

Session 006: run `node tools/sutra-neutral-consumer/browser.cjs --v2-dist` after the consumer build. The independent unchanged upstream runner loads the actual built consumer manifest and graph over two loopback origins, verifies exact public CORS paths, records graph and manifest hashes, demonstrates caller-owned model identity and rejects the retired network name. Fixture model only; not live provider qualification or outside-builder adoption.
