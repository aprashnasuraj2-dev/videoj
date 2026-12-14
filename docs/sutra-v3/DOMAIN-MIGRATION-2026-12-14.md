# SUTRA custom-domain migration runbook — 2026-12-14

This is an operational runbook, not authorization to buy, transfer, attach or redirect a domain.

## Current identity

- Current compatibility/public origin: `https://sutra-c70.pages.dev`.
- The inspected SUTRA Pages project had no attached custom domain during the PR #106 investigation.
- The current origin is embedded intentionally in ingress/origin policy, public verification, peer compatibility metadata and historical qualification tooling. Historical evidence must not be rewritten.
- `deploy/sutra-pages/audit-origin-migration.mjs` inventories active code references and fails CI if a new canonical-origin dependency appears without explicit registration.

## Naming / ownership research

Do not use search-result absence as ownership proof. Registrar/zone ownership must be checked immediately before any purchase or DNS change.

- **`sutra.network`** is currently published as a premium resale domain rather than an unowned normal registration; public listings showed a $100 asking price during this review. No purchase is authorized.
- **SUTRA.AI / Sutra AI** is already used commercially and a U.S. software-services registration for `SUTRA.AI` is publicly reported. This creates avoidable brand-confusion risk for an AI software product. This is an engineering/brand risk observation, not legal advice.
- **OpenSutra** is already an active public Buddhist-text archive at `opensutra.org`.
- **Sutra Web** is already used by an active web-services business.
- Therefore the safest release choice today is to keep the current Pages hostname until the owner approves a distinguishable brand/domain after an actual registrar and rights check. The Open Agentic Web Challenge rules require a public URL, not a vanity domain.

## Migration invariant

The old Pages origin remains a working compatibility endpoint. A new origin is an additional public identity, not an excuse to break pinned peer URLs, exported records or old evidence.

## Authorized migration sequence

1. **Ownership gate:** owner supplies/approves the exact domain after registrar availability, renewal price and naming-conflict review. No purchase is performed by engineering automation.
2. **Pre-deploy policy:** add the exact new HTTPS origin to a static source-controlled compatibility policy. Never trust a request header, query parameter or dashboard string as an arbitrary forwarding origin.
3. **Pages first:** attach the new custom domain to the existing Pages project while keeping `sutra-c70.pages.dev` active. Serve identical static artifacts before changing canonical metadata.
4. **API compatibility bridge:** Pages Functions may normalize the exact authorized new browser origin to the existing private Worker canonical origin over the service binding. Do not expose a public Worker URL. Preserve old-origin behavior.
5. **Browser security:** requalify CSP, `connect-src`, CORS, referrer policy, frame/bridge messaging, storage origin scope, OAuth/account connection callbacks and cancellation behavior on both origins.
6. **Inference contract:** confirm Public AI contract/admission and BYOK account flows from both origins. Never loosen `SUTRA_ALLOWED_ORIGIN` to a wildcard.
7. **Publication identity:** update canonical/social URLs and new examples to the custom origin. Keep old agent manifests/network files directly fetchable; do not blindly redirect machine-readable artifacts whose origin/digest may be pinned.
8. **Peer interoperability:** validate inbound calls using the new origin, and consume the new publication from the independent neutral runner/upstream `check_partner.mjs`. Verify the old origin remains consumable.
9. **Persistence:** browser storage is origin-scoped; do not imply local settings move automatically. Exported Living Outcomes/execution records remain readable regardless of site origin where their schema permits.
10. **Search metadata:** update canonical link, OpenGraph/Twitter URL, sitemap/robots where present, README, SDK examples and competition URL only after both-origin qualification.
11. **Rollback:** preserve the prior Pages deployment and private Worker version. If new-origin API or peer behavior fails, remove the custom alias/canonical promotion while keeping the old origin unchanged.

## Active migration surfaces

The executable inventory is produced by:

`node deploy/sutra-pages/audit-origin-migration.mjs`

For an approved candidate origin:

`node deploy/sutra-pages/audit-origin-migration.mjs --target=https://approved.example`

The report deliberately separates ingress, preview, public-verification, peer-compatibility, browser-qualification and release-tooling references. A green audit means the known source surface is inventoried; it does **not** prove DNS, TLS, OAuth or live browser behavior.
