## ADDED Requirements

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
