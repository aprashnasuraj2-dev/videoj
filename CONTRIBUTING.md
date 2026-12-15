# Contributing to SUTRA

Start from current `main` and keep changes scoped. The production application lives in `apps/sutra-v2`; shared execution, inference, consent, knowledge and workspace behavior belongs in the corresponding package rather than being duplicated in the UI.

For application changes:

```sh
npm ci --prefix apps/sutra-v2
RUSTUP_TOOLCHAIN=1.100.0 npm run build:consumer
npm run test:consumer
npm run test:pages
```

For shared knowledge changes, run `npm run test:knowledge`. Provider, runtime and security changes must also run their package/service tests and the relevant exact-head GitHub Actions workflows.

Contributions should include failure behavior and limits, retain license/attribution for reused components, and distinguish deterministic fixtures from observed live behavior. Do not include credentials or private user data in fixtures, logs or artifacts.

Current architecture and release boundaries are documented under [docs/engineering](docs/engineering/ENGINEERING-STATUS.md).
