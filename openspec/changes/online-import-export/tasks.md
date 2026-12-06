# Tasks

Strict TDD (AGENTS.md, Workflow; `.agents/skills/opencode-batch/scripts/tdd-protocol.md`): each "Write the failing test" task is committed alone with its `Red:` line after it was seen failing for the right reason (an assertion on a status, a code, a row, a byte comparison or an element; never a compile error or a refused configuration: a test that needs a symbol not written yet comes with a stub returning a neutral value in the test commit); each "Implement" task is committed alone with its `Green:` line. A test that passes at once is committed as a guard and the Red line says so. Test names are `<Requirement> › <Scenario>` exactly as in the delta specs. Every right and every server behaviour is proven by a server test (design D10) before any page work: Part A gives each route its own Red then Green in new `crates/board-server/tests/import_export.rs`, with the real behaviour (no route answers 501 at the stop point); Part B tests the page only. The stop point is 9.3.

Test level (design D10): server THEN → `cargo test -p board-server --test import_export`; codec → `cargo test -p board-io` and `cargo test -p board-file`; page THEN → `npx playwright test e2e/online-import-export.spec.ts --project=chromium` (new, a server of its own through `startSignedIn`, helpers in `e2e/helpers/documents.ts` and `e2e/helpers/files.ts`); pure logic → Vitest. Fixture files are built in the tests with `board_file::encode` (server) or by a local page's Save (e2e); test addresses use `example.test` only.

# Part A: the server and the codec

## 1. Configuration

- [x] 1.1 Write the failing test `Configuration › max_import_bytes has a default and is read` in `crates/board-server/tests/config.rs` (defaults 104 857 600, 10 000 and 268 435 456 for `max_import_bytes`, `max_import_entries`, `max_import_unpacked_bytes`; a file setting them is read). The test commit adds the fields to `Config` with the value 0 as default, so that later configurations are accepted. Run `cargo test -p board-server --test config`; expected failure: the default reads 0, not 104 857 600.
- [x] 1.2 Implement it: the default of design D1 and its line in `EXAMPLE` with a comment.

## 2. The protection of the import route

- [x] 2.1 Write the failing test `An owner imports a .ttufx file as a new board › The import route needs the session, its token and the server's origin` (a file built with `board_file::encode`; the guest token from `PUT /board/a/links/guest`; the count of boards read with `count`). Run `cargo test -p board-server --test import_export`; expected failure: `POST /documents/import` answers 404 or 405 instead of 403 `forbidden`.
- [x] 2.2 Implement it: route `POST /documents/import` in `lib.rs` with its body limit, handler `documents::import` taking `axum::body::Body` and doing the checks of design D1 (session, token, `Origin`) from the headers before reading the body, and answering 501 to a checked request until 3.2.

## 3. A file becomes a board of the caller

- [x] 3.1 Write the failing test `An owner imports a .ttufx file as a new board › The server imports a file as a board of the caller` (two pages, a locked Post-it, a PNG prepared by `board_file::image::prepare`; the rows of `documents`, `document_owners`, `document_media` and the usage read from the database; the join through the helpers). Run the file; expected failure: 501 instead of 200 with a name.
- [x] 3.2 Implement it (minimum): read the body with `axum::body::to_bytes` bounded by `max_import_bytes`, decode in `spawn_blocking` (any decode error → 400 `invalid-file`, nothing finer yet), store the declared assets as they are, `store.import_board` in one transaction (design D1, D2), log `board-imported`. The shape limit, quota, disk, unpacking bounds and image preparation are left to their own Red (sections 4 and 5).

## 4. Refusals of the codec

- [x] 4.1 Write the failing test `An owner imports a .ttufx file as a new board › The server refuses a file the codec refuses`. Run the file; expected failure: the newer format answered 400 `invalid-file` instead of 400 `too-new` (3.2 maps every decode error to `invalid-file`).
- [x] 4.2 Implement it: the map `FileFormatTooNew` → `too-new`, `InvalidFile` → `invalid-file`.

## 5. Limits

