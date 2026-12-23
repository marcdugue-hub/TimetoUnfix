## Context

See proposal.md (Why). Issue #355 (epic #341) asks for a read-only catalogue of single-page `.ttufx` templates supplied by the project owner, versioned with TimeToUnfix, exposed by the server to signed-in owners, changed only through a deployment, with no publishing action in the owner interface. The batch decisions add: the catalogue works with no template supplied, the change ships the mechanism with test fixtures, the owner adds real templates in normal releases, and templates are for authenticated online boards only. Picking a template (File bar, Documents page) is another change of the epic.

What exists: `board-server` (`axum`) reads its TOML configuration (`crates/board-server/src/config.rs`, `deny_unknown_fields`, `Config::check`, the `holds` helper of the theme change), imports a `.ttufx` in `documents::import` (`board_file::archive_bounds` against `max_import_entries` and `max_import_unpacked_bytes`, `board_file::decode_bounded`, `validate::validate` with `max_shapes_per_document`, every image through `board_file::image::prepare` with its id and media type unchanged), knows a signed-in owner by `documents::caller` (session cookie, `X-CSRF-Token`, same origin when required) and serves the page from `web_root` with an `index.html` fallback. The image (`crates/board-server/Dockerfile`) copies the binary, `dist` to `/srv/web` and `board-server.docker.toml` into the `/data` volume; the deployed container has a read-only root file system (decision 0127). The theme of a server (decision 0135) lives in the data volume and is read at each request: the opposite of what this brief wants for templates.

## Goals / Non-Goals

**Goals:**
- A catalogue that is part of a release: files in the repository, copied into the image, read once at start.
- Every entry checked with the same rules as an imported board, plus the one-page rule kept in the codec.
- Read access for signed-in owners only; no write path at all.
- A server with no template, or no `templates_dir`, works and serves an empty catalogue.
- Server part applicable, testable and mergeable before the packaging and e2e part.

**Non-Goals:**
- Using a template (inserting its page, creating a board from it): the consumption change of epic #341.
- Templates in the desktop app, through the HostAdapter or the command line.
- Uploading, editing or deleting templates at run time; per-server templates in the data volume.
- Real starter templates: the owner supplies them in a later release.
- Localised catalogue titles: an entry shows the title of its document.

## Decisions

### D1. The catalogue is a folder of the repository, copied into the image

A top-level `templates/` folder holds `<id>.ttufx` files and a `README.md` (how to add a template: save a one-page document from the app, name it, run the catalogue test). The Dockerfile's final stage adds `COPY templates /srv/templates` (owned by root, read-only for `nonroot` like `/srv/web`); `board-server.docker.toml` sets `templates_dir = "/srv/templates"`. Alternatives: `include_bytes!` into the binary (rejected: a build script per file, and the test fixtures would need another path anyway); the data volume like the theme (rejected: the brief says catalogue changes ship through a deployment; a volume is changed by hand). The folder ships with its README only (batch decision: no template supplied yet).

### D2. Configuration: `templates_dir` and three caps

`templates_dir: Option<String>` (default absent: empty catalogue, no log), `max_template_bytes: u64` (default 5 242 880, one file), `max_templates: usize` (default 100), `max_catalogue_bytes: u64` (default 52 428 800, the sum of the kept files, which bounds the memory held). `Config::check` refuses a cap of 0, and a `templates_dir` that is, holds or lies inside `data_dir` or `web_root` (the `holds` helper both ways). The decode of an entry reuses `max_import_entries` and `max_import_unpacked_bytes`, and its validation `max_shapes_per_document`: a template is never larger than what an owner may import, and the operator has no second set of decode limits to keep in step. A missing directory logs `templates-missing` once and leaves the catalogue empty (a dev server pointed at a folder not yet created keeps running).

### D3. The one-page rule lives in the codec

`board-file` gains `decode_template(bytes, Bounds limits) -> Result<Opened, TemplateError>` with `TemplateError::{TooLarge, NotOnePage, Open(OpenError)}`: it checks `archive_bounds` against the limits, reads with `decode_bounded`, and refuses a document whose `pages` is not exactly one. A version 1 file is migrated to one page by the existing reading and is accepted. No field is added: the format version does not change (decision 0012 keeps the codec the only reader of the archive; the server already depends on `board-file`, `layering.rs` unchanged).

