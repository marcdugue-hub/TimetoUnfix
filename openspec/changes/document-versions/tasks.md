# Tasks

Strict TDD (AGENTS.md, Workflow; `.agents/skills/opencode-batch/scripts/tdd-protocol.md`): each "Write the failing test" task is committed alone with its `Red:` line after it was seen failing for the right reason (an assertion on a status, a code, a row count, a document or an element; never a compile error). Where a test needs a symbol not written yet, a separate commit adds only the empty minimum (`todo!()` in Rust, `throw new Error('not implemented')` in TypeScript) with a `Stub:` line, before the test commit; a stub never returns a neutral value. Each "Implement" task is committed alone with its `Green:` line. A test that passes at once is committed as a guard and its Red line says so and why. Test names are `<Requirement> › <Scenario>` exactly as in the delta specs. Part A proves every server behaviour (design D12) and ends at a stop point (13.3); a guard is a test of a behaviour an earlier Green already gives, written only where it protects a stated design choice; Part B is the page.

Test levels: configuration → `cargo test -p board-server --test config`; server → `cargo test -p board-server --test versions` (new) and `--test media`; restore patch → `cargo test -p board-model --test replacing` (new); page logic → `npm run test:unit`; page → `npx playwright test e2e/document-versions.spec.ts --project=chromium` (new, a server of its own through `startSignedIn`). Time-based server tests use 1-second intervals (`snapshot_seconds = 1`, `version_interval_seconds = 1`, `media_gc_seconds = 1`). Test addresses use `example.test` only.

# Part A: the server

## 1. Configuration (first, so that later tests can set the fields)

- [x] 1.1 Write the failing tests `Every limit comes from the configuration file › The version fields take their defaults` and `… › The version fields are read` in `crates/board-server/tests/config.rs`, written against the `Debug` text of the parsed `Config` (they compile before the fields exist): an empty file gives `version_interval_seconds: 86400`, `version_retention_seconds: 604800`, `max_versions_per_document: 20`, `max_version_requests_per_minute: 30`; a file setting 60, 120, 3 and 5 is accepted with those values. Run `cargo test -p board-server --test config version_fields`; expected failure: the assertion on the `Debug` text (no such field), and the file setting them is refused as an unknown field (assertion on `Ok`).
- [x] 1.2 Implement it: the four fields of design D8 in `Config` with their defaults, and their commented lines in `crates/board-server/board-server.example.toml` (saying that `before-restore` versions go first when the cap is reached, and that a retention holding more rhythms than the cap is cut by the cap, design D2) (the test `the_example_file_holds_the_defaults` stays green).

## 2. The list route and its rights

- [x] 2.1 Write the failing test `An owner lists the versions of a board › The versions are refused outside the owners` in new `crates/board-server/tests/versions.rs` (owners A and C signed in through `tests/common`, guest and reader tokens from the link routes, board "t" put in the trash by `DELETE /board/t`; the version of "a" is not needed for the refusals and is left to section 3). Run `cargo test -p board-server --test versions refused_outside_the_owners`; expected failure: `GET /board/a/versions` is not answered 403 `forbidden` (no route yet).
- [x] 2.2 Implement it: new module `versions.rs` with `list` and its route in `lib.rs`, the checks of design D4 (owner, in-trash) only; a checked request is answered 501 until 7.2 (the rows are not listed yet, the rate limit comes in section 8).

## 3. The daily version

- [x] 3.0 Schema: schema version 6 with the empty table `versions` and its indexes (design D2), nothing writing to it yet, in its own commit with a `Stub:` line (the structure the test reads, like a type: without it 3.1 would fail on a missing table, not on an assertion).
- [x] 3.1 Write the failing test `A changed document gets one version per rhythm › A change after the rhythm keeps the state before it as a version` (the version rows and their content read from the database in the test, decoded with `zstd` and `serde_json`). Run `cargo test -p board-server --test versions keeps_the_state_before_it`; expected failure: the count of versions of "a" is 0, not 2.
- [x] 3.2 Implement it: in `store.save`, in one transaction, the copy of the replaced row as a `daily` version whenever the stored row has a lower `seq` (no rhythm yet).
- [x] 3.3 Write the failing test `A changed document gets one version per rhythm › Changes within the rhythm give one version`. Run `cargo test -p board-server --test versions within_the_rhythm`; expected failure: 3 versions of "a", not 1.
- [x] 3.4 Implement it: the copy only when the newest version of the document was taken more than `version_interval_seconds` ago or there is none (design D1, counted on `taken`); the store gets the interval from the configuration.
- [x] 3.5 Write the tests `A changed document gets one version per rhythm › A document that does not change gets no version` and `… › A version is a compressed document without images`. Run `cargo test -p board-server --test versions one_version_per_rhythm`; expected to pass at once after 3.4 (guards: `lib::write` skips a clean room and 3.2 copies the stored zstd frame as is, never image bytes; they protect against a later version per unload or a copy of images): commit them as guards and say so in the Red line. If one fails, its own Green follows.

