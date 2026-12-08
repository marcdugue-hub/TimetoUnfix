## Context

`server-packaging` (decision 0127) added `.github/workflows/server-image.yml`. Its step "Refuse a version that already exists" runs `docker buildx imagetools inspect "$IMAGE" > /dev/null 2>&1` and stops only when the command succeeds. Any failure, including a network error, a refused login or a rate limit, is taken for "not found" and the build and push step runs, so an existing exact version could be overwritten. No HostAdapter part: the change touches a CI workflow and its test only, not the page or the shells.

## Goals / Non-Goals

**Goals:** the push runs only after a positive "not found" answer of the registry; every other outcome stops the workflow with a clear error.

**Non-Goals:** any other change of the workflow (triggers, permissions, tags, build), the ship script, the examples, retries of a failed inspect.

## Decisions

### D1. Classify the inspect output

The step captures the combined output and the exit status of `docker buildx imagetools inspect "$IMAGE"`:

- success: the version exists, `::error::` "already exists: publish a new patch version instead", exit 1 (unchanged);
- failure whose output matches, case-insensitively, `not found` or `manifest unknown` (what buildx prints for a missing tag on GHCR, such as `ERROR: ghcr.io/<owner>/ttufx-board-server:1.2.3: not found`): the version is free, the step prints that and succeeds;
- any other failure: `::error::` "could not check whether $IMAGE exists" followed by the captured output, exit 1. Nothing is pushed since the push is a later step.

The script keeps `IMAGE` from `env:` (no expression inside the script). Alternative rejected: querying the GHCR HTTP API with `curl`, which needs a token exchange and more script for the same answer.

### D2. Test by running the step's script with a fake docker

The brief names the existing Vitest file `scripts/server-packaging.test.ts`. Rather than only matching the text of the step, the test extracts the step's `run:` script (with the existing `runScripts`/`steps` helpers), and runs it with `bash` and a fake `docker` first on `PATH` that prints a chosen output and exits with a chosen status, `IMAGE` set in the environment. This checks the behaviour of each outcome without Docker or a registry. The existing scenario "The image carries its exact version only" stays as is.

### D3. Decision record

`docs/decisions/0128-server-image-fail-closed.md` records the fail-closed rule, as a follow-up of 0127.

## Risks / Trade-offs

- [buildx changes its "not found" wording] → the workflow then stops on a free version, which is the safe side; the error prints the output so the owner can see it and the pattern can be extended.

## Notes of the apply step

- The "not found" wording was checked locally (2026-12-08): `docker buildx imagetools inspect` of a missing tag answers `ERROR: <image>: not found`, exit 1, both for `docker.io/library/alpine` and for a public GHCR image. An anonymous query of a GHCR repository that does not exist answers `403 Forbidden` instead; the workflow is signed in, and if GHCR answered the first push of the package that way the job would stop (safe side), the owner would see the output.
- The existing helper `runScripts` cut a `run: |` block of a named step at its first line (it kept only ` |`), so the guard "no injectable expression" never read those scripts. Fixed at the coordinator's request in a test commit: it keeps every line indented deeper than the `run` key; a temporary `${{ inputs.version }}` inside a block (not committed) made the guard fail, and the real workflow still passes.
