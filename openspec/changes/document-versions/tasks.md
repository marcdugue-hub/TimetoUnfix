# Tasks

Strict TDD (AGENTS.md, Workflow; `.agents/skills/opencode-batch/scripts/tdd-protocol.md`): each "Write the failing test" task is committed alone with its `Red:` line after it was seen failing for the right reason (an assertion on a status, a code, a row count, a document or an element; never a compile error). Where a test needs a symbol not written yet, a separate commit adds only the empty minimum (`todo!()` in Rust, `throw new Error('not implemented')` in TypeScript) with a `Stub:` line, before the test commit; a stub never returns a neutral value. Each "Implement" task is committed alone with its `Green:` line. A test that passes at once is committed as a guard and its Red line says so and why. Test names are `<Requirement> › <Scenario>` exactly as in the delta specs. Part A proves every server behaviour (design D12) and ends at a stop point (13.3); Part B is the page.

Test levels: configuration → `cargo test -p board-server --test config`; server → `cargo test -p board-server --test versions` (new) and `--test media`; restore patch → `cargo test -p board-model --test replacing` (new); page logic → `npm run test:unit`; page → `npx playwright test e2e/document-versions.spec.ts --project=chromium` (new, a server of its own through `startSignedIn`). Time-based server tests use 1-second intervals (`snapshot_seconds = 1`, `version_interval_seconds = 1`, `media_gc_seconds = 1`). Test addresses use `example.test` only.

# Part A: the server

## 1. Configuration (first, so that later tests can set the fields)

- [ ] 1.1 Write the failing tests `Every limit comes from the configuration file › The version fields take their defaults` and `… › The version fields are read` in `crates/board-server/tests/config.rs`, written against the `Debug` text of the parsed `Config` (they compile before the fields exist): an empty file gives `version_interval_seconds: 86400`, `version_retention_seconds: 604800`, `max_versions_per_document: 20`, `max_version_requests_per_minute: 30`; a file setting 60, 120, 3 and 5 is accepted with those values. Run `cargo test -p board-server --test config version_fields`; expected failure: the assertion on the `Debug` text (no such field), and the file setting them is refused as an unknown field (assertion on `Ok`).
- [ ] 1.2 Implement it: the four fields of design D8 in `Config` with their defaults, and their commented lines in `crates/board-server/board-server.example.toml` (the test `the_example_file_holds_the_defaults` stays green).

## 2. The list route and its rights

- [ ] 2.1 Write the failing test `An owner lists the versions of a board › The versions are refused outside the owners` in new `crates/board-server/tests/versions.rs` (owners A and C signed in through `tests/common`, guest and reader tokens from the link routes, board "t" put in the trash by `DELETE /board/t`; the version of "a" is not needed for the refusals and is left to section 3). Run `cargo test -p board-server --test versions refused_outside_the_owners`; expected failure: `GET /board/a/versions` answers 404 instead of 403 `forbidden`.
- [ ] 2.2 Implement it: schema version 6 with table `versions` (design D2), new module `versions.rs` with `list` (checks of design D4: owner, in-trash; the rate limit comes in section 4), route in `lib.rs`, the rows newest first, `Cache-Control: no-store`.

## 3. The daily version

- [ ] 3.1 Write the failing test `A changed document gets one version per rhythm › A change after the rhythm keeps the state before it as a version` (the version row and its content read from the database in the test, decoded with `zstd` and `serde_json`). Run `cargo test -p board-server --test versions keeps_the_state_before_it`; expected failure: the count of versions of "a" is 0, not 2. (The second version needs the rhythm, the first only an existing row: the minimum implementation must handle both.)
- [ ] 3.2 Implement it: in `store.save`, in one transaction, the copy of the replaced row as a `daily` version when the newest version of the document is older than `version_interval_seconds` or missing (design D1); the store gets the interval from the configuration.
- [ ] 3.3 Write the tests `A changed document gets one version per rhythm › Changes within the rhythm give one version`, `… › A document that does not change gets no version` and `… › A version is a compressed document without images`. Run `cargo test -p board-server --test versions one_version_per_rhythm`; they are expected to pass at once after 3.2 (they guard against a version per write, a version without change and a copy of images): commit them as guards and say so in the Red line. If one fails, its own Green follows.

## 4. The rate limit

