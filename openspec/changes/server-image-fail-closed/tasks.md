# Tasks

Strict TDD (AGENTS.md, Workflow; `.agents/skills/opencode-batch/scripts/tdd-protocol.md`): each "Write the failing test" task is committed alone with its `Red:` line after it was seen failing for the right reason (an assertion, never a missing file or a type error); each "Implement" task is committed alone with its `Green:` line. A test that passes at once is committed as a guard and its Red line says so and why. Test names are `<Requirement> › <Scenario>` exactly as in the delta spec (a `describe` per requirement, an `it` per scenario). Command: `npx vitest run scripts/server-packaging.test.ts -t "<scenario>"` (below: "the Vitest file"). Nothing needs Docker or a registry.

## 1. The fail-closed check

- [ ] 1.1 Write the test `The server image is published only by hand or by a server tag › The version check lets the push go on only after a not-found answer` (design D2: the step's `run:` script run by `bash` with a fake `docker` first on `PATH` and `IMAGE` set; existing → exit 1 with "already exists"; `not found` and `manifest unknown` → exit 0). Run the Vitest file; expected to pass at once with the current step (any failure counts as free): guard, said in the Red line.
- [ ] 1.2 Write the failing test `The server image is published only by hand or by a server tag › The version check stops the workflow when the registry cannot answer` (fake `docker` failing with a network error, `unauthorized: authentication required` and `toomanyrequests`; each → non-zero exit, output naming that the check could not be done and holding the fake output). Run the Vitest file; expected failure: exit code 0 instead of a failure (the current step treats every failure as not found).
- [ ] 1.3 Implement the step of `.github/workflows/server-image.yml` (design D1); 1.1 and 1.2 green, and the other scenarios of the requirement still green.

## 2. Decision record and gate

- [ ] 2.1 Write `docs/decisions/0128-server-image-fail-closed.md` and its row in `docs/decisions/README.md` (docs commit, no test).
- [ ] 2.2 Run the gate: `npm run lint`, `npm run typecheck`, `npm run test:unit` (no Rust, page or e2e change; not touchy).
