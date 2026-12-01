# Prior-art and reuse boundaries — 2026-11-28

This is a scoped technical comparison of documented capabilities, not a comprehensive literature or patent search. Sources were checked on 2026-11-28. No competitor product benchmark or claim of first-ever capability.

| Reference | Established capability (documented) | SUTRA reuse or distinction | Evidence and limitation |
| --- | --- | --- | --- |
| Neuro SAN / nsDeploy | Data-only HOCON networks, browser agent execution, tool calls, delegation, peer publication. | SUTRA vendors the upstream runtime rather than claiming to invent agentic web execution. Its distinct work is the evidence-to-revision interaction on top of that runtime. | Pinned vendor commit 486ecf26aa8775963f9b765f894734bef1ac9817; neutral consumer and browser peer tests passed at 670d4dd. New upstream reference execution is pending. |
| Perplexity Pro Search | Search synthesis and clickable citations to original sources. | SUTRA additionally records exact reviewed source spans, binding units, conditional expressions, source withdrawal/replacement and proof capsule. | Research-to-revision browser job at 670d4dd used synthetic data and injected models. No claim about Perplexity's internal revision or provenance implementation. |
| Microsoft AutoGen AgentChat/Core | Group chat, selectors and multi-agent coordination patterns. | SUTRA's reviewed kernel treats model proposals as candidates with no decision authority; disagreement remains until explicitly resolved, and arithmetic replay does not rely on reviewer consensus. | Existing reviewed expression/council tests. Not a claim AutoGen cannot implement an equivalent workflow with custom components. |
| W3C PROV-DM / Git / DVC | Entity/activity/agent derivations; content-addressed revisions; dependency-based pipeline reproduction and caching. | SUTRA adapts analogous concepts to pinned sources, reviewed bindings and conditional conclusion dependencies, with typed missing inputs and explicit re-selection. | Investigation and evidence-revision transaction tests, independent Python verifier. SUTRA's schema is not asserted to conform to PROV or replace Git/DVC. |
| Z3 / SMT solvers | Satisfiability and validity checking over formal constraints, including arithmetic and unsatisfiable cores. | SUTRA's small deterministic arithmetic kernel addresses a narrower reviewed expression language, with source spans and semantic obligations explicitly outside the arithmetic proof. | Actual WASM lattice and exact conditional replay; not a general-purpose SMT solver or proof of empirical facts. |

## Actual additional workflow

The useful composition is: objective → approved research → exact provenance and conflicting candidates → reviewed numeric interpretation → conditional computation → explicit source revision → scoped invalidation → independently replayable proof. Each arrow has a separate authority boundary. The system may compute a condition correctly even when the source is wrong or the declared interpretation is inapplicable. A content hash identifies bytes, not authenticity.

Counterexample: a stable factual lookup or a two-cell calculation does not need an investigation history or multi-agent critique. A conventional search/chat or spreadsheet can be a simpler and faster choice. No universal superiority or observed latency advantage over these products is claimed; the matched evaluation and human study remain separate gates I03/I04/U09. Existing internal selective-replay development controls quantify node reuse, not user productivity.

## References

