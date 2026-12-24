# server-packaging Specification

## Purpose

Defines how the image of the online server is built, published and shipped, and the deployment examples and operator guide the repository holds, so that the owner can deploy the online mode by hand without anything personal or secret in the public repository.

## Requirements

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

### Requirement: The owner ships the image from a Mac without GitHub

The repository SHALL hold a script that builds the same image on the owner's machine for `linux/amd64` and loads it on a server over SSH, without GitHub. It SHALL require the SSH host, the image repository and an exact version, each checked against its format, SHALL run every command as an argument list without a shell, and SHALL offer a dry run that prints every command in order and runs none.

#### Scenario: A dry run prints the build and the transfer
- **WHEN** the ship script is run with a host, an image repository, the version `1.2.3` and the dry run flag
- **THEN** it prints, in order, the build of the page, a `docker buildx build` for `--platform linux/amd64` with `crates/board-server/Dockerfile` tagged `<repository>:1.2.3` and loaded locally, and a `docker save` of that tag piped to `ssh -- <host> docker load`, each command given as a list of arguments, and exits with success

#### Scenario: A dry run runs nothing
- **WHEN** the ship script is run with the dry run flag while `docker`, `ssh` and `npm` on its path record every call
- **THEN** none of them was called

#### Scenario: The script refuses a missing host or a version that is not exact
- **WHEN** the ship script is run without a host, with a host starting with `-`, with an image holding a space, an upper-case letter or a `:`, or with the version `latest`
- **THEN** it exits with a failure, names the missing or wrong argument, and runs nothing

### Requirement: The compose example runs the server hardened

The repository SHALL hold an example compose file for the server with placeholders only: the image at an exact version, attached to the external network `edge` and publishing no port, all capabilities dropped, no new privileges, a read-only root file system with a tmpfs for `/tmp`, restarted unless stopped, limited to 2 CPUs and 2 GB of memory, and its data in a named volume mounted on `/data`.

#### Scenario: The server is reachable only through the edge network
- **WHEN** the compose example is read
- **THEN** the server service has no published port, is attached to the network `edge`, and `edge` is declared external

#### Scenario: The container runs with the least privileges
- **WHEN** the compose example is read
- **THEN** the server service drops `ALL` capabilities, sets `no-new-privileges:true`, has a read-only root file system and a tmpfs on `/tmp`

#### Scenario: The container restarts and stays within its limits
- **WHEN** the compose example is read
- **THEN** the server service restarts `unless-stopped`, is limited to 2 CPUs and 2 GB of memory, mounts a named volume on `/data`, and its image is tagged with an exact `<major>.<minor>.<patch>` version, never `latest`

### Requirement: The Caddy example proxies the server

The repository SHALL hold an example Caddy site file with placeholder domains: the `timetounfix.` site proxies every request, WebSocket upgrades included, to the server service on its port; the `ttufx.` site redirects permanently to the same path on the `timetounfix.` site; and a content security policy allowing `wss:` connections is set only when the server sent none, equal to the server's own policy. The proxy SHALL never force or remove a header the server sends.

#### Scenario: The main site proxies the server and its WebSockets
- **WHEN** the Caddy example is read
- **THEN** the `timetounfix.` site has a `reverse_proxy` to the server service on port 7171, with no path filter, so that the WebSocket upgrades of `/board/` reach it

#### Scenario: The short name redirects to the main site
- **WHEN** the Caddy example is read
- **THEN** the `ttufx.` site answers with a permanent redirect to `https://timetounfix.<domain>{uri}`

#### Scenario: The proxy keeps the server's security policy
- **WHEN** the Caddy example is read
- **THEN** it sets a default `Content-Security-Policy` that does not replace one sent by the server, its value equals the server's policy, which allows `connect-src 'self' wss:`, and every `header` line of the file sets a default only (prefixed by `?`), none forcing or deleting a header

### Requirement: The example configuration documents every guard

The repository SHALL hold an example configuration of a deployed server, the file an operator copies into the data volume: it SHALL be accepted by the server's own configuration reader, SHALL never trust the join address for roles, SHALL name every field of the server's configuration (set or commented out, each with a comment), and SHALL keep the values of a container behind a proxy.

#### Scenario: The server accepts the example configuration
- **WHEN** the server's configuration reader parses the example configuration
- **THEN** it is accepted, listens on `0.0.0.0:7171`, keeps its data in `/data`, serves the page from `/srv/web`, has a public address and both providers, and does not trust the join address for roles