- [ ] 4.1 Write the failing test `The version routes are rate-limited per owner › Version requests beyond the rate are refused`. Run `cargo test -p board-server --test versions beyond_the_rate`; expected failure: the fourth answer is 200, not 429 `rate-limited`.
- [ ] 4.2 Implement it: the per-account window of design D7 in `Hub`, checked by `list` after the owner check (the restore route gets the same check in 6.4).

## 5. The restore patch in `board-model`

- [ ] 5.1 Stub: `board_model::patch::replacing(current, target, base) -> Patch` with the body `todo!()`, in its own commit with a `Stub:` line.
- [ ] 5.2 Write the failing test `An owner restores a version › A restore reaches every participant as one patch` at the model level in new `crates/board-model/tests/replacing.rs` (the model half of that scenario, under the same name): `apply(current, replacing(current, target))` equals `target` for documents that share, add and remove pages, shapes, groups, a locked shape, the slides, the colours and the settings, the properties of `current` kept and the patch without author. Run `cargo test -p board-model --test replacing`; expected failure: the `todo!()` panic (not yet implemented).
- [ ] 5.3 Implement it (design D6).

## 6. The restore route and its rights

- [ ] 6.1 Write the failing tests `An owner restores a version › A restore outside the owners is refused` and `… › A version of another board is not found` (versions made as in 3.1). Run `cargo test -p board-server --test versions an_owner_restores_a_version`; expected failure: `POST /board/a/versions/<id>/restore` answers 404 without a code (no route) instead of 403 `forbidden`, then 404 without the code `no-version`.
- [ ] 6.2 Implement it: route `POST /board/{name}/versions/{id}/restore`, `versions::restore` with the checks of design D5 in order (owner with origin, in-trash, version of this board; the rate limit comes in 6.4), answering 501 to a checked request on a held version until 7.2.
- [ ] 6.3 Write the failing test `The version routes are rate-limited per owner › A restore beyond the rate is refused`. Run `cargo test -p board-server --test versions a_restore_beyond_the_rate`; expected failure: the restore is answered 501, not 429 `rate-limited`.
- [ ] 6.4 Implement it: the rate check of 4.2 in the restore route, after the owner check (design D5).

## 7. Restoring

