# Operation authority candidate

This opt-in Node/PostgreSQL boundary adds five-scope atomic admission, stable operation tombstones, database-clock leases, single-use dispatch admission, and durable unknown outcomes. It is not wired to every transport or to the legacy provider authority. A deployment must not run independent budget authorities for the same effects.

Provision all five scope rows with a restricted migration role. Bind principal identity from trusted authenticated context. The operation ID must be derived by the trusted coordinator from a stable logical operation, not generated afresh for each retry. No raw prompts, credentials or response bodies are stored.

Reserve -> begin (commit before external effect) -> settle (observed result digest). Cancel is available only before begin. Expired reserved operations release active capacity, retain the full cumulative charge and keep their identity. Expired dispatching operations become unknown and retain active capacity: expiry is not evidence that an external operation stopped. A lost begin acknowledgement must not trigger contact or retry. A restarted process cannot reconstruct a capability; unresolved effects require separate authenticated operator reconciliation, not this API. A known late response may settle using the original capability; this does not authorize publishing it to a stale investigation.

The namespace root lock serializes admission and transitions; contention can reduce throughput. Retained operation IDs consume space; there is no automatic deletion. Unit accounting is an abstract bounded reservation, not monetary/token accounting. Database rollback, independently witnessed admission, remote fencing, authenticated principal issuance and all transport integrations remain unclosed.

CI uses a disposable PostgreSQL service and spawns independent Node processes. Expiry tests move the deadline backward using trusted fixture SQL, avoiding wall-clock timing flakiness; process death uses SIGKILL. No production database or real external effects are used.