#### Scenario: Every field of the configuration is documented
- **WHEN** the fields of the server's configuration are compared with the example configuration
- **THEN** every field appears in it, as a setting or a commented-out setting, under a comment line

### Requirement: The deployment files hold no personal data and no secret

The example files, the workflow and the ship script SHALL hold no real e-mail address, no public IP address, no host name of the deployment but placeholder domains (the public addresses of the registry and of the providers aside), and no secret: every client secret, client id and contact is a placeholder.

#### Scenario: Only placeholders in the deployment files
- **WHEN** the deployment examples, the server image workflow and the ship script are scanned
- **THEN** every e-mail address and every site domain of the deployment is under a reserved example domain, every IP address is a loopback, unspecified or documentation address, and every client secret and client id is a placeholder in angle brackets

### Requirement: The README explains the deployment

`README.md` SHALL have a deployment section of the online server that explains how to register the Google and Microsoft OpenID Connect clients with their redirect addresses, where the configuration file and the data volume are, and how to upgrade and roll back the server by changing the exact image version.

#### Scenario: The README covers setup, upgrade and rollback
- **WHEN** the deployment section of `README.md` is read
- **THEN** it names the redirect addresses `/auth/google/callback` and `/auth/microsoft/callback`, the files `deploy/compose.yml`, `deploy/Caddyfile` and `deploy/board-server.toml`, the volume path `/data/board-server.toml`, and has an upgrade and a rollback paragraph

### Requirement: The image carries the versioned catalogue

The repository SHALL hold the catalogue of page templates in a top-level folder `templates/`, with a README for the owner and no other kind of file than `.ttufx` templates. The server image SHALL copy that folder to `/srv/templates`, outside the data volume and outside the served page, and its configuration SHALL set `templates_dir` to it, so that a catalogue change ships only with a new image version.

#### Scenario: The image definition copies the catalogue
- **WHEN** `crates/board-server/Dockerfile` and the configuration it puts in the volume are read
- **THEN** the final stage copies `templates` to `/srv/templates`, never under `/data` or `/srv/web`, and the configuration sets `templates_dir = "/srv/templates"`

#### Scenario: The versioned catalogue passes the server's checks
- **WHEN** a server is started with `templates_dir` on the repository's `templates/` folder and its default caps
- **THEN** its log holds no `template-refused` and no `catalogue-refused` line, and it serves one entry per `.ttufx` file of the folder, none when the folder holds only its README

#### Scenario: The catalogue folder holds only templates and its README
- **WHEN** the files of `templates/` are listed
- **THEN** there is a `README.md` and every other file is a top-level `<id>.ttufx` of a valid id, with no sub-folder and no symbolic link

### Requirement: The deployment examples name the catalogue

`deploy/board-server.toml` SHALL set `templates_dir = "/srv/templates"` with a comment saying it is the catalogue of the image, read once at start, and SHALL name the three catalogue caps commented out with their defaults. The compose example SHALL mount nothing over `/srv/templates`.

#### Scenario: The example configuration points at the image's catalogue
- **WHEN** the server's configuration reader parses `deploy/board-server.toml`
- **THEN** it is accepted and its `templates_dir` is `/srv/templates`

#### Scenario: The compose example keeps the image's catalogue
- **WHEN** the compose example is read
- **THEN** no volume or bind mount of the server service targets `/srv/templates` or a path under it

### Requirement: The README explains how the catalogue ships

The deployment section of `README.md` SHALL have a "Page templates" subsection saying where the owner adds a template (`templates/<id>.ttufx`, one page, the naming rule), that the catalogue is checked at start and refused entries are logged `template-refused`, that only signed-in owners read it, that nothing publishes to it from the interface, and that a catalogue change ships, upgrades and rolls back with the image version.

#### Scenario: The README covers the catalogue
- **WHEN** the deployment section of `README.md` is read
- **THEN** it has a "Page templates" subsection naming `templates/`, `/srv/templates`, `templates_dir`, `template-refused`, the one-page rule and the image version as the way a catalogue change ships and rolls back

### Requirement: The server image runs on a pinned distroless base

The runtime stage of the server image definition SHALL be the distroless `cc` image of Debian 13 in its `nonroot` variant, pinned by a `sha256` digest, so that every build of a version takes the same base and a new base comes only from a deliberate change of the digest.

#### Scenario: The runtime base is distroless Debian 13 pinned by digest
- **WHEN** the last `FROM` line of `crates/board-server/Dockerfile` is read
- **THEN** it names `gcr.io/distroless/cc-debian13:nonroot` followed by `@sha256:` and 64 lowercase hexadecimal digits
