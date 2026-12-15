# Provider qualification

Publisher-provided inference and caller-owned BYOK are separate trust and billing boundaries.

The browser reads `/api/status` before advertising the publisher route. The server admits only configured physical provider/model routes that satisfy current admission, quota, health and concurrency checks. Missing, expired or malformed admission fails closed. Publisher credentials and admission records remain server-side secrets.

BYOK accounts are created explicitly by the user and remain in the current browser session. The caller selects provider/model and approves task disclosure; provider billing and account limits remain caller-owned.

A provider qualification should inspect metadata where supported, select an exact route, execute a bounded authorized synthetic request, record model/tool/SSE/usage behavior, admit only current eligible routes, and re-check production through `/api/status`. Fixture tests never establish live entitlement or zero-charge conditions.
