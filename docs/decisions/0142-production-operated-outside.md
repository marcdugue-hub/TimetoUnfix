# 0142 - The reference production server is operated outside this repository

**Status**: Accepted (owner, 2026-12-12; issue #359). Follows 0127 (server packaging) and 0128 (the image check fails closed).

## Context

Decision 0127 left the deployment of the online server on a VPS to be done by hand with the owner, and gave the ship script (`scripts/ship-server-image.ts`) for a deployment over SSH without GitHub. The reference production instance now has a dedicated operator: VestalIA, a private ops agent that performs every operation on that server (deployments, configuration, monitoring) and receives the operations other projects request. It holds the server's private configuration (the values of `board-server.toml`, the theme, the owner whitelist, the OpenID Connect credentials), which never belong in this public repository.

## Decision

- **Agents working in this repository never operate the production server**: no SSH session, no deployment (including through `scripts/ship-server-image.ts`), no edit of its configuration, theme or data, no container restart.
- **A release is what this repository delivers**: a `server-vX.Y.Z` tag on `main`, the exact GHCR image the `Server image` workflow builds for it (0127, 0128), and a GitHub Release for the tag with an "Operator notes" section: configuration keys added, renamed or removed with their defaults, data or schema migrations, whether rolling back to the previous version is safe, proxy or network changes, new endpoints or ports. The contract is refined by issue #359.
- **Deploying is a request to the operator**: once the image is published, ask VestalIA (through Orca) to deploy that tag. It injects the server-specific configuration at deploy time and reports back.
- `deploy/` stays examples with placeholders and `scripts/ship-server-image.ts` stays a generic tool for other self-hosters; the README's deployment guide stays generic.

## Consequences

- Nothing in the repository needs the address, provider or secrets of the production server.
- A change that needs a new configuration value in production must say so in the Operator notes of its release; the operator, not the change, sets the value.
- No change to the server, its image, the workflows or the scripts.
