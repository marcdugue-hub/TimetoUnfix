## Why

The published server image `ghcr.io/marcdugue-hub/ttufx-board-server:1.0.1` runs on `gcr.io/distroless/cc-debian12:nonroot`, taken unpinned. The daily Grype scan of the owner's VPS (2026-12-12) reports 16 findings with a fix available, all in Debian 12 packages of that base: `libssl3 3.0.20-1~deb12u2` (CVE-2026-75803, Critical: an AEAD tag not verified on an empty ciphertext, and 11 others) and `libc6 2.36-9+deb12u14` (4, one High). The fixed packages are in `bookworm-security`, but the current `cc-debian12:nonroot` (index `sha256:9dac0a79…`, 2026-12-12) still ships the vulnerable ones: rebuilding on it fixes nothing. The server is public on the Internet; the owner wants the fix shipped now as `1.0.2`.

## What Changes

- The runtime stage of `crates/board-server/Dockerfile` becomes `gcr.io/distroless/cc-debian13:nonroot` pinned by its index digest (`sha256:147226966a55b5d45e282d5c504872f2b0abcc2ef2a3a7eba44f8e175f872bdd`, Debian 13.8, no Grype finding with a fix on 2026-12-12). Debian 13 also matches the build stage `rust:1.98-slim` (Debian 13, glibc 2.41): the binary no longer runs on an older glibc than the one it was linked with.
- The pin is deliberate: a rebuild gives the same base, and the digest is bumped by a change of its own when a scan reports it stale.
- `server-packaging` gets the scenario of the pinned base, written first in `scripts/server-packaging.test.ts`.
- Decision record `docs/decisions/0150-server-base-debian13.md`.
- Released as `server-v1.0.2` from the `server-v1.0.1` commit (equal to `main` when the change starts), so nothing unreleased ships with it.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `server-packaging`: new requirement "The server image runs on a pinned distroless base".

## Impact

- Changed: `crates/board-server/Dockerfile` (the runtime `FROM` line and its comment), `scripts/server-packaging.test.ts`, `docs/decisions/README.md` (row of 0150).
- New: `docs/decisions/0150-server-base-debian13.md`.
- Unchanged: the Rust code and dependencies, the build stage, the user (`nonroot`, uid 65532), `/data` and `/srv/web`, the configuration, the database (no migration), the workflow, the ship script, the `deploy/` examples, the page and the desktop app. Rollback to `1.0.1` is safe.
