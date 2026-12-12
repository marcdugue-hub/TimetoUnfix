# Tasks

Strict TDD (AGENTS.md, Workflow): the test is committed alone with its `Red:` line after it was seen failing for the right reason, the implementation alone with its `Green:` line. Test name `<Requirement> › <Scenario>` exactly as in the delta spec. Command: `npx vitest run scripts/server-packaging.test.ts -t "<scenario>"`.

## 1. The pinned base

- [x] 1.1 Write the failing test `The server image runs on a pinned distroless base › The runtime base is distroless Debian 13 pinned by digest`. Expected failure: the last `FROM` is `gcr.io/distroless/cc-debian12:nonroot`, no digest.
- [x] 1.2 Implement: the runtime `FROM` of `crates/board-server/Dockerfile` (design D1, D2); 1.1 green.

## 2. Decision record and gate

- [x] 2.1 Write `docs/decisions/0142-server-base-debian13.md` and its row in `docs/decisions/README.md` (docs commit, no test).
- [ ] 2.2 Run the gate: `npm run lint`, `npm run typecheck`, `npm run test:unit`; build the image locally and smoke-start it with the production options; Grype `--only-fixed` on the local image.

## 3. Release

- [ ] 3.1 After merge, tag the merge commit `server-v1.0.2`, check the published image with Grype, and publish release notes with the Operator notes.