### D4. Loading at start, entry by entry

`crates/board-server/src/templates.rs`, `load(&Config) -> Catalogue`, runs once in `start` before the routes are built, on a blocking task. For each top-level directory entry, in the order of the sorted file names:

1. A name that does not end in `.ttufx` is ignored silently (the README, editor files). A hidden name (leading dot) is ignored silently. A `.ttufx` name whose stem does not match `^[a-z0-9][a-z0-9-]{0,63}$` is refused, reason `name`.
2. `symlink_metadata` must say a regular file: a symbolic link, a directory or anything else is refused, reason `not-a-file`. Sub-directories are never entered.
3. Size above `max_template_bytes`: refused, reason `file-too-large`, before the file is read. The file is read at most one byte over the cap and the open file must have the device and inode seen in step 2 (the theme's guard against a swap between check and read, decision 0135).
4. `decode_template` with the import bounds: reasons `too-large-unpacked`, `too-new`, `invalid-file`, `not-one-page`.
5. `validate::validate` of the folded document, as an import: its code as the reason.
6. Each declared image through `board_file::image::prepare`; a refused or changed image: reason `bad-image`.

The checks of steps 4 to 6 are taken out of `documents::import` into one function shared by both (a refactor task, the import tests unchanged), so that an entry and an import never drift. A refused entry logs `template-refused` (`{ "file": <name>, "reason": <code> }`) and is left out; the others are kept. Then the whole-catalogue caps (D5), then `catalogue-loaded` (`{ "templates": n }`). The `Catalogue` holds, per id, the file's bytes and the listing fields; it is immutable and shared by `Arc` in the hub.

Alternative: refuse to start on a bad entry. Rejected: a server that does not start over one template is a worse outage than a missing template, and the versioned catalogue is checked in CI (D8) so a bad file is caught before a release.

### D5. Whole-catalogue caps empty the catalogue

More than `max_templates` kept entries, or a sum of their files above `max_catalogue_bytes`: the catalogue is empty and `catalogue-refused` is logged with `too-many` or `too-large`. As for the theme (decision 0135, D3), serving a prefix would make the result depend on a cap the operator set by mistake; an empty catalogue is visible and harmless.

### D6. Routes: read-only, owner-only

- `GET /templates`: `{ "templates": [ { "id", "title", "page", "elements", "images" } ] }` in id order; `title` is the document's title or null, `page` the name of the one page, `elements` the number of shapes of the page, `images` the number of declared assets.
- `GET /templates/{id}`: the stored bytes, `Content-Type: application/zip`, `Content-Disposition: attachment; filename="<id>.ttufx"`. The page decodes it with the codec it already has (the consumption change), so the images travel with the document and the server keeps no second representation.
- Both: `Cache-Control: private, no-cache`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`; `HEAD` answered by axum's `get`. The caller is checked with `documents::caller(&hub, &headers, false)` before anything else (403 `{ "code": "forbidden" }`), so an unauthenticated client learns neither the list nor whether an id exists.
- `/templates/` and any id not in the catalogue (malformed, other case, with an extension, percent-decoded separators) answer an empty 404 after the owner check, never the `index.html` fallback.
- Only `get` is routed: every other method answers axum's 405. No handler writes anything.

The owner check is the session's: any whitelisted signed-in owner reads the whole catalogue (the brief does not restrict templates per owner). `trust_address_roles` gives no catalogue access, since address roles join boards and never create a session (batch decision: authenticated online boards only).

### D7. No publishing action in the interface

Nothing is added to the page in this change. The e2e scenario "The owner interface has no publishing action" guards the menus a later change might extend (documents row actions, File group, page menu, board context menu) against a publishing label in both languages; the consumption change adds "from template" items, which this guard allows.

### D8. Tests with controlled fixtures

- Codec: `crates/board-file` unit tests build archives with `encode` (one page, two pages, version 1 by hand, missing asset, too new, over the limits).
- Server: `crates/board-server/tests/templates.rs` writes each fixture into a fresh temporary templates directory (`common::fresh_dir`), using `board_file::encode` for valid ones and the `zip` dev-dependency for broken ones, starts the server through `tests/common/process.rs` when log lines are asserted, and signs an owner in with `tests/common/auth.rs`. No binary fixture is committed.
- Versioned catalogue: `crates/board-server/tests/deploy.rs` starts a server on the repository's `templates/` and asserts no refusal (passes with the README alone); `scripts/server-packaging.test.ts` reads the Dockerfile, the image configuration, `deploy/`, the README and the listing of `templates/` as text.
- E2E: `e2e/template-catalogue.spec.ts` starts its own signed-in server (`startSignedIn` of `e2e/helpers/auth.ts` with `templates_dir` on a temporary folder whose one-page template the test writes with `e2e/helpers/files.ts`), signs in through the fake provider and reads the catalogue from the page; it opens the guest and reader links of a board in a context that never signed in.

### HostAdapter

Nothing goes through the HostAdapter: the catalogue is a feature of the online server, the desktop app never asks for it, and this change adds no page module.

## Security

- **Input validation.** Templates come from the repository, but they are checked as untrusted input anyway (a bad merge must not crash or weaken the server): the file name rule, regular files only, the per-file cap before reading, the archive bounds before inflating, the bounded decode, the codec's file rules, the document validation of imports and the image pipeline of uploads (D4). Request input is only the `{id}` path segment, compared for equality with the ids of the in-memory catalogue: it never reaches the file system.
- **Limits in the TOML configuration.** `max_template_bytes`, `max_templates`, `max_catalogue_bytes` (memory held), plus the import limits reused for decoding (`max_import_entries`, `max_import_unpacked_bytes`, `max_shapes_per_document`); every cap refused at 0; all documented in `board-server.example.toml` and `deploy/board-server.toml` (the existing "Every field of the configuration is documented" check covers them).
- **Path handling.** One directory, read once at start, top level only, no symbolic link followed, no hidden file, no sub-directory, the inode of the opened file checked against the inspected one; `templates_dir` may not be, hold or lie inside `data_dir` (the server never reads its database as a template, and the writable volume can never change the catalogue) nor `web_root` (the `ServeDir` of the page would serve the files without a session). Requests never build a path.
- **Who may read.** Signed-in owners with their CSRF token, as the documents list; 403 for everyone else before any lookup, so ids do not leak; no write route (405); no CORS header; `Cache-Control: private` so a shared proxy keeps no copy; `nosniff` and `no-referrer`. Logs name the file and the reason only, never an owner.

## Deployment notes

- Ship a catalogue change by merging `templates/<id>.ttufx`, then publishing a new exact image version (`server-v<version>` tag or the manual workflow, decision 0127) and upgrading as the README says; roll back with the previous image version. No database migration, no change to the volume.
- An existing volume keeps its old `/data/board-server.toml`, which has no `templates_dir`: the operator adds `templates_dir = "/srv/templates"` once (README upgrade note); until then the catalogue is empty and the server runs as before.
- The compose example needs no change (no mount over `/srv/templates`); the image grows by the size of the templates.
- After an upgrade, check the start log for `catalogue-loaded` and for any `template-refused` or `catalogue-refused`.
- Local development: `scripts/dev-online.toml` signs no owner in (`trust_address_roles`), so the catalogue is read only on a signed-in server (the e2e server of `e2e/helpers/auth.ts`); `templates_dir` is left out of it.

## Risks / Trade-offs

- [A bad template in a release is silently missing] → `template-refused` at start, and the deploy test fails in CI on any refused file of `templates/`.
- [Memory: the catalogue is held whole] → `max_catalogue_bytes` (50 MiB by default) bounds it; templates are small.
- [An old volume configuration has no `templates_dir`] → empty catalogue, documented upgrade step; no failure.
- [Every owner sees every template] → intended (one owner-supplied catalogue per release).

## Migration Plan

None for data. Without `templates_dir` the server behaves as before. Rollback: the previous image version.

## Open Questions

None blocking. Localised titles and a preview image per template are left to the consumption change or later.