## 4. The restore patch in `board-model`

- [x] 4.1 Stub: `board_model::patch::replacing(current, target, base) -> Patch` with the body `todo!()`, in its own commit with a `Stub:` line.
- [x] 4.2 Write the failing test `An owner restores a version › The restore patch turns the current document into the version` in new `crates/board-model/tests/replacing.rs`: `apply(current, replacing(current, target))` equals `target` with the properties of `current`, for documents that share, add and remove pages, shapes, groups, a locked shape, the slides, the colours and the settings, and the patch has no author. Run `cargo test -p board-model --test replacing`; expected failure: the `todo!()` panic of the stub, the accepted Red of a compiled stub (tdd-protocol.md, RED).
- [x] 4.3 Implement it (design D6).

## 5. The restore route and its rights

- [x] 5.1 Write the failing tests `An owner restores a version › A restore outside the owners is refused` and `… › A version of another board is not found` (versions made as in 3.1, their ids read from the database). Run `cargo test -p board-server --test versions an_owner_restores_a_version`; expected failure: `POST /board/a/versions/<id>/restore` is not answered 403 `forbidden` (no route), then not 404 `no-version`.
- [x] 5.2 Implement it: route `POST /board/{name}/versions/{id}/restore`, `versions::restore` with the checks of design D5 in order (owner with origin, in-trash, version of this board; the rate limit comes in section 8, disk and shapes in section 9), answering 501 to a checked request on a held version until 6.2.

## 6. Restoring

- [x] 6.1 Write the failing test `An owner restores a version › A restore reaches every participant as one patch` (owner and guest sockets counting the patches they receive; the title read with `GET /documents`; the `before-restore` row read from the database). Run `cargo test -p board-server --test versions reaches_every_participant`; expected failure: 501 instead of 200.
- [x] 6.2 Implement it (loaded room only; a board not loaded still answers 501): the `before-restore` version, the target with the current title and properties, `replacing`, `accept`, `broadcast("server", …)`, `changed`, `write` at once, log `version-restored` (design D5).
- [x] 6.3 Write the failing test `An owner restores a version › A board nobody has open is restored in storage`. Run `cargo test -p board-server --test versions restored_in_storage`; expected failure: 501 instead of 200.
- [x] 6.4 Implement it: the stored path of design D5 (`spawn_blocking`, the before-restore version, `seq + 1`, `save`).
- [x] 6.5 Write the test `A restore is not an undo step › The before-restore version gives back the state before the restore`. Run `cargo test -p board-server --test versions gives_back_the_state`; expected to pass at once after 6.2 (guard: it proves the way back of design D10, which the AGENTS.md undo rule requires stated and tested): commit it as a guard and say so; if it fails, its own Green follows.

## 7. The list

- [x] 7.1 Write the failing test `An owner lists the versions of a board › An owner receives the versions of its board` (co-owner B added through the owner routes, the `before-restore` version made by a restore). Run `cargo test -p board-server --test versions receives_the_versions`; expected failure: 501 instead of 200.
- [x] 7.2 Implement it: the rows of the board newest first (`id`, `time`, `kind`), `Cache-Control: no-store` (design D4); no content decoded.

## 8. The rate limit

- [x] 8.1 Write the failing test `The version routes are rate-limited per owner › Version requests beyond the rate are refused`. Run `cargo test -p board-server --test versions beyond_the_rate`; expected failure: the fourth answer is 200, not 429 `rate-limited`.
- [x] 8.2 Implement it: the per-account window of design D7 in `Hub`, checked by `list` after the owner check.
- [x] 8.3 Write the failing test `The version routes are rate-limited per owner › A restore beyond the rate is refused`. Run `cargo test -p board-server --test versions a_restore_beyond_the_rate`; expected failure: the restore is answered 200, not 429 `rate-limited`.
- [x] 8.4 Implement it: the same check in `restore`, after the owner check (design D5).

## 9. Refusals of a restore

