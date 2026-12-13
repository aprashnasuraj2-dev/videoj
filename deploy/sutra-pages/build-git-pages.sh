#!/bin/sh
# Cloudflare Pages Git integration: run from repository root. Never deploy here.
set -eu
cd "$(dirname "$0")/../.."
node deploy/sutra-pages/generate-preview-origin.mjs
node --version
python3 --version
# Pin the compiler used by the verified ingress candidate. Cloudflare's v3
# build image does not promise a preinstalled Rust toolchain.
RUST_TOOLCHAIN=1.100.0
if ! command -v rustup >/dev/null 2>&1; then
  curl --proto '=https' --tlsv1.2 -fsSL https://sh.rustup.rs -o /tmp/sutra-rustup-init.sh
  sh /tmp/sutra-rustup-init.sh -y --profile minimal --default-toolchain none
  . "$HOME/.cargo/env"
fi
rustup toolchain install "$RUST_TOOLCHAIN" --profile minimal --target wasm32-unknown-unknown
export RUSTUP_TOOLCHAIN="$RUST_TOOLCHAIN"
npm ci --prefix apps/sutra-v2 --include=dev
node apps/sutra-v2/build.mjs
node --test apps/sutra-v2/test/build-contract.test.mjs
# Standalone Pages has no private-worker binding requirement.
# This is the same canonical v2 asset build, not the legacy learner.
test -s apps/sutra-v2/dist/index.html
test -s apps/sutra-v2/dist/runtime.js
test -s apps/sutra-v2/dist/agents/consumer.network.json
test ! -e apps/sutra-v2/dist/agents/sutra.network.json
test -s apps/sutra-v2/dist/ocr-assets/v1/lang/eng.traineddata.gz
test -s apps/sutra-v2/dist/support-lattice.wasm
printf '%s\n' 'SUTRA Pages browser artifact ready: apps/sutra-v2/dist; no deployment executed.'
