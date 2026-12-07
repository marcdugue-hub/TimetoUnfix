## Why

`POST /documents/import` (change `online-import-export`, decision 0115) holds up to `max_import_bytes` of body plus the unpacked archive and its prepared images in memory, and nothing bounds how many imports one owner runs at once: a few parallel requests from one account multiply that peak. The owner decided (issue #278) that one owner runs at most one import at a time.

## What Changes

- The server allows at most `max_running_imports_per_owner` (new configuration field, default 1) imports running at once per owner account. A further `POST /documents/import` from the same owner is answered at once **429 `import-running`**, after the session, `X-CSRF-Token` and `Origin` checks and before its body is read; nothing is stored.
- The slot is freed when the import ends, whatever the outcome: success, any refusal, a server error, or a client that goes away in the middle of its body.
- The documents page names this refusal: "<file> could not be imported: an import is already running; wait for it to finish." (French: "<file> n'a pas pu être importé : un import est déjà en cours ; attendez qu'il se termine.").
- Unchanged, confirmed by the owner: a file with one refused image is refused whole (D3 of decision 0115).
- The design records the measured peak memory of one import; reductions are listed as a follow-up, not done here.

## Capabilities

### New Capabilities

(none)

### Modified Capabilities

- `documents-page`: a new requirement, one import at a time per owner, on the import route and the documents page.
- `i18n`: the refusal of an import while another runs is named in both languages.

## Impact

- `crates/board-server`: `config.rs` (field `max_running_imports_per_owner`), `lib.rs` (`Hub` holds the running imports per owner), `documents.rs` (`import` takes a slot before reading the body, freed by a drop guard); tests in `crates/board-server/tests/import_export.rs`.
- `src/app/documents/DocumentsPage.tsx` (the reason of `import-running`), `src/i18n/en.ts`, `src/i18n/fr.ts`, `src/i18n/i18n.test.ts`, `e2e/online-import-export.spec.ts`.
- `docs/decisions/0120-import-one-at-a-time.md` and its row in `docs/decisions/README.md`; `scripts/dev-online.toml` and the deployment notes unchanged (the default applies).
- No schema change, no new dependency, no new crate or module (layering unchanged), local desktop mode unaffected (the route exists only on the server).