- [x] 5.1 Write the failing test `An owner imports a .ttufx file as a new board › The server refuses a file beyond its limits`. Run the file; expected failure: the file of four Post-its is stored (200) instead of 400 `too-many-shapes` (3.2 has no shape limit nor quota; the 413 of the body limit is already in from 3.2 and the Red line says so).
- [x] 5.2 Implement it: the shape limit through `validate`, the quota and disk checks of `import_board` (the closures of `put_media`), 413 `too-large` from the body limit.
- [x] 5.3 Write the failing test `An owner imports a .ttufx file as a new board › The server refuses an image the pipeline would change`. Expected failure: 200 instead of 400 `bad-image`.
- [x] 5.4 Implement it: run each asset through `board_file::image::prepare` in `spawn_blocking` and refuse a refused asset, or one whose prepared id or media type differs from its declared asset, before any write (design D3).
- [x] 5.5 Write the failing test `An owner imports a .ttufx file as a new board › The server refuses an archive that unpacks beyond its limits` (archives built in the test with `zip`, a dev-dependency only if `board-server` lacks it, else through `board_file::encode` of a document with a large declared asset). Expected failure: 400 `invalid-file` or 200 instead of 400 `too-large-unpacked`.
- [x] 5.6 Implement it: `board_file::archive_bounds` and `board_file::decode_bounded` (design D1b), each first driven by its own failing `cargo test -p board-file` named under the same scenario (Red, then Green), then their use in `documents::import` with `max_import_entries` and `max_import_unpacked_bytes`.

## 6. The document of a board

- [x] 6.1 Write the failing tests `An owner downloads a board as a .ttufx file from the documents page › The server gives the document of a board to its owners` and `… › The document of a board is refused outside its owners`. Run the file; expected failure: `GET /board/a/document` answers 404 or the page fallback instead of 200 with the document, then instead of 403 `forbidden`.
- [x] 6.2 Implement it: route `GET /board/{name}/document`, `documents::document` with `owner_request` (credentials, then owner, then `in-trash`), the room's document under its lock when loaded, else the stored one, with its title, `Cache-Control: no-store`.

## 7. The round trip on the server

- [x] 7.1 Write the test `A board survives a round trip through the server › The server keeps the document of an imported file unchanged` (import a file made by `board_file::encode`, `GET /board/{name}/document`, `board_file::encode` again of the answered document with its title and the image, the entries `document.json` and the asset compared byte for byte with `zip`; `board-server` tests never use `board-io` or `board-core`, layering). It may pass once 3 to 6 are in: commit it as a guard and say so in its Red line; if it fails, its assertion names the first differing byte.
- [x] 7.2 Implement what 7.1 shows missing, if anything (no change of the stored form beyond design D2).

## 8. The codec function of the export

- [x] 8.1 Write the failing test `A board survives a round trip through the server › The codec encodes a given document like a saved session` in `crates/board-io` (`cargo test -p board-io`): `encode_document` of a document, a title and its assets gives `document.json` and asset entries byte for byte equal to `save_bytes` of a session holding the same document, and a manifest whose title is the given one. The test commit adds `encode_document` as a stub returning an empty `Vec`; expected failure: the archive cannot be read (assertion on `decode` being `Ok`).
- [x] 8.2 Implement it: `board_io::encode_document` (design D4), and `file.encode_document` in `board-wasm` (a pure re-export; its first caller is 12.2).

## 9. Stop point of Part A

- [x] 9.1 Run `npm run lint:rust` and `npm run test:core`; all green.
- [x] 9.2 Check that every server scenario of the delta specs has its test and that no route answers 501.
- [x] 9.3 Stop point (no code): tick sections 1 to 9 (`docs:` commit). An apply that ends its window here leaves a coherent, tested server; Part B starts in the next window.

# Part B: the page

## 10. The page's calls and the layering

- [x] 10.1 Write the failing Vitest tests in `src/app/collab/documents.test.ts`: `importBoard(file)` posts the bytes with the token and `credentials: 'same-origin'` and returns the name or the refusal code; `readDocument(name)` returns the document and title or the code. Run `npm run test:unit`; expected failure: the stubs return `null`.
- [x] 10.2 Implement them.
- [x] 10.3 Write the layering rule in `src/layering.test.ts`: only `src/app/collab/documents.ts` names `/documents/import` and `/document`; `src/app/documents/` imports no value of `src/core-pkg`. Run `npm run test:unit`; it passes at once (no module names them yet): commit it as a guard and say so in its Red line.
- [x] 10.4 Implement what the rule shows, if anything.

