# SUTRA autonomous research package

This package implements a bounded, operator-controlled research pipeline separate from the static consumer's direct browser capabilities.

## Boundary

The trusted research host may perform fixed search-provider calls, admitted public HTTPS document acquisition, optional sandboxed PDF/OCR processing and deterministic evidence indexing. Missing provider/search permission is explicit; nothing is simulated as live research.

Public documents, search results and model output remain untrusted. Source matching, domain diversity and lexical coverage do not prove factual correctness or independent corroboration.

## Execution model

A research manifest defines an objective, disclosure scope and hard budgets for searches, documents, depth, duration, bytes and estimated cost. Preview is contact-free. Execution requires explicit approval of public contact, estimated cost and the exact plan pin.

Credentials are supplied only through the trusted process environment. They are never stored in the manifest, browser, repository or exported report.

## Network safety

Public acquisition rejects private/local destinations, credentials in URLs and unsupported schemes. Redirects, cross-origin links, query parameters, PDFs and OCR require their corresponding explicit scope. DNS/TLS, robots policy, byte/page/process limits and sandbox availability are enforced by the host profile.

## Recovery

Durable checkpoints are optional and contain objective/query/public-text state; treat them as private local data. Resume requires the retained checkpoint pin and a new destination. Unknown external dispatch outcomes are never replayed automatically.

## Verification

The package has injected-provider unit/stress tests plus separately authorized live-provider smoke workflows. Fixture tests do not establish current provider entitlement.

For browser/product integration status see [../../docs/engineering/ENGINEERING-STATUS.md](../../docs/engineering/ENGINEERING-STATUS.md). For the sandboxed web-access details see [../../docs/engineering/OBSCURA-WEB-ACCESS.md](../../docs/engineering/OBSCURA-WEB-ACCESS.md).
