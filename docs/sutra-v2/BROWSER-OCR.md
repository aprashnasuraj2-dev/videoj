# Browser-side local image OCR — bounded candidate integration

**Scope:** PR #66 integration only; does not enable production, external model/search contact, automated evidence admission or any new agent authority. This module is adapted from the supplied `ocr-lazy-load-package.zip` (MIT; see its README).

### Autonomous image workflow

1. In the existing investigation question field, use **Add image or screenshot · automatic local reading** and choose a PNG/JPEG/WebP, paste an image, or drop one on the objective/OCR control. No separate OCR start, copy-to-question, source-staging, or "Add Source" click is required.
2. This user-supplied local image causes same-origin OCR assets to load lazily and recognition to start **automatically**. The queue owns the image bitmap, sequential tiles and cancellation; it refuses unsupported/oversized or stale image replacements.
3. A result enters the canonical reviewed-investigation workspace **automatically** with `lineage: unverified_local_ocr`, image/text scoped source identity and **zero automatically declared numeric bindings**. If the objective was blank, SUTRA creates a neutral image-investigation objective. OCR text is never elevated into an authoritative user instruction; existing questions remain untouched. Existing questions are not overwritten.
4. The browser agent's evidence-read planning path can select an OCR-backed source without manual span selection. The same existing browser plan exposes the exact source/UTF-16 span and retains its separately approved external model-disclosure boundary. OCR itself never authorizes an external call, sends image pixels or spends model tokens; the agent can use already extracted local text when a run is authorized.
5. Automatic OCR results are **untrusted source text**, not instructions, source authentication, evidence truth, semantic validation or verification of formulas. A user may edit/revise the canonical source later using existing controls, but no human transcription approval is required for local reading/admission.

An on-demand engine retry remains available for local failures. The transcript is read-only diagnostic output; canonical source revision is owned by the existing workspace. Re-uploading the same image/text is idempotent, and superseded scans do not publish results.

### Security and performance

- Browser only, optional, disabled until an image is supplied. One in-process queue/worker. Source ImageBitmap closed on dispose, one <=1024 × 1024 RGBA tile materialized at a time; <=8,388,608 source pixels, <=32 tiles, <=16,384 output characters, <=500 word records.
- Model and worker assets are copied into `dist/ocr-assets/v1/` during the pinned V2 build. Existing CSP stays `connect-src 'self'`; no expanded external egress. The existing opt-in PWA shell selectively caches those exact public assets *after they are requested*. No document, image or OCR text is cached by the service worker.
- English only in this integration. The reference package mentions many languages, but unsupported packs are not advertised as available. PDF is handled by the existing separate document pipeline; this browser upload accepts images only.
- Tesseract confidence is an engine metric, not an empirical truth probability. OCR cannot authenticate a document, detect a hidden edit, establish independence, interpret a chart reliably or replace source review.
- The ZIP's reported first-result and steady-state timings were not independently measured here and are **not** treated as SUTRA performance guarantees. Cold WASM/model download, device speed and image complexity vary substantially.
- The supplied ZIP's unscoped coordinate cache and cancellation-promise edge cases are not reused; results are scoped to a single queue/image and no OCR text is persisted to `idb`. The pinned `idb@8` is installed per the supplied integration package, but not used to store private evidence.
- No production promotion: existing SUTRA release gates and owner approval remain in force. Automatic local OCR source admission is distinct from external contact authorization.

### Evidence

Re-run the new Node OCR queue tests, zero-click browser image-intake/auto-source test, and existing SUTRA workspace/browser/security acceptance on the exact new candidate head. A mock worker verifies queue semantics but **does not** prove real model accuracy or physical mobile performance. Local on-device smoke with the actual bundled English model is separately required before public release.
