# 0128 - The existing-version check of the server image fails closed

**Status**: Proposed (coordinator's decisions of issue #297, 2026-12-08, within the owner's decision "an exact version is never moved"; change `server-image-fail-closed`). Follows 0127 (server packaging).

## Context

The step "Refuse a version that already exists" of `.github/workflows/server-image.yml` (0127, D2) stopped the job only when `docker buildx imagetools inspect` succeeded. Any failure, including a network error, a refused login or a rate limit, was read as "the version does not exist", and the push could overwrite an existing exact version.

## Decision

- The step captures the output and the exit status of `docker buildx imagetools inspect "$IMAGE"`. Success: the version exists, the job stops (unchanged). Failure whose output matches, case-insensitively, `not found` or `manifest unknown`: the version is free and the push step runs. Any other failure: `::error::` "could not check whether <image> exists", the captured output, and the job stops before the push.
- The wording was checked locally on 2026-12-08 with buildx: a missing tag of a public image answers `ERROR: <image>: not found` with exit 1, on Docker Hub (`docker.io/library/alpine:<missing tag>`) and on GHCR (`ghcr.io/home-assistant/home-assistant:<missing tag>`).
- `scripts/server-packaging.test.ts` runs the step's script with `bash` and a fake `docker` on its path for each outcome; no Docker, no registry.

## Consequences

- If buildx changes its wording, or GHCR answers a missing package with something else than "not found" (an anonymous query of a repository that does not exist answers `403 Forbidden`; the workflow queries signed in with `packages: write`), the workflow stops on a free version: the safe side. The error shows the output so that the pattern can be extended. No retry.
- No other change of the workflow, the ship script or the deployment examples.
