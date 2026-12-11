# Design

## Context

- `startServer` (`e2e/helpers/server.ts`) writes a configuration into a `mkdtemp` directory (`board-server-own-*`) and spawns `target/debug/board-server`; `startFake` (`e2e/helpers/auth.ts`) spawns `target/debug/board-oidc-fake`. Both return `stop()`, which sends `SIGTERM` and waits for `exit`; nothing removes the directory.
- Playwright workers ignore `SIGINT` and `SIGTERM` (empty listeners installed by the worker runner, `node_modules/playwright/lib/common/index.js`) and end through `process.exit` (graceful stop, disconnect from the runner, forced exit). A plain Node process ends on those signals without emitting `exit`.
- The binaries are built by the Playwright config's `webServer` (`e2e/live-sync/start-server.sh`), not by `npm run test:unit` in CI.
- No HostAdapter part: this is test tooling running in Node, outside the page and the shells.

## Goals / Non-Goals

**Goals:** a spawned server never outlives the process that started it; `stop()` cleans the temporary directory; a test proves both.

**Non-Goals:** the `webServer` entries of the Playwright config (Playwright stops them); cleaning orphans of earlier runs already on a machine; `SIGKILL` of the worker (no handler can run: out of reach by design); any product change.

## Decisions

- **D1. One registry of spawned children.** `server.ts` exports a `track(child)` used by `startServer` and `startFake` (and by any later helper that spawns a binary). On the first registration it installs, once per process: an `exit` listener that sends `SIGTERM` to every tracked child still running (synchronous, as `exit` allows); a `SIGINT` and a `SIGTERM` listener that do the same. A child leaves the registry on its own `exit`. Alternative rejected: `detached` process groups killed as a group (does not survive the worker's own death either, and changes how Ctrl+C reaches the servers).
- **D2. Signals keep their default outcome.** After killing the children, the signal listener re-raises the default behaviour only when it is the sole listener of that signal: it exits with `128 + signal number` (130 for `SIGINT`, 143 for `SIGTERM`). Inside a Playwright worker, the runner's own listener exists, so the worker is left to Playwright (its servers are already killed, and its later `exit` finds none). This keeps Playwright's graceful shutdown intact.
- **D3. `stop()` removes the directory.** `startServer`'s `stop()` waits for the child's `exit`, then `rmSync(dir, { recursive: true, force: true })`, then resolves. If the server never started (`/healthz` timeout), the helper kills it and removes the directory before throwing. The `exit` listener of D1 does not remove directories (the child may still be writing when `SIGTERM` is sent); a killed worker may still leave a small empty-ish directory in the system temp folder, accepted.
- **D4. The proof is a Playwright spec, not Vitest.** The project rule asks Vitest for behaviour without a browser, but the test needs the built binaries, which only the Playwright `webServer` builds (and CI's unit job does not); a Vitest test would fail in CI for a missing binary. So `e2e/server-cleanup.spec.ts` (no page used) spawns `e2e/helpers/cleanup-child.ts` with `node` (type stripping, Node 24). The child starts a server and a fake through the helpers, prints `ready`, and on a command from stdin either exits, throws, or calls `stop()` and prints `stopped`. The test reads the server PIDs as the children of the child process (`pgrep -P <pid>`, macOS and Linux) and the server's directory from its command line (`ps -o args= -p <pid>`, the `--config` argument), then sends `SIGINT` or `SIGTERM` (or the command), and asserts with `expect.poll` (5 s) that `process.kill(pid, 0)` throws `ESRCH` for each PID, and for `stop()` that the directory is gone. Each test kills, in `afterEach`, any PID it read that is still alive (its own processes only), so a red run leaves nothing behind. Before the fix every scenario fails on that assertion (the orphans keep running; the directory stays).
- **D5. Scenario names** are the test names, `<Requirement> › <Scenario>`, as everywhere in the project, though they are not user gestures (the config rule "end to end through the UI" cannot apply to test tooling; no undo step is involved).

## Risks / Trade-offs

- `pgrep` and `ps` must exist on the machine: true on macOS and on the Ubuntu runner and Playwright image. Windows is not an e2e target.
- A `SIGINT` from a terminal also reaches the servers directly (same process group); the registry is still needed for timeouts, max failures and errors, where only the worker ends.
- The exit hook sends `SIGTERM` without waiting: a server that ignored it would survive; both binaries stop on `SIGTERM` today.
