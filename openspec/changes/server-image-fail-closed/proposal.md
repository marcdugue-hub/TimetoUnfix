## Why

The step of `.github/workflows/server-image.yml` that refuses an existing version reads any failure of `docker buildx imagetools inspect` as "the version does not exist". When GHCR cannot be reached, the login is refused or a rate limit answers, the step lets the push go on, which could overwrite an exact version that already exists. The owner's decision is that an exact version is never moved (decision 0127), so the check must fail closed (issue #297, follow-up of `server-packaging`).

## What Changes

- The step "Refuse a version that already exists" pushes only when `docker buildx imagetools inspect` reports that the manifest is not found. An existing version still stops the workflow; any other failure (network, login, rate limit) stops it with a clear error naming the inspect output, and nothing is pushed.
- `scripts/server-packaging.test.ts` gets the scenarios of this check, written first: it runs the step's script with a fake `docker` on `PATH`.
- Decision record `docs/decisions/0128-server-image-fail-closed.md`.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `server-packaging`: the requirement "The server image is published only by hand or by a server tag" states that the existing-version check fails closed.

## Impact

- Changed: `.github/workflows/server-image.yml` (one step), `scripts/server-packaging.test.ts`, `docs/decisions/README.md` (row of 0128).
- New: `docs/decisions/0128-server-image-fail-closed.md`.
- Unchanged: the triggers, permissions, tags and build of the workflow, the ship script, the `deploy/` examples, the server, the page and the desktop app. No new dependency.