- [ ] 7.1 Write the failing test `An owner restores a version › A restore reaches every participant as one patch` (owner and guest sockets counting the patches they receive; the title read with `GET /documents`). Run `cargo test -p board-server --test versions reaches_every_participant`; expected failure: 501 instead of 200.
- [ ] 7.2 Implement it (loaded room only): the `before-restore` version, the target with the current title and properties, `replacing`, `accept`, `broadcast("server", …)`, `changed`, `write` at once, log `version-restored` (design D5).
- [ ] 7.3 Write the failing test `An owner restores a version › A board nobody has open is restored in storage`. Run `cargo test -p board-server --test versions restored_in_storage`; expected failure: the welcome holds two Post-its, not one (7.2 only changes a loaded room).
- [ ] 7.4 Implement it: the stored path of design D5 (`spawn_blocking`, the before-restore version, `seq + 1`, `save`).
- [ ] 7.5 Write the test `An owner lists the versions of a board › An owner receives the versions of its board` (co-owner B added through the owner routes). Run `cargo test -p board-server --test versions receives_the_versions`; expected to pass at once after 2.2 and 7.4 (it guards the order, the kinds and the co-owner's right): commit it as a guard and say so.

## 8. Refusals of a restore

- [ ] 8.1 Write the failing tests `An owner restores a version › A restore below the minimum free disk is refused` and `… › A version beyond the shape limit is refused` (the second restarts the server on the same data directory with `max_shapes_per_document = 2`). Run `cargo test -p board-server --test versions an_owner_restores_a_version` (the earlier restore tests pass, the two new ones fail); expected failure: 200 instead of 507 `disk-low`, then 200 instead of 400 `too-many-shapes`.
- [ ] 8.2 Implement it: the free disk check and the `validate` of the version's document before any write (design D5).

## 9. Retention, count and life of a board

- [ ] 9.1 Write the failing test `Versions are kept for the retention delay and within a count › A version older than the retention is removed`. Run `cargo test -p board-server --test versions older_than_the_retention`; expected failure: the count of versions is still 1.
- [ ] 9.2 Implement it: `store.remove_versions_before` called at the start of each `media::collect` pass, log `versions-expired` (design D3).
- [ ] 9.3 Write the failing test `Versions are kept for the retention delay and within a count › A document keeps at most the configured number of versions`. Run `cargo test -p board-server --test versions at_most_the_configured_number`; expected failure: 4 versions, not 2.
- [ ] 9.4 Implement it: the oldest versions beyond `max_versions_per_document` deleted after each insert (design D2).
- [ ] 9.5 Write the failing test `Versions are kept for the retention delay and within a count › A board deleted for good loses its versions`. Run `cargo test -p board-server --test versions deleted_for_good`; expected failure: the count of versions of "a" is 1, not 0.
- [ ] 9.6 Implement it: `remove_board` deletes the versions in its transaction.
- [ ] 9.7 Write the test `Versions are kept for the retention delay and within a count › A duplicated board starts without versions`. Run `cargo test -p board-server --test versions duplicated_board`; expected to pass at once (`duplicate_board` copies only `documents`, owners and media links): commit it as a guard and say so.

## 10. Images named by versions

- [ ] 10.1 Write the failing test `Unused images are collected › An image a version names is kept` in `crates/board-server/tests/media.rs`. Run `cargo test -p board-server --test media a_version_names`; expected failure: the PNG is answered 404 (collected) instead of 200.
- [ ] 10.2 Implement it: `stored_assets` adds the assets of each document's versions under its name (design D3).
- [ ] 10.3 Write the test `Unused images are collected › The image of an expired version is collected`. Run `cargo test -p board-server --test media expired_version`; expected to pass at once after 9.2 and 10.2 (the purge runs before the assets are read): commit it as a guard and say so; if it fails, its own Green follows.

## 11. Undo of a restore on the server side

- [ ] 11.1 Check (no code) that the restore patch carries no `author` (asserted by 5.2) so that pages apply it as a remote patch outside every history; the page side is proven by 18.1.

## 12. Layering

- [ ] 12.1 Run `cargo test -p board-core --test layering`: `board-server` still has no `board-core` dependency and `board-model` no new dependency; no change expected (no new crate). If it fails, fix in its own commit.

## 13. Stop point of Part A

- [ ] 13.1 Run `npm run lint:rust` and `npm run test:core`; all green.
- [ ] 13.2 Check that every server scenario of the delta specs (`document-versions` requirements 1 to 5, `sync-server`) has its test and that no route answers 501.
- [ ] 13.3 Stop point (no code): tick sections 1 to 13 (`docs:` commit). An apply that ends its window here leaves a coherent, tested server; Part B starts in the next window.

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

- [ ] 18.1 Write the test `A restore is not an undo step › Undo after a restore undoes the gesture before` (the board and the documents page in two tabs of A; `undo` and `redo` of `e2e/helpers/gestures.ts`). Run the file with `-g "Undo after a restore"`; it is expected to pass at once (the restore patch has no author, so pages apply it as a remote patch, spec `undo-redo`, "A remote patch is never an undo step"): commit it as a guard and say so; if it fails, its own Green follows (a fix in how the page applies a server patch, never in the test).

## 19. Languages

- [ ] 19.1 Write the e2e tests `Versions are named in both languages › The versions are written in English` and `… › The versions are written in French` (Playwright `locale` `en-US` and `fr-FR`; a `before-restore` version made by one restore through the dialog; the date checked against `Intl.DateTimeFormat` of the same locale in the test). Run the file with `-g "Versions are named in both languages"`; expected failure: none if 15.2 and 16.4 already give both languages — then commit them as guards and say so; a missing French word or an English date in the French page fails on its text.
- [ ] 19.2 Implement what 19.1 shows missing, if anything.

## 20. Documentation and gate

- [ ] 20.1 Write `docs/decisions/0118-document-versions.md` (design D1 to D11, the choices made without the owner) and its row in `docs/decisions/README.md`; mention the version fields in the deployment notes where the configuration file is described (`README.md` or decision 0111 notes, as they are today).
- [ ] 20.2 Run `npm run lint`, `npm run lint:rust`, `npm run typecheck`, `npm run test:core`, `npm run test:unit`, `npx playwright test e2e/document-versions.spec.ts e2e/documents-page.spec.ts e2e/online-import-export.spec.ts --project=chromium`, then the full `npm run test:e2e`; all green.
