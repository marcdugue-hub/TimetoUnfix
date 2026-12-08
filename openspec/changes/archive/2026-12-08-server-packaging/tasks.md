# Tasks

Strict TDD (AGENTS.md, Workflow; `.agents/skills/opencode-batch/scripts/tdd-protocol.md`): each "Write the failing test" task is committed alone with its `Red:` line after it was seen failing for the right reason (an assertion on a value, a key, a directive or a missing line; never a missing file, a compile error or a type error). The shells of section 1 come first, each in its own commit with a `Stub:` line, so that every later Red fails on an assertion. Each "Implement" task is committed alone with its `Green:` line. A test that passes at once is committed as a guard, and its Red line says so and why; if it fails, its own Green follows (a fix in the file, never in the test). Test names are `<Requirement> › <Scenario>` exactly as in the delta spec (Vitest: a `describe` per requirement, an `it` per scenario; Rust: the snake-cased name, design D7).

Test levels and commands (nothing needs Docker, GHCR or a server):

- Files and script: `npx vitest run scripts/server-packaging.test.ts -t "<scenario>"` (below: "the Vitest file").
- Server reader and policy: `bash scripts/cargo.sh test -p board-server --test deploy` (below: "the Rust file").

## 1. Shells (first, so that every Red fails on an assertion)

- [x] 1.1 Stub: `deploy/compose.yml` (`services: {}`), `deploy/Caddyfile` (a comment line only), `deploy/board-server.toml` (a comment line only), `.github/workflows/server-image.yml` (`on: workflow_dispatch` only, one job with a single `echo` step), and `scripts/ship-server-image.ts` exporting `shipCommands()` returning `[]` and `checkArguments()` returning no error, its main part doing nothing. Own commit with a `Stub:` line. Run `npm run lint`, `npm run typecheck` and `npm run test:unit`: green.

## 2. The workflow

- [x] 2.1 Write the failing test `The server image is published only by hand or by a server tag › The workflow starts only by hand or on a server tag` in `scripts/server-packaging.test.ts`. Run the Vitest file; expected failure: no `server-v*` tag trigger and no required `version` input in the stub.
- [x] 2.2 Implement the triggers of `server-image.yml` (design D2).
- [x] 2.3 Write the failing tests `… › The image is built for linux/amd64 from the existing image definition`, `… › The image carries its exact version only` and `… › The workflow holds the least permissions and no injectable expression`. Run the Vitest file; expected failures: no `platforms: linux/amd64` and no `crates/board-server/Dockerfile` in the stub job; no version check nor existing-tag step; no `permissions` block in the stub (the stub of 1.1 has none).
- [x] 2.4 Implement the job (design D2): checkout (`persist-credentials: false`), Node, `npm ci`, `./.github/actions/setup-rust`, `npm run build`, the version step with its `^[0-9]+\.[0-9]+\.[0-9]+$` check (inputs through `env:` only), the lowercase owner, buildx, the GHCR login, the step that fails when the version already exists, the build and push with the one exact tag.

## 3. The ship script

- [x] 3.1 Write the failing test `The owner ships the image from a Mac without GitHub › A dry run prints the build and the transfer` (calls `shipCommands`, expecting argument arrays and the pipe step, and spawns `node scripts/ship-server-image.ts --host deploy@server.example.org --image ghcr.io/your-account/ttufx-board-server --version 1.2.3 --dry-run`). Run the Vitest file; expected failure: `expected [] to deeply equal [...]` (the stub returns no command).
- [x] 3.2 Implement `shipCommands` and the dry-run printing (design D3).
- [x] 3.3 Write the test `… › A dry run runs nothing` (fake `docker`, `ssh` and `npm` first on `PATH`, each appending its name to a log file in a temporary directory). Run the Vitest file; expected to pass at once after 3.2 (the dry run only prints): guard, said in the Red line.
- [x] 3.4 Write the failing test `… › The script refuses a missing host or a version that is not exact` (no `--host`; `--host -oProxyCommand=x`; `--image 'Ghcr.io/x'`, `--image 'a b'` and `--image a:1`; `--version latest`; the fakes of 3.3 on `PATH`, the log stays empty). Run the Vitest file; expected failure: exit code 0 instead of a failure.
- [x] 3.5 Implement `checkArguments` (formats of design D3) and its use before anything runs; then the real run (each step spawned with its argument array, never a shell string; the pipe as two child processes; stop at the first failure), not covered by a test on purpose (it would build and send an image; the gate of 8.2 covers the build).

