# 0145 - A read-only catalogue of page templates on the online server

**Status**: Proposed (decisions of issue #355, epic #341, 2026-12-23; change `server-template-catalogue`).

## Context

The owner supplies one-page `.ttufx` templates, versioned with TimeToUnfix, that signed-in owners of the online server can read; a catalogue change ships only through a deployment and the interface offers no publishing action. The batch decisions add: the catalogue works with no template supplied (the change ships the mechanism with test fixtures), and templates are for authenticated online boards only. Using a template (File bar, Documents page) is another change of the epic.

## Decision

- **Versioned folder** (D1): a top-level `templates/` of the repository holds `<id>.ttufx` files and a `README.md`; the final stage of the image copies it to `/srv/templates` (root-owned, read-only for `nonroot`, outside `/data` and `/srv/web`), and the image's configuration and `deploy/board-server.toml` set `templates_dir = "/srv/templates"`. Not `include_bytes!`, not the data volume (a volume is changed by hand). Shipped with its README only.
- **Configuration** (D2): `templates_dir` (absent: empty catalogue, no log), `max_template_bytes` (5 MiB), `max_templates` (100), `max_catalogue_bytes` (50 MiB). Refused at start: a cap of 0, a `templates_dir` that is, holds or lies inside `data_dir` or `web_root`. Decoding reuses the import limits (`max_import_entries`, `max_import_unpacked_bytes`, `max_shapes_per_document`). A missing or unreadable folder logs `templates-missing` and leaves the catalogue empty.
- **One-page rule in the codec** (D3): `board_file::decode_template(bytes, Bounds) -> Result<Opened, TemplateError>` (`TooLarge`, `NotOnePage`, `Open(OpenError)`); a version 1 file, migrated to one page, is accepted; the format version does not change.
- **Loading at start** (D4): `crates/board-server/src/templates.rs`, once, on a blocking task, before the `start` line. Top-level entries in name order: non-`.ttufx` and hidden names ignored; a stem not matching `^[a-z0-9][a-z0-9-]{0,63}$` refused (`name`); regular files only (`not-a-file`); the per-file cap before reading (`file-too-large`), read at most one byte over the cap from the inode inspected (`unreadable`); `decode_template` (`too-large-unpacked`, `too-new`, `invalid-file`, `not-one-page`); the import's validation (its code) and image pipeline (`bad-image`), shared with `documents::import` in `documents::checked_document`. A refused entry logs `template-refused` and is left out; the server still starts.
- **Whole-catalogue caps** (D5): more than `max_templates` entries or a sum above `max_catalogue_bytes` empties the catalogue (`catalogue-refused`, `too-many` or `too-large`), never a prefix; then `catalogue-loaded` with the number served.
- **Routes** (D6): `GET /catalogue` gives `{ version, templates: [{ id, title, page, elements, images, sha256 }] }` in id order; `GET /catalogue/{id}` the stored bytes (`application/zip`, `Content-Disposition: attachment`). Both: `Cache-Control: private, no-cache`, `nosniff`, `no-referrer`; the signed-in owner and CSRF check of `documents::caller` before any lookup (403 `forbidden`); unknown ids and `/catalogue/` an empty 404, never the page fallback; only `get` routed (405 for any write). `trust_address_roles` gives no access.
- **No publishing action** (D7): nothing added to the page; an e2e guard checks the documents row actions, the File group, the page menu and the board context menu in English and French.
- **Fixtures** (D8): every template of a test is built by the test (codec for valid files, `zip` for broken ones); no binary fixture committed. `crates/board-server/tests/deploy.rs` starts a server on the repository's `templates/` and fails on any refusal; `scripts/server-packaging.test.ts` checks the Dockerfile, the configurations, the compose example, the folder and the README.
- **Version** (D9): `version` is the SHA-256 of the lines `<id> <sha256>\n` of the served entries, computed at load; the routes are under `/catalogue`, leaving `/templates` to personal templates (#349).
- **Security**: templates are checked as untrusted input; the request's `{id}` is only compared with in-memory ids and never builds a path; the folder may not overlap the writable volume or the served page; owners only, no write route, no CORS, `Cache-Control: private`; logs name the file and the reason, never an owner.

## Applied (2026-12-23)

- Log order: the catalogue lines come before `start`; `templates-missing` carries `templatesDir`.
- A `.ttufx` name that is not valid UTF-8 is refused with reason `name`, never ignored.
- `/catalogue/` answers an empty 404 to any caller (it names no id); `/catalogue/{id}` checks the owner before the lookup.
- The listing gives the document's title as stored, neither trimmed nor cut.
- `board-server.docker.toml` sets only `templates_dir`; the three caps keep their defaults there and are documented, commented out, in `deploy/board-server.toml`.

## Consequences

- A catalogue change is a merge plus a new image version; a rollback is the previous image version, with no migration and no change to the volume.
- A volume made before the catalogue keeps a configuration without `templates_dir`: its catalogue is empty until the operator adds the line (README upgrade note).
- Every signed-in owner sees every template; guests and readers see none (to revisit if the insertion change wants guests to insert a template).
