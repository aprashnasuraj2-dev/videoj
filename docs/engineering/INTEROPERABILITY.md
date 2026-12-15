# SUTRA interoperability

SUTRA consumes compatible public agent publications through a generic HTTPS manifest/network protocol. A user can inspect a network URL, approve metadata reads, pin the returned manifest and graph, and execute the declarative network locally using an approved inference route.

This does **not** mean SUTRA can execute an arbitrary website. A publication must satisfy the supported Open Agentic Web profile, CORS and bounded schema/runtime rules.

## Current release gates

| Publisher | Network |
| --- | --- |
| Plainly | `plainly_document_helper` |
| BacaJelas | `bacajelas` |
| VoiceLoom | `voiceloom` |
| Brief Desk | `brief_desk` |
| Deadline Desk | `deadline_desk` |

The five-publisher matrix uses live manifest/graph reads and fixture-isolated model transport so protocol compatibility can be tested independently of provider availability. A separate two-peer test requires BacaJelas and VoiceLoom to both complete before host synthesis. Brief Desk is separately entered as a raw network URL.

Recorded release-bound runs on 13 December 2026 also completed model-mediated tasks through BacaJelas, VoiceLoom and Deadline Desk; Deadline Desk traversed its same-origin read-only MCP capability. Those observations remain historical evidence for the recorded revisions, not guarantees of current third-party content or availability.

A successful run establishes the supported execution path with the pinned artifacts used for that run. It does not establish factual correctness, publisher identity beyond the contacted HTTPS origin, external adoption or permanent availability.