## 4. The compose example

- [x] 4.1 Write the failing tests `The compose example runs the server hardened › The server is reachable only through the edge network`, `… › The container runs with the least privileges` and `… › The container restarts and stays within its limits`. Run the Vitest file; expected failure: no `board-server` service in `services: {}`.
- [x] 4.2 Implement `deploy/compose.yml` (design D4).

## 5. The Caddy example

- [x] 5.1 Write the failing tests `The Caddy example proxies the server › The main site proxies the server and its WebSockets` and `… › The short name redirects to the main site` in the Vitest file. Run it; expected failure: no `timetounfix.example.org` site in the stub.
- [x] 5.2 Write the failing Rust test `the_caddy_example_proxies_the_server_the_proxy_keeps_the_servers_security_policy` in `crates/board-server/tests/deploy.rs` (the `?Content-Security-Policy` value of `deploy/Caddyfile` equals `board_server::CONTENT_SECURITY_POLICY` and holds `connect-src 'self' wss:`; every `header` line's field starts with `?`). Run the Rust file; expected failure: `assert_eq!` with `None` on the left (no such header line in the stub).
- [x] 5.3 Implement `deploy/Caddyfile` (design D5); 5.1 and 5.2 green.

## 6. The example configuration

- [x] 6.1 Write the failing Rust test `the_example_configuration_documents_every_guard_the_server_accepts_the_example_configuration` in `crates/board-server/tests/deploy.rs`. Run the Rust file; expected failure: the `listen` assertion (`127.0.0.1:7171`, the default of the comment-only stub, against `0.0.0.0:7171`).
- [x] 6.2 Write the failing test `The example configuration documents every guard › Every field of the configuration is documented` in the Vitest file (the `pub <field>:` lines of `struct Config` in `crates/board-server/src/config.rs`, each found in `deploy/board-server.toml` as `<field> =` or `# <field> =`, the line before it a comment; `owners` and `providers` found as their tables `[[owners]]` and `[providers.google]`, `[providers.microsoft]`). Run it; expected failure: the message naming the first missing field, `listen`.
- [x] 6.3 Implement `deploy/board-server.toml` (design D6); 6.1 and 6.2 green.

## 7. No personal data, the README

- [x] 7.1 Write the test `The deployment files hold no personal data and no secret › Only placeholders in the deployment files` (scans `deploy/*`, `.github/workflows/server-image.yml` and `scripts/ship-server-image.ts`: e-mail addresses and site domains under `example.org`, `example.com` or `example.test`; IP addresses only `127.0.0.1`, `0.0.0.0` or in `192.0.2.0/24`, `198.51.100.0/24`, `203.0.113.0/24`; every `client_id` and `client_secret` value in angle brackets). Run the Vitest file; expected to pass at once (the files of 2 to 6 were written with placeholders): guard, said in the Red line. To prove it can fail, it is first run against a temporary copy holding a non-example address (not committed), and that failure is quoted in the Red line.
- [x] 7.2 Write the failing test `The README explains the deployment › The README covers setup, upgrade and rollback`. Run the Vitest file; expected failure: no deployment section in `README.md`.
- [x] 7.3 Implement the README section "Deploying the online server" and correct the stale sentence of the development section (design D11).

## 8. Decision record and gate

- [x] 8.1 Write `docs/decisions/0127-server-packaging.md` and its row in `docs/decisions/README.md` (docs commit, no test).
- [x] 8.2 Gate smoke (design D8, not a test, nothing pushed): when Docker is available, `npm run build`, `docker buildx build --platform linux/amd64 -f crates/board-server/Dockerfile -t ttufx-board-server:gate --load .`, `docker compose -f deploy/compose.yml config --quiet`, and `docker run --rm -v "$PWD/deploy/Caddyfile:/etc/caddy/Caddyfile:ro" caddy:2 caddy validate --config /etc/caddy/Caddyfile`; report each result (or that Docker is missing). A failure is fixed in the file, with a test first when a test could have caught it.
- [x] 8.3 Run the gate: `npm run lint`, `npm run lint:rust`, `npm run typecheck`, `npm run test:core`, `npm run test:unit` (no page or e2e change: no Playwright run needed; the change is not touchy).
