# SUTRA private edge service

`services/sutra-api` is the private Worker behind the same-origin Pages API surface. It is not intended to expose a standalone public `workers.dev` inference endpoint.

## Public browser-facing routes

- `GET /api/status` — current publisher-route admission/capacity metadata.
- `POST /api/infer` — internal same-origin inference alias.
- `POST /api/v1/chat/completions` — OpenAI-compatible publisher-funded facade backed by the same admission/quota/streaming core.
- `/api/source-tools` — restricted stateless read-only MCP JSON profile.
- `/api/research/web/*` — bounded search-only research routes only when their exact production policy admits them.
- unknown `/api/*` paths fail closed rather than falling through to application HTML.

Visitor Authorization headers are not accepted for publisher-funded inference. Provider credentials, admission evidence and HMAC secrets remain server-side.

## Admission and resource controls

Inference is enabled only when configuration, physical provider/model admission, quota, concurrency and route health all permit the request. Logical task admission and upstream provider attempts are separately bounded. Streams have total, first-token and inter-token deadlines; incomplete streams never become successful answers.

Daily/client/concurrency ceilings are deployment configuration, not a billing guarantee. Provider account-wide usage, entitlement and pricing remain external operational dependencies.

## BYOK boundary

BYOK does not pass through this publisher credential path. Caller-owned accounts are configured in the browser and sent to the selected provider according to the consumer policy.

## Validation

From repository root:

```sh
node --test services/sutra-api/test/*.test.mjs
```

The standard suite uses deterministic injected provider/stream fixtures and does not contact a paid provider. Local Workerd/Durable Object tests exercise storage/concurrency behavior separately.

Deployment and rollback procedure: [../../deploy/sutra-pages/GIT-PAGES-RELEASE.md](../../deploy/sutra-pages/GIT-PAGES-RELEASE.md).
