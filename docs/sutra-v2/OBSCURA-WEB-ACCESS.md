# Optional Obscura source and browser adapter (development only)

SUTRA keeps the pinned-public-HTTP reader as its default. JavaScript rendering is an additive operator-enabled **local** enhancement for sparse JS-shell HTML; it is not public or generally deployable. The engine source is linked as a Git submodule at third_party/obscura, pinned to commit efe1c95962b33935fe9c53851566211074efe147 (Apache-2.0; preserve upstream notices). The Rust code (obscura-browser, obscura-js, obscura-net, obscura-ssrf, obscura-dom, obscura-cdp, obscura-cli, etc.) remains upstream rather than duplicating a potentially megabyte-scale moving fork.

## Build the source once on a trusted development host
    git submodule update --init third_party/obscura
    cd third_party/obscura
    cargo build --release -p obscura-cli --bin obscura --no-default-features
    # Optionally install the resulting binary in an absolute path.

SUTRA does **not** download a binary or compile Rust in the user's browser. Install a **trusted, reviewed build** and enable on a trusted local Node host:

    SUTRA_ENABLE_OBSCURA=1 SUTRA_OBSCURA_BIN=/absolute/path/to/obscura node apps/sutra-v2/research-workspace.mjs

The capability/preview discloses the opt-in scope allowJsRendering. Existing requests, model-only investigations, PDF, raw text/JSON/CSV and deterministic replay follow the unchanged path. A static HTML body is retrieved and robots-admitted first with SUTRA's pinned TLS transport. Only a short, likely-JS-shell HTML page can trigger one extra Obscura navigation per origin, up to three origins in a session, while a second document reservation is charged. Obscura uses no stealth, no local/private-network opt-in, no proxy, no credentials, no persistent browser profile and no arbitrary operator-supplied JS expression. Output and subprocess lifetime are capped. Rendered text passes through the existing bounded, non-executing HTML scanner. A failure returns the static version with an explicit reason. Cancellation fails closed.

**Important production gaps:** the second navigation is performed by the native browser engine, not the SUTRA pinned TLS socket. Obscura subresources and redirects can contact additional public hosts; its internal subresource bandwidth is *not* measured by SUTRA's response-byte ledger. Rechecking the final page URL after navigation limits admitted evidence, but does not undo any intermediate network contact. Robots and site terms remain applicable. Obscura executes untrusted V8 code in-process: its built-in SSRF protection and watchdog are not an OS security sandbox. Production enablement requires a network-isolated container/VM, hostname/redirect/subresource egress enforcement, overall bandwidth meter, an approved evidence-provenance review, browser-based live smoke tests and a separately approved release. Do not set SUTRA_ENABLE_OBSCURA on a public/hosted process.

The CLI is started fresh per render: cold starts may erase some of Obscura's per-page gains. Comparison of memory/startup/page-load claims must be tested on identical pages, warmed/cold, with CPU/RSS, final DOM quality, blocked cases and network bytes. Do not describe upstream benchmark figures as measured SUTRA improvements.

The adapter records per-render wall time (`durationMs`) for instrumentation, distinguishes no-material-gain pages and refuses to claim that the installed binary matches the pinned source commit (binary attestation is not implemented). Failing dispatch/checkpoint fences propagate without starting a browser; no fail-open fallback on those failures.


## Phase 2 production isolation candidate (PR #74, 2026-11-29)

The development renderer above remains intentionally non-production. PR #74 adds a separate production-only boundary in `obscura-production.mjs`; callers must supply an expected SHA-256 for the local `obscura` binary.

The Linux runner creates a fresh network namespace and veth pair per render. It installs no default route and sets namespace OUTPUT policy to DROP. The only allowed TCP destination is a host-side SUTRA CONNECT proxy on the veth address. That proxy accepts only exact pre-reviewed HTTPS hostnames on port 443, resolves once per hostname, rejects private/special or mixed DNS answers through the existing public-address policy, pins one selected address for the render session, refuses unlisted cross-origin redirects/subresources, and meters encrypted bytes in both directions. There is no automatic address fallback.

Inside the namespace the Rust process runs under Bubblewrap with a read-only binary/runtime view, isolated PID/IPC/UTS state, private `/tmp`, no persistent HOME state, private-network override disabled, and `prlimit` ceilings for address space, CPU time, file descriptors and process count. GNU time records user/system CPU and maximum RSS. The research artifact carries the binary digest, isolation mode, egress-policy identifier, proxy counters and resource measurements; the legacy direct-spawn renderer still reports subresource metering as false.

The dedicated `obscura-production` CI job checks the exact upstream submodule commit `efe1c95962b33935fe9c53851566211074efe147`, builds the Rust CLI from that source, hashes the binary, and runs a local-only TLS fixture. A test-only public-address alias is assigned to loopback so public-address admission and TLS hostname checks execute without sending packets to a public site. An intentionally unlisted external script host must be denied.

This is an isolation/resource proof, not source authenticity, renderer correctness for every website, or permission to enable unrestricted production web access.
