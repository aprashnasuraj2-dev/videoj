# SUTRA live independent interoperability evidence — 2026-12-13

This record supersedes earlier statements that SUTRA had no actual independent peer execution. It does **not** claim official competition certification, factual truth of peer content, public publisher-funded inference, independent adoption, or zero-charge provider entitlement.

## Release identity

- Product revision: `ac4062361e4ae1be4a2bdf6e090d3d6411194cee` (PR #95 squash merge).
- Cloudflare Pages production deployment: `b81c200c-2bd0-48ec-a275-419f92a0af43`.
- Production deployment completed successfully from exact product revision `ac406236...`.
- The qualification workflow commits below are direct descendants of the product revision and add only one-use GitHub Actions workflow files. Product/runtime/application source is unchanged from `ac406236...`.

## Independent live task execution

All three tasks used SUTRA's generic peer loader/runtime, caller-owned model routing and explicit allow decisions in the automated qualification harness. Peer artifacts were fetched from the publishers' live HTTPS origins and digest-pinned by the runtime. The provider was Groq with model `openai/gpt-oss-120b`; these are authorized qualification observations, **not** evidence that the credential is suitable for publisher-funded Public AI.

| Independent publisher | Live task | Result | Elapsed | Model calls | Agent calls | Reported tokens |
| --- | --- | --- | ---: | ---: | ---: | ---: |
| BacaJelas | Translate an Indonesian deadline sentence into natural English | Completed; delegated to `alih`; preserved 20 Dec 2026 and the instruction to submit before that date | 2,446 ms | 5 | 3 | 2,949 |
| VoiceLoom | Reformat a CORS/MCP technical alert for speech | Completed; returned short speech-friendly explanation | 1,933 ms | 3 | 2 | 2,334 |
| Deadline Desk | Find generative-AI hackathons closing within four weeks | Completed through live board lookup and same-origin MCP; returned QNX Global Hackathon and Codegeist 2026 with official links | 4,297 ms | 6 | 3 | 8,032 |

### BacaJelas

Qualification run: https://github.com/aprashnasuraj2-dev/videoj/actions/runs/49049554377

- Peer URL: `https://bacajelas-agentic.web.app/bacajelas`
- Manifest SHA-256: `7ef66c988619b2c22c1dcb5317f556dbd475f48f1aa9f34e9574fd19e68205d0`
- Definition SHA-256: `fd7cbb14442a45317189d8dd779d37f122af56106da82a15b27f91d75fbf5609`
- Observed delegation: SUTRA caller → BacaJelas front `rani` → `alih`.
- Final bounded peer contribution correctly preserved December 20, 2026 in this release-bound run.

### VoiceLoom

Same qualification run: https://github.com/aprashnasuraj2-dev/videoj/actions/runs/49049554377

- Peer URL: `https://linhnguyen-gt.github.io/voiceloom/voiceloom`
- Manifest SHA-256: `aa258f9f8875b3ac3a3fafa4b5c3997c0c6174fcbc0560310aa447519cd0fc60`
- Definition SHA-256: `fdd6fa2b126ebc624d4cd284f09cacb6e3e2ba5272fec79b87004871789bbd99`
- Observed contribution converted the technical CORS/MCP error into short spoken sentences.
- No website-local action authority was inherited by SUTRA.

### Deadline Desk + live same-origin MCP

Qualification run: https://github.com/aprashnasuraj2-dev/videoj/actions/runs/49049708137

- Product revision recorded by the workflow: `ac4062361e4ae1be4a2bdf6e090d3d6411194cee`
- Peer URL: `https://deadline-desk-agent.pages.dev/deadline_desk`
- Manifest SHA-256: `1d7a1c3a5781a7445ca7903c95be9bdcc2ecd228be96f6fdebd0800f3cfb18ad`
- Definition SHA-256: `6c299b916b2b7fd79fb303451f255f9192704d2ba58f14bafba8ce24fccd5f92`
- Observed execution path: SUTRA caller → `deadline_desk_assistant` → `board_lookup` → `mcp_find_open_calls` → synthesis.
- Final result reported QNX Global Hackathon and Codegeist 2026 with their official Devpost links.
- Peer content remains `truthStatus: unverified`; runtime completion proves execution/transport, not factual certification.

A separate zero-inference MCP transport qualification also completed against the live Deadline Desk endpoint after the ISO-date schema compatibility fix: https://github.com/aprashnasuraj2-dev/videoj/actions/runs/49047118981 .

## Five-publisher artifact compatibility

Before real inference, the generic loader was exercised against five live independent publications: Plainly, BacaJelas, VoiceLoom, Brief Desk and Deadline Desk. All five loaded through the same generic artifact path after bounded compatibility projection; no per-site executable adapter was introduced. The qualification did not count as task completion by itself. The later task runs above supply actual execution evidence for three of them.

## Comparative evaluation: collaboration can help or hurt

### Negative control — simple translation

A/B/C run: https://github.com/aprashnasuraj2-dev/videoj/actions/runs/49048832173

Identical input asked for a friendly English translation of an Indonesian sentence containing a December 20, 2026 deadline.

- **A — direct single model:** 1,437 ms, 1 call, 224 reported tokens; preserved the date correctly.
- **B — SUTRA same model, no peer:** provider quota interrupted this arm in that shared free-tier run; no completed comparison is claimed for B.
- **C — SUTRA + BacaJelas:** 2,987 ms, 5 calls, 3,087 reported tokens; the observed peer output changed 2026 to 2024 and therefore failed the deterministic date constraint.

Compared with A, C was approximately **2.08× slower**, used **13.8×** as many reported tokens and **5×** as many model calls, while producing a worse answer. This is retained deliberately as a counterexample: external collaboration is not automatically useful.

The later release-bound BacaJelas run did preserve 2026 correctly, demonstrating that model-mediated multi-agent execution is non-deterministic and should not be represented as guaranteed factual improvement.

### Positive control — current deadline discovery

A/B baseline run: https://github.com/aprashnasuraj2-dev/videoj/actions/runs/49049046945

Identical input: "Which hackathons that allow generative AI close in the next four weeks?"

- **A — direct single model:** 556 ms, 1 call, 250 reported tokens; correctly declined to invent current verified listings.
- **B — SUTRA same model, no external capability:** 707 ms, 1 call, 325 reported tokens; likewise declined to invent current listings.
- **C — SUTRA + Deadline Desk:** release-bound run above completed in 4,297 ms, 6 calls and 8,032 reported tokens and returned live board results via the publisher's read-only MCP path.

This is a capability-gain case, not a claim of universal quality gain: C spends materially more latency and tokens, but supplies current external data that A/B correctly did not have.

## Public AI status — still disabled

The public production endpoint remains disabled for publisher-funded inference. Do not describe SUTRA as offering keyless public AI yet.

Verified facts:

- GitHub's protected live-research environment contains an accepted Groq credential and accepted NVIDIA credential.
- OpenRouter stored credential is rejected; Otari stored material is not an admitted inference credential.
- NVIDIA hosted free endpoints were suitable for bounded development qualification, but NVIDIA documentation does not support silently treating that route as a free production end-user backend.
- The Groq credential accepts normal model/tool calls, while a Developer-only Batch request returned HTTP 403. This is **free-tier-compatible evidence but not logically sufficient proof** that the account can never incur charges.
- Non-inference Groq model endpoints did not expose rate-limit tier headers.
- The Cloudflare Worker has an opaque `SUTRA_PROVIDER_KEY` secret associated with the current Gemini profile; its value is not readable and was not reinterpreted as Groq.
- The GitHub environment containing the valid Groq credential has no Cloudflare deploy-token/account secret aliases, so the credential cannot currently be transferred secret-to-secret through the existing release workflow without exposing it.
- SUTRA's free-admission contract additionally requires a fresh, credential/model-bound operator attestation and quota headroom; moving a key alone would not satisfy the gate.
- An isolated empty Cloudflare preview was created while investigating opaque-secret qualification and deleted without code deployment, traffic or provider contact.

Exact blocker: establish a secure server-side provider credential plus provider-enforced zero-charge entitlement (or an equivalently strong admission mechanism) and an automated fresh admission/refresh path. Until then, fail closed and offer caller-owned BYOK/local capability.

## Competition significance

The earlier weakness "manifest reachability is presented as interoperability" is now resolved for the scoped evidence above: three independently published websites completed real model-mediated tasks, one of them traversing a real live same-origin MCP read. The remaining product weakness is no longer basic cross-site compatibility; it is turning that capability into a judge-visible default experience while Public AI remains unavailable.

The evidence does **not** establish community adoption, human usability, factual correctness of third-party data, or official challenge acceptance.
