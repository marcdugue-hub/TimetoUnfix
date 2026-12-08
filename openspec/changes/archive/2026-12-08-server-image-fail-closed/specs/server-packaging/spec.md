## MODIFIED Requirements

### Requirement: The server image is published only by hand or by a server tag

A workflow SHALL build the online server's image from the existing image definition, for `linux/amd64` only, and push it to GHCR, started only by hand (version input) or by a pushed `server-v<version>` tag. The image SHALL carry its exact version only, never pushed twice, never `latest`. The check of an existing version SHALL fail closed: the workflow SHALL push only when the registry answers that the version is not found, and SHALL stop with a clear error, pushing nothing, on any other failure of that check. The workflow SHALL hold only `contents: read` and `packages: write`, and SHALL never expand its inputs inside a script.

#### Scenario: The workflow starts only by hand or on a server tag
- **WHEN** the triggers of the server image workflow are read
- **THEN** they are exactly a manual start with a required version input and a push of tags matching `server-v*`, and there is no pull request, branch push or schedule trigger

#### Scenario: The image is built for linux/amd64 from the existing image definition
- **WHEN** the build step of the server image workflow is read
- **THEN** it builds the page first, uses `crates/board-server/Dockerfile` with the repository root as context, targets the platform `linux/amd64` only, and pushes to `ghcr.io`

#### Scenario: The image carries its exact version only
- **WHEN** the tags pushed by the server image workflow are read
- **THEN** the only tag is the version taken from the `server-v` tag or the manual input, checked to be `<major>.<minor>.<patch>`, no tag `latest` or other moving tag is pushed, and a step before the push fails when that version already exists in the registry

#### Scenario: The version check lets the push go on only after a not-found answer
- **WHEN** the existing-version step of the server image workflow is run with a `docker` that reports the image as existing, then with one that fails with `not found`, then with one that fails with `manifest unknown`
- **THEN** the step fails with an error saying the version already exists in the first case, and succeeds in the two others

#### Scenario: The version check stops the workflow when the registry cannot answer
- **WHEN** the existing-version step of the server image workflow is run with a `docker` that fails with a network error, a refused login or a rate limit
- **THEN** the step fails in each case with an error saying the existence of the version could not be checked, showing the output of `docker`, so that the push step does not run

#### Scenario: The workflow holds the least permissions and no injectable expression
- **WHEN** the server image workflow is read
- **THEN** its permissions are exactly `contents: read` and `packages: write`, the checkout does not persist its credentials, and no `run:` script contains an expression of `inputs.`, `github.ref_name` or `github.repository_owner`
