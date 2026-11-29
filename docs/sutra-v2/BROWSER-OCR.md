# Browser-side local image OCR — bounded candidate integration

**Scope:** PR #66 integration only; does not enable production, external model/search contact, automated evidence admission or any new agent authority. This module is adapted from the supplied `ocr-lazy-load-package.zip` (MIT; see its README).

### Use

1. Open SUTRA's existing objective field and expand **Add image or screenshot (local OCR)**.
2. Choose a PNG/JPEG/WebP image (8 MiB maximum). The selected file is previewed locally. No OCR worker is loaded until **Extract text on this device** is pressed.
3. The browser lazily loads its own pinned Tesseract.js 5 worker, core WASM and English model from *same-origin*, not CDN. It performs local OCR using viewport regions and sequential <=1024 × 1024 tiles. OCR results stay in memory; no image pixels or OCR text are uploaded. The OCR module exposes the supplied package's `OCRQueue`, `OCRRegion`, and `ViewportRegion` concepts, with cancellation and bounded results.
4. Read and correct the editable result. **Use as question** requires an empty existing question; **Append to question** enforces 1,000-character combined limit. **Stage text as evidence** uses the already existing source staging form, requires the user to click its Add Source control, and retains `unverified_local_ocr` lineage. OCR never auto-admits facts, source authenticity, numerical bindings, meaning or external disclosure.
5. Choose an existing SUTRA research/review agent operation with its own consent and budget. The reviewed source text can then be used without using remote model vision/OCR tokens, but normal analysis/model calls, if explicitly authorized, may still consume tokens. The original image does not enter remote context.

### Security and performance

- Browser only, optional, disabled until explicit request. One in-process queue/worker. Source ImageBitmap closed on dispose, one <=1024 × 1024 RGBA tile materialized at a time; <=8,388,608 source pixels, <=32 tiles, <=16,384 output characters, <=500 word records.
- Model and worker assets are copied into `dist/ocr-assets/v1/` during the pinned V2 build. Existing CSP stays `connect-src 'self'`; no expanded external egress. The existing opt-in PWA shell selectively caches those exact public assets *after they are requested*. No document, image or OCR text is cached by the service worker.
- English only in this integration. The reference package mentions many languages, but unsupported packs are not advertised as available. PDF is handled by the existing separate document pipeline; this browser upload accepts images only.
- Tesseract confidence is an engine metric, not an empirical truth probability. OCR cannot authenticate a document, detect a hidden edit, establish independence, interpret a chart reliably or replace source review.
- The ZIP's reported first-result and steady-state timings were not independently measured here and are **not** treated as SUTRA performance guarantees. Cold WASM/model download, device speed and image complexity vary substantially.
- The supplied ZIP's unscoped coordinate cache and cancellation-promise edge cases are not reused; results are scoped to a single queue/image and no OCR text is persisted to `idb`. The pinned `idb@8` is installed per the supplied integration package, but not used to store private evidence.
- No production promotion: existing SUTRA release gates and owner approval remain in force.

### Evidence

Re-run the new Node OCR queue tests, browser image-intake test, and existing SUTRA workspace/browser/security acceptance on the exact new candidate head. A mock worker verifies queue semantics but **does not** prove real model accuracy or physical mobile performance. Local on-device smoke with the actual bundled English model is separately required before public release.