- [Worldwide Agentic Web MVP specification](https://github.com/cognizant-ai-labs/agentic-web/blob/main/docs/worldwide_agentic_web_mvp_spec.md); [nsDeploy](https://github.com/cognizant-ai-lab/nsdeploy); [Neuro SAN](https://github.com/cognizant-ai-lab/neuro-san).
- [Perplexity Pro Search documentation](https://www.perplexity.ai/help-center/en/articles/10352903-what-is-pro-search).
- [AutoGen AgentChat teams](https://microsoft.github.io/autogen/stable/user-guide/agentchat-user-guide/tutorial/teams.html); [Core group chat](https://microsoft.github.io/autogen/stable/user-guide/core-user-guide/design-patterns/group-chat.html).
- [W3C PROV-DM](https://www.w3.org/TR/prov-dm/); [Git data model](https://git-scm.com/docs/gitdatamodel); [DVC pipeline dependency model](https://doc.dvc.org/user-guide/pipelines/defining-pipelines).
- [Z3 guide](https://microsoft.github.io/z3guide/docs/logic/intro/); [Programming Z3](https://z3prover.github.io/papers/programmingz3).

## SUTRA evidence

- [Built workspace and neutral browser conformance, 670d4dd](https://github.com/aprashnasuraj2-dev/videoj/actions/runs/46108250196/job/140865758471).
- [Research suite, 101/101, 670d4dd](https://github.com/aprashnasuraj2-dev/videoj/actions/runs/46108250018/job/140865758299).
- `packages/sutra-knowledge/test/evidence-revision-transaction.test.mjs` and `packages/sutra-knowledge/evaluation/revision-session-pilot.mjs`.
- `packages/sutra-runtime/vendor/` upstream pins; no claim of original upstream authorship.

## Open Core pivot distinctions — reviewed 2026-12-01

- [Jupyter Notebook documentation](https://jupyter-notebook.readthedocs.io/en/stable/notebook.html) and the [notebook reproducibility study](https://pmc.ncbi.nlm.nih.gov/articles/PMC8106381/) document interactive executable notebooks and execution-order/reproduction issues. SUTRA narrows expression execution to bounded typed data, records an exact parent/child correction and exports replayable receipts; general notebooks can implement the same functions through code and are preferable for open-ended research. No claim of universal correctness or speed.
- [Flower federated evaluation](https://flower.ai/docs/framework/1.26/en/explanation-federated-evaluation.html) evaluates global model parameters on local data and aggregates evaluation results. SUTRA's consented public observation adapter instead fetches declared input capsules; it neither performs federated training nor establishes privacy-preserving aggregation. Federated analytics is prior art for local processing; a public observation GET is not private federation.
- [W3C PROV](https://www.w3.org/TR/prov-overview/) models provenance and ontology relations. The Core observation and graph receipts bind byte digests and explicit declared provenance; they do not infer source truth or claim standards conformance. [DVC reproduction](https://doc.dvc.org/command-reference/repro) uses dependency graphs and cache to regenerate pipeline results; SUTRA's correction path binds a narrower conditional knowledge graph and independent proof, not a general build system.
- The existing agent-network runtime is reused, not invented. The revised candidate distinguishes direct ordinary execution (maximum 3 calls), complex adaptive execution (10) and explicit full-role conformance (20). Active acquisition is a recommendation/consent boundary, not a claim of a new optimal experiment-design algorithm.

Actual public source acquisition and explicit reviewed bindings were observed in [b2ff37a5 workspace CI](https://github.com/aprashnasuraj2-dev/videoj/actions/runs/46550633902/job/142312749115); same-owner synthetic guide evidence and external sponsor documentation do not establish independent adoption or empirical validity. Deterministic performance and replay benchmarks are not a matched strong model/user comparison. PIV-047 cannot close before PIV-044 evidence; no novelty or universal-superiority claim.

### Evidence scope revision — 2026-12-01

The owner replaced mandatory human and external developer trials with PIV-045/046 automated technical maturity. These gates strengthen reproducible product journeys and interoperability but are not evidence of human comprehension, independent adoption or real-world productivity. PIV-044's matched computational comparison remains required; do not claim universal superiority. Historical references to I03/I04/U09 or participant cohorts do not select work.

## BYOK-only evidence scope

The owner removed compulsory live model qualification and matched LLM superiority testing. The current PIV-044 comparison is the controlled deterministic reusable revision session versus fair fresh current evaluation with the same retained parent. It measures conditional result/impact parity and actual node reuse, not whether SUTRA is faster or better than an LLM or notebook. The actual candidate test and results are required before PIV-044/047 acceptance.

### Semantic web services and actual controlled comparison

[OWL-S (W3C Member Submission, 22 November 2004)](https://www.w3.org/submissions/2004/SUBM-OWL-S-20041122/) separates service discovery descriptions, process models and grounding to concrete message exchange. SUTRA's manifest and typed operation contract likewise support machine discovery and invocation but are a bounded JSON profile for caller-local execution, not an OWL ontology, semantic service reasoner or OWL-S implementation. Its specific demonstrated composition is separate contact consent, exact declared typed inputs and evidence, conditional computation, pinned correction and portable replay. An OWL-S/WSDL or other existing service can expose equivalent computation with additional application logic. [Flower's federated learning/analytics overview](https://flower.ai/docs/framework/1.44/en/tutorial-series-what-is-federated-learning.html) addresses local data processing and aggregation; SUTRA's public input-only capsule is not secure aggregation, private federation or differential privacy.

The exact [PIV-044 paired job](https://github.com/aprashnasuraj2-dev/videoj/actions/runs/46564384843/job/142359556752) on 1a556dfd passed 30/30 synthetic revisions with report, impact and conditional outcome parity. Reused 108 of 162 arithmetic-node outcomes (66.7%), but reusable/fresh p50 were 1.893/1.795 ms, p95 2.753/2.909 ms; paired median reduction 0.438%. This supports exact reuse, not wall-clock superiority. For small graphs, validation and reuse bookkeeping can dominate arithmetic; fresh recomputation can be preferable. No claims against notebook, LLM, federated or service frameworks on unmeasured performance, ownership, human comprehension or real-world impact. PIV-047 scoped documentation accepted.
