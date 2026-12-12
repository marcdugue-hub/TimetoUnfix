## ADDED Requirements

### Requirement: The server image runs on a pinned distroless base

The runtime stage of the server image definition SHALL be the distroless `cc` image of Debian 13 in its `nonroot` variant, pinned by a `sha256` digest, so that every build of a version takes the same base and a new base comes only from a deliberate change of the digest.

#### Scenario: The runtime base is distroless Debian 13 pinned by digest
- **WHEN** the last `FROM` line of `crates/board-server/Dockerfile` is read
- **THEN** it names `gcr.io/distroless/cc-debian13:nonroot` followed by `@sha256:` and 64 lowercase hexadecimal digits