## 11. Import on the documents page

- [x] 11.1 Write the failing e2e test `An owner imports a .ttufx file as a new board › Import a board lists the imported board` (the file made by a local page's Save in the test). Run `npx playwright test e2e/online-import-export.spec.ts --project=chromium`; expected failure: no button "Import a board".
- [x] 11.2 Implement it: the button and its file chooser in `DocumentsPage.tsx`, `checkFile` from `gateway.ts` passed by `main.tsx`, `importBoard`, the list reloaded.
- [x] 11.3 Write the failing e2e test `An owner imports a .ttufx file as a new board › A refused file is explained and not sent` (the import route watched with `page.on('request')`). Expected failure: the message is missing.
- [x] 11.4 Implement it: the refusal messages of the browser check and of the server codes (design D7).

## 12. Download on the documents page

- [x] 12.1 Write the failing e2e test `An owner downloads a board as a .ttufx file from the documents page › Download saves the board as a file`. Expected failure: no button "Download".
- [x] 12.2 Implement it: `readDocument` and the images fetched from `/media/{id}` in `src/app/collab/documents.ts`, `buildFile` of `gateway.ts` (`file.encode_document`), the web host's save of bytes.

## 13. Save on an online board

- [x] 13.1 Write the failing e2e tests `Saving an online board is reserved to its owners › A guest of a link cannot save the board` and `… › A reader of a link cannot save the board`. Expected failure: the Save button of the guest page is enabled and a download happens.
- [x] 13.2 Implement it: Save and Save As disabled and the shortcut a no-op for link participants (design D5).
- [x] 13.3 Write the failing e2e test `A participant who joined by a link never saves the board as a file › A guest of a link gets neither an export nor a file`. It may pass after 13.2: commit it as a guard and say so.
- [x] 13.4 Write the e2e test `Saving an online board is reserved to its owners › An owner saves an online board with its images` (with the undo check: one undo removes the gesture before the save, redo puts it back). Expected failure: the downloaded name is `untitled.ttufx` instead of `Plan.ttufx` (online title not used for the name) or the image is missing; if it passes, a guard.
- [x] 13.5 Implement it.
- [x] 13.6 Write the failing e2e test `Saving an online board is reserved to its owners › Save waits for an image still loading` (the `/media/` route delayed by 2 s with `page.route`). Expected failure: the save is refused by the codec (missing asset) or the file lacks the image.
- [ ] 13.7 Implement it: Save waits for the client's pending fetches, at most 10 s, then saves or shows the alert (design D4).

## 14. The round trip in the browser

- [ ] 14.1 Write the e2e test `A board survives a round trip through the server › Import then export gives the same document and assets` (entries compared with `e2e/helpers/files.ts`; the exported file opened on a local page with `openFile`, the Post-it locked). Expected failure: any byte difference, named by the assertion; if it passes after 11 to 13, a guard.
- [ ] 14.2 Implement what 14.1 shows missing, if anything.

## 15. Both languages

- [ ] 15.1 Write the failing tests `Import and download are named in both languages › The import and download words are in both dictionaries` (Vitest), `… › Import and download are written in English`, `… › Import and download are written in French` and `… › Every import refusal is named in both languages` (e2e, `locale` option). Expected failure: missing keys, then the French texts missing.
- [ ] 15.2 Implement them: keys under `documents.*` and `file.*` in `src/i18n/en.ts` and `fr.ts`.

## 16. Undo

- [ ] 16.1 Undo/redo impact: import and download add no history entry (design D8); covered by the undo check of 13.4 (a save between two gestures). No other gesture is added.

## 17. Documentation and gate

- [ ] 17.1 Write `docs/decisions/0115-online-import-export.md` and its row in `docs/decisions/README.md`; add `max_import_bytes`, `max_import_entries` and `max_import_unpacked_bytes` to the deployment notes.
- [ ] 17.2 Run `npm run lint`, `npm run lint:rust`, `npm run typecheck`, `npm run test:core`, `npm run test:unit`, `npx playwright test e2e/online-import-export.spec.ts e2e/documents-page.spec.ts e2e/online-client.spec.ts e2e/document-file.spec.ts --project=chromium`, then the full `npm run test:e2e`.
