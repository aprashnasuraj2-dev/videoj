# SUTRA competitive differentiation — 2026-12-14

This record separates shipped capabilities from drafts/roadmaps. It is a positioning aid for PR #106 and the competition submission, not a claim that other products lack undocumented features.

## Current landscape

| System / standard | Shipped or current status | What it establishes | SUTRA implication |
| --- | --- | --- | --- |
| ChatGPT Dots | Shipped broadly by Dec 2026; proactive personal assistants with their own cloud computer/browser, connected apps, recurring/background work and delegated sub-tasks | Persistent proactive assistance, background execution and cross-app work are mainstream platform capabilities | Do not position persistence, initiative, computer use, memory or subagents as SUTRA novelty |
| Claude Duet | Out of research preview 10 Dec 2026 on supported paid plans; proactive work agent using connected tools and a cloud computer/browser | Always-on/proactive task execution and approvals are also mainstream | Do not enter a feature-count race on personal productivity |
| MCP | Current released specification in SUTRA's supported set is 2026-07-28; stateless core and hardened authorization are shipped protocol work | Standard tool/data connection substrate | SUTRA should consume compatible MCP safely; MCP itself is not the differentiated product |
| A2A | Released 1.0.0 specification describes discovery, messages, task management and interoperability between independent opaque agent systems | Strong remote agent-to-agent interoperability model | SUTRA's browser-local declarative graph composition is complementary, not a replacement. Do not emit a fake A2A endpoint without a real hosted A2A service |
| WebMCP | Draft Community Group Report dated 10 Dec 2026; explicitly not a W3C Standard or Standards Track document | Emerging browser API for pages to expose JavaScript tools to agents | Treat as progressive future compatibility, not a release dependency or standards-compliance claim |
| Open Agentic Web MVP | Challenge launch Profile 0.2; current Profile 0.3 with challenge guidance saying 0.2/0.3 differ only by fixed links/typos | Declarative public agent networks, browser execution, pluggable inference, cross-site composition and consent | This is SUTRA's normative competition interoperability surface |

Primary references:
- https://openai.com/index/bringing-dots-to-more-people-in-chatgpt/
- https://claude.com/changelog/claude-duet-out-of-research-preview
- https://blog.modelcontextprotocol.io/posts/2026-07-28/
- https://a2a-protocol.org/v1.0.0/specification/
- https://webmachinelearning.github.io/webmcp/
- https://github.com/cognizant-ai-labs/agentic-web

## What SUTRA should claim

SUTRA demonstrates an **open intelligence publication model**:

1. A website publishes its agent network as inspectable declarative data.
2. Another site can discover and validate that publication without a private SUTRA registry.
3. The peer network executes in the caller's browser under the caller's selected inference route and execution limits.
4. External contact requires an explicit user-owned authorization boundary.
5. External output remains untrusted data; successful execution and artifact digests do not become truth claims.
6. The result exposes who contributed, which deterministic tools ran, which external material was observed and what remains unverified.
7. The user may explicitly retain a portable outcome and later compare only recorded source dependencies.
8. Collaboration is selective and measured against a direct-model counterexample rather than assumed to be better.

The differentiation is the **combination**. Individual components such as manifests, MCP, browser tools, agent messaging, memory, background work or multi-agent delegation are not claimed as unique inventions.

## What SUTRA should not claim

- “SUTRA is the first multi-agent system.”
- “Other assistants cannot use external agents/tools.”
- “SUTRA is more intelligent than a single model.”
- “A digest verifies truth.”
- “A completed peer call verifies the publisher's facts.”
- “SUTRA runs continuously in the background.”
- “WebMCP is a W3C standard.”
- “A2A and SUTRA solve the same layer.”
- “Public AI is free because a model appears in a provider catalog.”
- “Current CI or fixtures prove official challenge conformance.”

## Architectural contrast

### Platform personal agents

Dots/Duet optimize for a user's ongoing work inside a provider-operated assistant environment. SUTRA does not try to reproduce their memory, scheduling, proactive research or cloud-computer surface.

### MCP / WebMCP

MCP connects an agent to tools/data. WebMCP proposes a browser-native way for pages to expose JavaScript tools. SUTRA uses tool interfaces as capabilities inside a larger publication/composition model: a public agent graph can declare when a tool matters, while the caller still owns contact and execution policy.

### A2A

A2A is designed for communication between independent, potentially opaque agent systems and durable task interaction. SUTRA's challenge profile instead focuses on retrieving declarative peer definitions and instantiating them locally in the caller's browser. A real future SUTRA hosted agent could also expose A2A, but publishing an Agent Card without a real A2A endpoint would be misleading.

## Competition demonstration implication

The flagship must visibly demonstrate a property a generic proactive assistant screenshot does not prove:

**same user task → local capability recognition → inspectable independent publication → explicit approval → browser-local peer execution under caller route → evidence-attributed result → fair direct/SUTRA/collaboration comparison → portable outcome.**

The strongest positive control remains current deadline discovery because a fixed model without a live source should correctly decline to invent current opportunities, while an independently published source specialist can add current records. The simple-translation negative control remains equally important: collaboration can add latency/tokens and introduce error.

## Rejected alternative

A provider aggregator with many fallback models would be easier to benchmark and market, but it is rejected as the primary product because provider routing is implementation infrastructure. Major products can match or exceed it, and it does not explain why an open agentic web should exist.

A proactive personal assistant is likewise rejected as the primary direction: that surface is already shipped by major platforms and would force SUTRA into an unwinnable scale, memory, connector and computer-use competition.

The release priority remains interoperability, selective capability gain, inspectability, authorization and portability.
