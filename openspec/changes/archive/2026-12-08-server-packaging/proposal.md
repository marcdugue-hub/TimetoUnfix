## Why

The online mode (decisions 0101, 0102, 0107, 0111) runs on a server the owner will deploy later, by hand, on a small server behind Caddy. Everything that deployment needs must be ready in the (public) repository beforehand: a published image at an exact version, a way to ship the image without GitHub, hardened examples of the container and the proxy, an example configuration documenting every guard, and an operator guide. Today there is only the development `Dockerfile` and a defaults-only example configuration.

## What Changes

- A workflow `.github/workflows/server-image.yml`, started only by hand (`workflow_dispatch`, with a version input) or by a `server-v*` tag, never on a pull request or a push to a branch: it builds the page, then the existing image of `crates/board-server/Dockerfile` for `linux/amd64`, and pushes it to GHCR under its exact version only (no `latest`, no moving tag).
- A local script `scripts/ship-server-image.ts`: builds the same image on the Mac (`docker buildx build --platform linux/amd64`) and loads it on the server over SSH (`docker save | ssh <host> docker load`), without GitHub; a `--dry-run` mode prints the commands and runs none.
- A new folder `deploy/` of examples only, with placeholders: `deploy/compose.yml` (external network `edge`, no published port, `cap_drop: [ALL]`, `read_only` with a tmpfs, `no-new-privileges`, `restart: unless-stopped`, 2 vCPU and 2 GB of RAM, a named data volume, the image at an exact version), `deploy/Caddyfile` (WebSocket proxying, `ttufx.` redirected to `timetounfix.`, a fallback content security policy with `wss:`), and `deploy/board-server.toml` (the production configuration, every field of the server's configuration present and documented).
- Tests (Vitest and `cargo test`) that read these files and the scripts, runnable locally without Docker, GHCR or a server.
- `README.md`: a deployment section (Google and Microsoft OIDC clients, the configuration file, the volume, upgrade and rollback); decision record `docs/decisions/0127-server-packaging.md`.

## Capabilities

### New Capabilities

- `server-packaging`: how the image of the online server is built, published and shipped, and the deployment examples and guide that come with it.

### Modified Capabilities

None. The server's behavior (spec `sync-server`) and its image are unchanged.

## Impact

- New: `.github/workflows/server-image.yml`, `scripts/ship-server-image.ts`, `deploy/compose.yml`, `deploy/Caddyfile`, `deploy/board-server.toml`, `scripts/server-packaging.test.ts`, `crates/board-server/tests/deploy.rs`, `docs/decisions/0127-server-packaging.md`.
- Changed: `README.md` (deployment section), `docs/decisions/README.md` (row of 0127).
- Unchanged: `crates/board-server/Dockerfile` (reused as is), the server code, the page, the desktop app and its packaging workflows. No new dependency.
