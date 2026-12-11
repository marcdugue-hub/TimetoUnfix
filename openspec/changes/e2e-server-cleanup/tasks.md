Ports for every Playwright run: `TTUFX_PORT=5191 TTUFX_SERVER_PORT=7181 TTUFX_SERVED_PORT=7183`. Test command: `npx playwright test e2e/server-cleanup.spec.ts --project=chromium -g "<scenario>"` (the config's `webServer` builds `target/debug/board-server` and `target/debug/board-oidc-fake`).

## 1. Spawned servers die with their worker

- [x] 1.1 Write the child script `e2e/helpers/cleanup-child.ts` (test support: starts a server and a fake through the helpers, prints `ready`, reads `exit`, `throw` or `stop` from stdin) and the failing tests `Spawned servers die with their worker › A worker that exits leaves no server`, `› A worker ended by an uncaught error leaves no server`, `› A worker ended by SIGINT leaves no server` and `› A worker ended by SIGTERM leaves no server` in `e2e/server-cleanup.spec.ts` (design D4: PIDs from `pgrep -P`, `expect.poll` on `process.kill(pid, 0)`, leftovers killed by PID in `afterEach`); run the test command with `-g "Spawned servers die with their worker"`, expected failure: the poll times out because the board-server and fake PIDs are still alive after the child ended. Commit the tests alone with their `Red:` line.
- [x] 1.2 Implement it: the registry of design D1 and D2 in `e2e/helpers/server.ts`, used by `startServer` and `startFake`; the four tests pass. Commit with its `Green:` line.

## 2. Stopping a server removes its temporary directory

- [x] 2.1 Write the failing test `Stopping a server removes its temporary directory › Stop removes the server directory` in `e2e/server-cleanup.spec.ts` (directory read from the `--config` argument of the server's command line, the child sends `stop` and waits for `stopped`); run the test command with `-g "Stop removes the server directory"`, expected failure: the directory still exists after `stop()` resolved. Commit with its `Red:` line.
- [x] 2.2 Implement it: `stop()` and the start-timeout path of `startServer` remove the directory (design D3); the test passes. Commit with its `Green:` line.

## 3. Decision, verification

- [ ] 3.1 Set decision 0134 to what was built if the apply changed it.
- [ ] 3.2 Run `npm run lint`, `npm run typecheck`, the e2e specs that use the helpers (`e2e/owner-auth.spec.ts`, `e2e/online-images.spec.ts`, `e2e/document-versions.spec.ts`, `e2e/guest-links.spec.ts`) and `e2e/server-cleanup.spec.ts`; all green, and `pgrep -fl 'board-server-own-|board-oidc-fake'` finds no process of the run afterwards.

## Workflow follow-up

- Pull request by the coordinator, then archive of the change (`/openspec-archive-change e2e-server-cleanup`), which creates `openspec/specs/e2e-harness/`.
