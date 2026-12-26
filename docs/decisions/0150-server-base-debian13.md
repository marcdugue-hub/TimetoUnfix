# 0150 - The server image runs on distroless Debian 13, pinned by digest

**Status**: Accepted (owner's decision through the VPS ops agent, 2026-12-12; change `server-base-debian13`, release `server-v1.0.2`). Amends the runtime base of 0102 and 0127.

## Context

The daily Grype scan of the owner's VPS (2026-12-12) reported 16 findings with a fix available in `ghcr.io/marcdugue-hub/ttufx-board-server:1.0.1`, all in the Debian 12 packages of `gcr.io/distroless/cc-debian12:nonroot`: `libssl3 3.0.20-1~deb12u2` (CVE-2026-75803 Critical, 4 High, 7 Medium or Low) and `libc6 2.36-9+deb12u14` (1 High, 3 Medium or Low). The fixed packages were in `bookworm-security`, but the current `cc-debian12:nonroot` (index `sha256:9dac0a79194e45a7da0158a9c6da57b217585af0786db3845d1f0ec1a0dd182f`) still shipped the vulnerable ones. The base was not pinned, and the build stage `rust:1.98-slim` was already Debian 13 (glibc 2.41).

## Decision

- The runtime stage is `gcr.io/distroless/cc-debian13:nonroot@sha256:147226966a55b5d45e282d5c504872f2b0abcc2ef2a3a7eba44f8e175f872bdd` (Debian 13.8; Grype `--only-fixed`: no finding on 2026-12-12). Rejected: waiting for a Debian 12 distroless rebuild (no fix now), grafting the patched packages into the Debian 12 base (hand-kept package metadata).
- The digest is pinned and bumped on purpose, by a change of its own, when a scan reports the base stale.
- `scripts/server-packaging.test.ts` checks the last `FROM` of the Dockerfile.

## Consequences

- Same `nonroot` user (uid 65532), same `/data` and `/srv/web`, same configuration, no migration; rollback to 1.0.1 is safe. The runtime glibc (2.41) now matches the one the binary is linked with.
- A pinned base no longer follows distroless updates by itself: the VPS scan is the reminder.
