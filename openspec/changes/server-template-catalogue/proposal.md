## Why

Workshop facilitators want to start a page of an online board from a page the project owner prepared (issue #355, epic #341). The owner supplies those pages as single-page `.ttufx` files, versioned with TimeToUnfix and shipped with each release of the server, never published from the interface. This change builds the read-only catalogue that holds them on the server and hands them to signed-in owners; picking a template from the File bar or the Documents page is a separate change of the same epic.

## What Changes

- **A versioned catalogue folder**: a new top-level folder `templates/` in the repository holds the owner's template files (`<id>.ttufx`) and a `README.md` saying how to add one. It ships empty of templates: the catalogue works with no entry, and the owner adds the real starter content in normal releases.
- **The one-page rule in the codec**: `board-file` gains a reading of a template, a `.ttufx` file read within limits that must hold exactly one page; any other file is refused with a reason. The rest of the file rules (`Files that are refused`) apply unchanged.
- **The server loads the catalogue once, at start**: a new optional `templates_dir` in `board-server.toml` (absent: an empty catalogue) and three caps with defaults, `max_template_bytes`, `max_templates` and `max_catalogue_bytes`. Each top-level `<id>.ttufx` file is checked like an import (archive bounds, the document validation, every image through the image pipeline) plus the one-page rule; a refused entry is left out and logged `template-refused` with its reason, the others are served. The catalogue is held in memory: a change ships with a new image and a restart, never at run time.
- **Read-only routes for signed-in owners**: `GET /catalogue` lists the version of the catalogue (a digest of its files) and its entries (id, title, page name, number of elements and images, SHA-256 of the file), `GET /catalogue/<id>` gives the checked `.ttufx` bytes of one entry. A guest, a reader or a browser without an owner session is refused 403; an unknown or malformed id answers an empty 404, never `index.html`; any other method answers 405. No route writes the catalogue and the owner interface offers no action to publish to it.
- **Packaging**: the image copies `templates/` to `/srv/templates`, read-only, outside the data volume and outside the served page; the configuration of the image and `deploy/board-server.toml` set `templates_dir = "/srv/templates"`; the server refuses a `templates_dir` that is, holds or sits inside the data directory or the web root. README: a "Page templates" subsection of "Deploying the online server"; a new decision.
- **Tests with controlled fixtures**: every template of the tests is built by the test itself (one page, two pages, broken archive, too new, oversized, an image tampered with, a symbolic link, a bad name), and a test checks that every file of the versioned `templates/` folder passes the server's checks (it passes with no file).

## Capabilities

### New Capabilities

- `page-templates`: the read-only catalogue of one-page templates of an online server: where it comes from, its configuration and caps, how each entry is checked at start, who may read it and through which routes, and the absence of any publishing path.

### Modified Capabilities

- `document-file`: a page template is a `.ttufx` file read within limits and holding exactly one page (ADDED requirement; no existing requirement changes, the format version does not change).
- `server-packaging`: the image carries the versioned catalogue, the example configurations name `templates_dir`, and the README explains how a catalogue change ships, upgrades and rolls back (ADDED requirements).

## Impact

- Codec: `crates/board-file/src/lib.rs` (the template reading and its error), tests in `crates/board-file`.
- Server: `crates/board-server/src/config.rs` (four fields, checks), a new `crates/board-server/src/templates.rs` (loading, checking, routes), the import checks of `documents.rs` shared with it, routes in `lib.rs`, `board-server.example.toml`, `board-server.docker.toml`, `Dockerfile`; tests `crates/board-server/tests/templates.rs`, `config.rs`, `deploy.rs`.
- Repository: `templates/README.md`, `deploy/board-server.toml`, `README.md`, `scripts/server-packaging.test.ts`, decision `docs/decisions/0145-server-template-catalogue.md`.
- Page: one e2e file `e2e/template-catalogue.spec.ts` (read access from a signed-in page, refusals for a guest link and a signed-out browser, no publishing action in the owner interface). No page module, no core change, no HostAdapter function, no desktop change, no user gesture: no undo/redo impact.