- [x] 9.1 Write the failing tests `An owner restores a version › A restore below the minimum free disk is refused` and `… › A version beyond the shape limit is refused` (the second restarts the server on the same data directory with `max_shapes_per_document = 2`). Run `cargo test -p board-server --test versions an_owner_restores_a_version` (the earlier restore tests pass, the two new ones fail); expected failure: 200 instead of 507 `disk-low`, then 200 instead of 400 `too-many-shapes`.
- [x] 9.2 Implement it: the free disk check and the `validate` of the version's document before any write (design D5).

## 10. Retention, count and life of a board

- [x] 10.1 Write the failing test `Versions are kept for the retention delay and within a count › A version older than the retention is removed`. Run `cargo test -p board-server --test versions older_than_the_retention`; expected failure: the count of versions is still 1.
- [x] 10.2 Implement it: `store.remove_versions_taken_before` (on `taken`) called at the start of each `media::collect` pass, log `versions-expired` (design D3).
- [x] 10.3 Write the test `A changed document gets one version per rhythm › A version of an old state counts from when it was taken`. Run `cargo test -p board-server --test versions counts_from_when_it_was_taken`; expected to pass at once after 3.4 and 10.2, which count on `taken` (guard against counting the rhythm or the retention on `time`, design D1): commit it as a guard and say so; if it fails, its own Green follows.
- [x] 10.4 Write the failing test `Versions are kept for the retention delay and within a count › A document keeps at most the configured number of versions`. Run `cargo test -p board-server --test versions at_most_the_configured_number`; expected failure: 4 versions, not 2.
- [x] 10.5 Implement it: after each insert, the versions beyond `max_versions_per_document` deleted, `before-restore` ones first, oldest first (design D2).
- [x] 10.6 Write the failing test `Versions are kept for the retention delay and within a count › A board deleted for good loses its versions`. Run `cargo test -p board-server --test versions deleted_for_good`; expected failure: the count of versions of "a" is 1, not 0.
- [x] 10.7 Implement it: `remove_board` deletes the versions in its transaction (also reached by the trash purge).
- [x] 10.8 Write the test `Versions are kept for the retention delay and within a count › A duplicated board starts without versions`. Run `cargo test -p board-server --test versions duplicated_board`; expected to pass at once (`duplicate_board` copies only `documents`, owners and media links): commit it as a guard and say so.

## 11. Images named by versions

- [x] 11.1 Write the failing test `Unused images are collected › An image a version names is kept` in `crates/board-server/tests/media.rs`. Run `cargo test -p board-server --test media a_version_names`; expected failure: the PNG is answered 404 (collected) instead of 200.
- [x] 11.2 Implement it: `stored_assets` adds the assets of each document's versions under its name (design D3).
- [x] 11.3 Write the test `Unused images are collected › The image of an expired version is collected`. Run `cargo test -p board-server --test media expired_version`; expected to pass at once after 10.2 and 11.2 (the purge runs before the assets are read): commit it as a guard and say so; if it fails, its own Green follows.

## 12. Layering

- [ ] 12.1 Run `cargo test -p board-core --test layering`: `board-server` still has no `board-core` dependency and `board-model` no new dependency; no change expected (no new crate). If it fails, fix in its own commit.

## 13. Stop point of Part A

- [ ] 13.1 Run `npm run lint:rust` and `npm run test:core`; all green.
- [ ] 13.2 Check that every server scenario of the delta specs (`document-versions` requirements 1 to 5 and the server scenario of requirement 7, `sync-server`) has its test, that no route answers 501, and that the restore patch carries no `author` (asserted by 4.2; the page side is proven by 18.1).
- [ ] 13.3 Stop point (no code): tick sections 1 to 13 (`docs:` commit). An apply that ends its window here leaves a coherent, tested server; Part B starts in the next window. If the window is short, 9.2 is a second safe stop (restore, list and rate limit done; refusals, retention and images left).

# Part B: the page

## 14. The page's calls

- [ ] 14.1 Stub: `src/app/collab/versions.ts` with `readVersions(name)` and `restoreVersion(name, id)` whose bodies `throw new Error('not implemented')`, in its own commit with a `Stub:` line.
- [ ] 14.2 Write the failing Vitest tests in `src/app/collab/versions.test.ts`: `readVersions` gets `/board/<name>/versions` with `X-CSRF-Token` and `credentials: 'same-origin'` and returns the versions or the refusal code; `restoreVersion` posts `/board/<name>/versions/<id>/restore` and returns `null` or the code (`rate-limited`, `no-version`, `disk-low`, `too-many-shapes`, `forbidden`). Run `npx vitest run src/app/collab/versions.test.ts`; expected failure: the thrown `not implemented`.
- [ ] 14.3 Implement them (design D9).
- [ ] 14.4 Write the layering rule in `src/layering.test.ts`: only `src/app/collab/versions.ts` names `/versions`. Run `npx vitest run src/layering.test.ts`; it passes at once (only that module names it): commit it as a guard and say so.

