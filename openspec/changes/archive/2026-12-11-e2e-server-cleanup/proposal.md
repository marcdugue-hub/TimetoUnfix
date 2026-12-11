## Why

Local e2e runs leave `board-server` and `board-oidc-fake` processes behind (issue #315, found with #306: 40 orphans about two days old, parent PID 1, each with its temporary directory). `startServer` (`e2e/helpers/server.ts`) and `startFake` (`e2e/helpers/auth.ts`) spawn the binaries without tying them to the life of the Playwright worker; they stop only through `stop()` in `afterAll`/`afterEach`, which never runs when a worker is killed or exits early (test timeout, max failures, Ctrl+C, a thrown error).

## What Changes

- The two e2e helpers register every process they spawn and kill it when the process that started it ends: normal exit, an uncaught error, `SIGINT` or `SIGTERM`.
- `stop()` of a server started by `startServer` also removes its temporary directory (configuration and data).
- A new Playwright spec, `e2e/server-cleanup.spec.ts`, starts the helpers in a child Node process, ends that process in each way, and asserts that the spawned servers are gone.
- Test infrastructure only: no product change; the `webServer` entries of the Playwright config stay as they are (Playwright manages them).

## Capabilities

### New Capabilities

- `e2e-harness`: the lifetime of the servers that the e2e helpers spawn for a test, and the cleanup of their temporary files.

### Modified Capabilities

(none)

## Impact

- Code: `e2e/helpers/server.ts`, `e2e/helpers/auth.ts` (a shared registry of spawned children, likely in `server.ts`).
- Tests: new `e2e/server-cleanup.spec.ts` and its child script `e2e/helpers/cleanup-child.ts`.
- Docs: decision 0134 and its line in `docs/decisions/README.md`.
- No app, server, core, document, HostAdapter or CI workflow change.
