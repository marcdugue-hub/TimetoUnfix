# 0134 - Servers spawned by the e2e helpers die with their worker

**Status**: Proposed (coordinator's decisions of issue #315, 2026-12-10; change `e2e-server-cleanup`). Found with #306 (40 orphaned `board-server` and `board-oidc-fake` processes on the owner's Mac).

## Context

`startServer` (`e2e/helpers/server.ts`) and `startFake` (`e2e/helpers/auth.ts`) spawned their binaries without tying them to the Playwright worker; only `stop()` in `afterAll`/`afterEach` stopped them, which never runs when a worker is killed or ends early. The temporary directory of a server was never removed.

## Decision

- The helpers register every spawned child and send it `SIGTERM` on the worker's `exit`, `SIGINT` and `SIGTERM`. A signal listener exits with `128 + signal` only when it is the sole listener (a plain Node process); inside a Playwright worker the runner keeps control of the shutdown.
- `stop()` of a server also removes its temporary directory, after the process exited.
- No change to the `webServer` entries of the Playwright config (Playwright manages them).
- The proof is a Playwright spec (`e2e/server-cleanup.spec.ts`), not Vitest: it needs the binaries that only the Playwright `webServer` builds.

## Consequences

- A worker killed with `SIGKILL` can still leave servers (no handler runs); orphans of earlier runs are not cleaned.
- Test tooling only: no app, server, document or HostAdapter change.