## 15. Dictionaries

- [ ] 15.1 Write the failing Vitest test `Versions are named in both languages › The version words are in both dictionaries` (the keys `versions.button`, `versions.title`, `versions.empty`, `versions.beforeRestore`, `versions.restore`, `versions.confirm`, `versions.restored`, `versions.restoreFailed`, `versions.readFailed`, `versions.rateLimited`, `versions.close` present and non-empty in `en` and `fr`). Run `npx vitest run src/i18n`; expected failure: the assertion naming the first missing key.
- [ ] 15.2 Implement it: the keys in `src/i18n/en.ts` and `fr.ts` (texts of the spec `i18n` and design D9).

## 16. The Versions dialog

- [ ] 16.1 Write the failing e2e test `The documents page shows the versions of a board › A board without versions says so` in new `e2e/document-versions.spec.ts` (`startSignedIn` gains an optional list of extra configuration lines in `e2e/helpers/auth.ts`, part of this test commit; the server of this file runs with `snapshot_seconds = 1` and `version_interval_seconds = 1`). Run `npx playwright test e2e/document-versions.spec.ts --project=chromium -g "A board without versions says so"`; expected failure: timeout waiting for the button "Versions".
- [ ] 16.2 Implement it: the Versions button on each board of My boards and Shared with me, `VersionsDialog.tsx` with its empty state, `readVersions`.
- [ ] 16.3 Write the failing e2e test `The documents page shows the versions of a board › The dialog lists the versions of a board` (a version made by two Post-its placed on the board more than 2 seconds apart, each written). Run the file with `-g "The dialog lists the versions of a board"`; expected failure: no list item with a date and a Restore button.
- [ ] 16.4 Implement it: the list, newest first, with `Intl.DateTimeFormat` of the browser's language and the "Before restore" mark.

## 17. Restore from the dialog

- [ ] 17.1 Write the failing e2e test `The documents page shows the versions of a board › Restore from the dialog changes the board for everyone` (a guest page through a guest link; the confirmation accepted with `page.once('dialog')`). Run the file with `-g "Restore from the dialog"`; expected failure: the guest's board still shows two Post-its (the Restore button does nothing).
- [ ] 17.2 Implement it: Restore with `window.confirm`, `restoreVersion`, "Version restored.", the list read again, the refusal messages of design D9.
- [ ] 17.3 Write the test `The documents page shows the versions of a board › A board joined by a link offers no versions`. Run the file with `-g "offers no versions"`; expected to pass at once (the board page gets no Versions control, design D9): commit it as a guard and say so.

## 18. Undo/redo impact

- [ ] 18.1 Write the test `A restore is not an undo step › Undo after a restore leaves the restored state` (the board and the documents page in two tabs of A; the version holding "A" made first, then the board tab reloaded so that its history holds only the placing of "C"; `undo` and `redo` of `e2e/helpers/gestures.ts`). Run the file with `-g "Undo after a restore"`; it is expected to pass at once (the restore patch has no author, so pages apply it as a remote patch, spec `undo-redo`, "A remote patch is never an undo step"): commit it as a guard and say so; if it fails, its own Green follows (a fix in how the page applies a server patch, never in the test).

## 19. Languages

- [ ] 19.1 Write the e2e tests `Versions are named in both languages › The versions are written in English` and `… › The versions are written in French` (Playwright `locale` `en-US` and `fr-FR`; a `before-restore` version made by one restore through the dialog; the date checked against `Intl.DateTimeFormat` of the same locale in the test). Run the file with `-g "Versions are named in both languages"`; expected failure: none if 15.2 and 16.4 already give both languages — then commit them as guards and say so; a missing French word or an English date in the French page fails on its text.
- [ ] 19.2 Implement what 19.1 shows missing, if anything.

## 20. Documentation and gate

- [ ] 20.1 Write `docs/decisions/0118-document-versions.md` (design D1 to D12, the reason the restore is not an undo step (D10), the choices made without the owner) and its row in `docs/decisions/README.md`; mention the version fields in the deployment notes where the configuration file is described (`README.md` or decision 0111 notes, as they are today).
- [ ] 20.2 Run `npm run lint`, `npm run lint:rust`, `npm run typecheck`, `npm run test:core`, `npm run test:unit`, `npx playwright test e2e/document-versions.spec.ts e2e/documents-page.spec.ts e2e/online-import-export.spec.ts --project=chromium`, then the full `npm run test:e2e`; all green.
