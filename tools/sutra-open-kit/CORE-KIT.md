# SUTRA Core — detached developer candidate

This directory contains the exact generated SDK module and its bundler-declared transitive JS dependencies, the versioned contract and TypeScript declarations, a real Node example, strict type fixture and conservative license/notice set. No duplicate solver, app UI, model key, OCR model or server is required. The kit is a development candidate, not a published package or certified release.

## Quickstart

Use Node 22.12 or newer. From this extracted directory, before modifying its files:

```sh
node verify.mjs
node example.mjs ./knowledge-runtime.js
```

The example evaluates a claim, creates a pinned proof capsule, approves a local correction, verifies the immutable child and refuses tampered bytes. Expect the synthetic claim to change from refuted to satisfied. The verifier checks exact inventory bytes, not publisher identity. Obtain the expected release inventory pin from a trusted release channel separately. No package-manager installation or network is needed for this example.

Browser: host the directory through your own static HTTPS server, import the same reviewed module using `import { coreContract, executeCore } from './knowledge-runtime.js'`, and submit JSON as documented in `sutra-core-contract.json`. Use the same release's complete asset set, not mixed chunks. All 18 Core operations have authority NONE. Completed operations can report a negative/unresolved result; inspect the output and retain the actual receipt. No arbitrary remote code, model, private data disclosure or external action is authorized.

Optional observation adapter: the same module exports `inspectCoreProvider`. Use only an explicitly approved exact HTTPS manifest. Its `decide` callback is invoked separately for manifest, contract and observation; default to deny. Review the returned scope and pinned input-only capsule before local calculation; revoke on completion. An observation digest is neither source truth nor publisher authentication. The same-owner Guide is a synthetic example, not independent adoption. See source guide and full refusal taxonomy at https://github.com/aprashnasuraj2-dev/videoj/blob/feat/sutra-open-core-pivot/docs/sutra-v2/OPEN-CORE-CONTRACT.md.

The `core-sdk-consumer.mts` file is a strict TypeScript compile-only fixture with intentional negative type expectations; do not execute it. With a separately installed exact TypeScript 5.8.3 compiler, typecheck it using `tsc --strict --noEmit --target ES2022 --module NodeNext --moduleResolution NodeNext core-sdk-consumer.mts`. Keep LICENSE.txt, NOTICE.txt and the upstream notices with redistributions. This package retains the broader release notices conservatively; inclusion does not mean those dependencies are executed by the Core SDK. Actual redistribution rights require owner qualification.
