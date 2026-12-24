## Context

Hotfix of the server image (see the proposal). Grype `--only-fixed` on `1.0.1`: 1 Critical, 5 High, 7 Medium, 3 Low, all in `libssl3` and `libc6` of the distroless Debian 12 base. Distroless has not rebuilt `cc-debian12` with the `bookworm-security` packages yet.

## Goals / Non-Goals

**Goals:** ship an image without those findings now; make the base reproducible.
**Non-Goals:** any change of the server, its dependencies, configuration or deployment.

## Decisions

- **D1. Runtime base `gcr.io/distroless/cc-debian13:nonroot`, pinned by its index digest.** Options weighed with the owner (through the coordinator, 2026-12-12): (A) Debian 13 distroless now; (B) wait for the Debian 12 distroless rebuild; (C) graft the patched `.deb` files into the Debian 12 base by hand. The owner chose A: it is the only one that fixes now without hand-kept package metadata, and it aligns the runtime glibc (2.41) with the build stage `rust:1.98-slim` (Debian 13). The pin is the multi-platform index digest; the workflow builds `linux/amd64` from it.
- **D2. The pin is bumped on purpose.** `FROM <image>:<tag>@sha256:<digest>` keeps the tag readable and makes Docker use the digest. A new digest comes with a change of its own after a scan (the owner's VPS scans the running image every day).
- **D3. Test.** `scripts/server-packaging.test.ts` reads the Dockerfile as text (like the other scenarios) and checks that the last `FROM` is a `gcr.io/distroless/cc-debian13:nonroot` image with a `@sha256:` digest of 64 hex digits. The real image is checked at release: a smoke start with the production options and Grype on the published image.

## Risks / Trade-offs

- [The base distribution changes (Debian 12 → 13)] → same `nonroot` user and uid, same paths; the server binary is statically linked except glibc and libgcc, which the build stage already took from Debian 13. A smoke start (read-only root, tmpfs `/tmp`, all capabilities dropped, no new privileges, `/health`) is run before the tag.
- [A pinned digest goes stale] → the daily scan of the VPS reports it; a new change bumps it.
