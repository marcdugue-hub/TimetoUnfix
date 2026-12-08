## Context

The online server (`crates/board-server`, decisions 0101, 0102, 0107, 0111, 0112) already has an image definition, `crates/board-server/Dockerfile`: a Rust build stage, then a distroless non-root image holding the binary, the page built beforehand (`dist/`, copied to `/srv/web`) and a default configuration `/data/board-server.toml` in a `/data` volume. It already sends its own content security policy with the page (`CONTENT_SECURITY_POLICY` in `crates/board-server/src/lib.rs`, spec `sync-server`). The deployment itself is done later with the owner (brief of issue #245); this change only prepares the repository. The repository is public: no personal data, no secret.

Nobody could answer questions during this step: every choice below is the simplest reading of the brief and is recorded here.

## Goals / Non-Goals

**Goals:**
- Publish the image to GHCR at an exact version, only by hand or on a `server-v*` tag.
- Ship the same image from the Mac to the server over SSH, without GitHub, when the owner asks.
- Hardened examples (`compose.yml`, `Caddyfile`, configuration) with placeholders only, and an operator guide.
- Tests that check all of it locally, without Docker, GHCR or a server.

**Non-Goals:**
- Deploying, provisioning the VPS, installing Caddy, the `edge` network or the weekly `docker compose pull` (done with the owner, by hand).
- Changing the server, its configuration fields, its `Dockerfile` or its security policy.
- Multi-architecture images (`linux/amd64` only, the VPS's).
- Signing or attesting the image.

## Decisions

**D1. The image definition is reused as is.** The workflow and the script both build `crates/board-server/Dockerfile` with the repository root as context, after `npm run build` (the `Dockerfile` copies `dist/`). No second `Dockerfile`, no change to it. The image keeps putting its default `board-server.docker.toml` in a new volume; the operator replaces it with a copy of `deploy/board-server.toml` filled in.

**D2. Workflow `.github/workflows/server-image.yml`.** Triggers: `workflow_dispatch` with a required input `version`, and `push` of tags `server-v*`; nothing else (no `pull_request`, no branch push, no schedule). One job on `ubuntu-latest`, `permissions: contents: read, packages: write`: checkout, setup-node from `.nvmrc`, `npm ci`, the local action `./.github/actions/setup-rust` (as in `ci.yml`), `npm run build`, a step that takes the version from `github.ref_name` (stripping `server-v`) or from the input and fails unless it matches `^[0-9]+\.[0-9]+\.[0-9]+$`, a step that lowercases `github.repository_owner` (GHCR requires lowercase), then `docker/setup-buildx-action`, `docker/login-action` to `ghcr.io` with `GITHUB_TOKEN`, and `docker/build-push-action` with `file: crates/board-server/Dockerfile`, `context: .`, `platforms: linux/amd64`, `push: true` and one tag `ghcr.io/<owner>/ttufx-board-server:<version>`. No `latest` and no `docker/metadata-action` (it adds moving tags by default). The workflow is not added to the path lists of the other workflows: it runs only on its own triggers. Choice: the image name is `ttufx-board-server`, the local name the README already uses.

**D3. Ship script `scripts/ship-server-image.ts`**, run with `node scripts/ship-server-image.ts --host <ssh host> --image <repository> --version <x.y.z> [--dry-run]` (Node runs TypeScript directly, like `scripts/collab-measure.ts`). It exports a pure function `shipCommands({ host, image, version })` that returns the commands in order (`npm run build`; `docker buildx build --platform linux/amd64 -f crates/board-server/Dockerfile -t <image>:<version> --load .`; `docker save <image>:<version> | ssh <host> docker load`) and a function that checks the arguments (host and image present, version exact). The main part prints the commands under `--dry-run`, otherwise runs them one after the other through a shell and stops at the first failure. Choices: `--image` is required (no default holding an account name), the image is tagged with the same repository as on GHCR so that the compose file on the server finds it either way; the script never edits the compose file nor restarts the container (printing the next step: change the tag in `compose.yml`, `docker compose up -d`). No `npm` script entry: the README gives the command.

**D4. `deploy/` holds examples only.** `deploy/compose.yml`: one service `board-server`, `image: ghcr.io/<account>/...` is not valid in a compose file, so the placeholder is the literal account `your-account` (`ghcr.io/your-account/ttufx-board-server:1.0.0`, with a comment); `networks: [edge]` and `networks.edge.external: true`; no `ports`; `cap_drop: [ALL]`; `security_opt: ["no-new-privileges:true"]`; `read_only: true`; `tmpfs: [/tmp]`; `restart: unless-stopped`; `cpus: 2` and `mem_limit: 2g` (the service-level keys, honored by `docker compose` without swarm; choice over `deploy.resources.limits`, equivalent there); `volumes: [ttufx-data:/data]` with the named volume `ttufx-data` declared. No health check: the distroless image has no shell nor `curl`, Caddy reaches `/healthz` when needed.

**D5. `deploy/Caddyfile`.** Placeholder domains `timetounfix.example.org` and `ttufx.example.org`. The main site: `encode zstd gzip`, `header ?Content-Security-Policy "<policy>"` and `reverse_proxy board-server:7171`. Caddy's `reverse_proxy` passes WebSocket upgrades through by itself (no matcher, no extra directive), which a comment says. The `?` prefix sets the header only when the response has none: the server's own policy stays the authority (its image route `/media/` sends a stricter one that a forced header would break); the fallback equals `CONTENT_SECURITY_POLICY`, checked by a test so that both never drift. The short site: `redir https://timetounfix.example.org{uri} permanent`. Choice: no other security header (the server sends `nosniff` where needed; HSTS is a deployment decision left to the owner, mentioned in the README).

**D6. `deploy/board-server.toml`.** The configuration of a deployed server, distinct from `crates/board-server/board-server.example.toml` (which stays the file of the defaults, tested to equal them): `listen = "0.0.0.0:7171"`, `data_dir = "/data"`, `web_root = "/srv/web"`, `public_url = "https://timetounfix.example.org"`, both providers with their real public issuers and placeholder client ids and secrets (`"<client id of the Google client>"`), one admin whitelist entry `admin@example.org`, `trust_address_roles = false`, privacy fields commented out with placeholders, and every other field of `Config` at its default value with its comment (copied from the example of the defaults). Choice: the e-mail domain is `example.org`, reserved (RFC 2606), like the site domains.

**D7. Tests, runnable locally without Docker.**
- `crates/board-server/tests/deploy.rs` (`cargo test -p board-server --test deploy`): `include_str!` of `deploy/board-server.toml` parsed by `Config::parse` (accepted, the deployed values, both providers, a public address, `trust_address_roles` false), and of `deploy/Caddyfile`, whose quoted `Content-Security-Policy` value equals `board_server::CONTENT_SECURITY_POLICY`. A Rust test because only the server's reader and constant are the truth.
- `scripts/server-packaging.test.ts` (Vitest, already included by `vite.config.ts`): reads the workflow, `deploy/compose.yml`, `deploy/Caddyfile`, `deploy/board-server.toml`, `README.md` and `crates/board-server/src/config.rs` as text, like `scripts/packaging.test.ts` (no YAML dependency added): triggers, platform, tags, compose hardening keys, Caddy directives, every `pub <field>:` of `struct Config` present in the example under a comment, placeholders only, README section. The ship script: `shipCommands` called directly, and the script spawned with `--dry-run` with a `PATH` whose first directory holds fake `docker`, `ssh` and `npm` that append to a log file: the log stays empty.
- Each scenario of the spec is one test named `<Requirement> › <Scenario>` (a `describe` per requirement, an `it` per scenario; in Rust the snake-cased name).

**D8. Gate step, not a test: a real build smoke.** Before the change ends, when Docker is available: `npm run build`, then `docker buildx build --platform linux/amd64 -f crates/board-server/Dockerfile -t ttufx-board-server:gate --load .` and `docker compose -f deploy/compose.yml config --quiet` (the external network need not exist for `config`); `docker run --rm -v "$PWD/deploy/Caddyfile:/etc/caddy/Caddyfile:ro" caddy:2 caddy validate --config /etc/caddy/Caddyfile`. Nothing is pushed. If Docker is missing, the gate says so and the text tests remain the check.

**D9. Spec rule "verifiable through the UI".** This capability has no UI: its scenarios are checked by reading the files and running the script, the end-to-end check being the gate smoke of D8 and the deployment with the owner. Recorded as a deliberate exception.

**D10. HostAdapter and layering.** Nothing of this change runs in the page or the desktop shell: no HostAdapter part, no new crate or page module, `layering.rs` and `src/layering.test.ts` unchanged. `crates/board-server/tests/deploy.rs` uses only `board-server` itself.

**D11. Docs.** `README.md`: a section "Deploying the online server" (OIDC clients from decision 0111's steps with the redirect addresses, `deploy/` files, the configuration in the volume at `/data/board-server.toml`, the volume `ttufx-data`, publishing by tag `server-vX.Y.Z` or by hand, shipping without GitHub, upgrade = change the exact tag then `docker compose pull && docker compose up -d`, rollback = put the previous tag back then the same; a backup of the volume before an upgrade). The stale sentence of the development section saying not to expose the server publicly (written before owner sign-in) is corrected to point at the new section. Decision record `docs/decisions/0127-server-packaging.md` and its row in `docs/decisions/README.md`.

## Risks / Trade-offs

- [Text tests can pass on a file that a real tool rejects] → the gate smoke of D8 runs the real `docker compose config`, `caddy validate` and image build.
- [An `amd64` build on an Apple Silicon Mac is emulated and slow (Rust compile under QEMU)] → accepted: the script is for the rare case the owner asks for it; GHCR is the usual path.
- [`docker save | ssh docker load` sends the whole image each time] → accepted for a small distroless image; no registry on the server.
- [The fallback policy in the Caddyfile could drift from the server's] → the Rust test compares it with the constant.
- [A pushed `server-v*` tag with a bad version] → the version step fails before any push.

## Migration Plan

Nothing to migrate: new files only. The first real publication is a `server-v1.0.0` tag pushed by the coordinator or the owner during the deployment.

## Open Questions

None blocking. Left to the owner at deployment: the real domains, HSTS, log rotation of the host, the backup of the volume.
