# Tasks

Strict TDD (AGENTS.md, Workflow; `.agents/skills/opencode-batch/scripts/tdd-protocol.md`): each "Write the failing test" task is committed alone with its `Red:` line after it was seen failing for the right reason (an assertion on a status, a code, a row count, a document, a returned value or an element; never a compile error, never a panic). The shells come first, each in its own commit with a `Stub:` line, so that every later Red fails on an assertion. Each "Implement" task is committed alone with its `Green:` line. A test that passes at once is committed as a guard and its Red line says so and why; if it fails, its own Green follows. Test names are `<Requirement> › <Scenario>` exactly as in the delta specs (Rust test functions: the snake_case of both, as in `tests/versions.rs`). Part A proves every server behaviour and ends at a stop point (6.3); Part B is the page.

Test levels: server → `cargo test -p board-server --test versions` and `--test media`; page logic → `npx vitest run <file>`; page → `TTUFX_PORT=5191 TTUFX_SERVER_PORT=7181 TTUFX_SERVED_PORT=7183 npx playwright test e2e/document-versions.spec.ts --project=chromium -g "<scenario>"` (below: "the e2e file with -g"). Time-based server tests use 1-second intervals. Test addresses use `example.test` only.

# Part A: the server

## 0. The page reads the new kind (first, so that the page never breaks on a `manual` version, design D6)

- [x] 0.1 Write the failing Vitest test `reads a version made by hand` in `src/app/collab/versions.test.ts` (beside `reads the versions of a board`: an answer holding a version of kind `manual` resolves to that list). Run `npx vitest run src/app/collab/versions.test.ts`; expected failure: the `toEqual` assertion, the call resolving to the unavailable refusal instead of the versions.
- [x] 0.2 Implement it: `manual` in `VersionEntry.kind` and `isVersion` (nothing else of the page: the dialog lists such a row without a mark until 9.2).

## 1. Shells (first, so that every server Red fails on an assertion)

- [x] 1.1 Stub: the route `POST /board/{name}/versions` in `crates/board-server/src/lib.rs` (beside the `GET` of the list) to a new `versions::create` that answers 501 `{}` to every request, and `store.add_version` returning the id of the new row (its two callers in `restore` ignore it, design D2), in its own commit with a `Stub:` line. Run `cargo test -p board-server --test versions`: all existing tests stay green.
- [x] 1.2 Test helpers only, in the first test commit that needs them (2.1): `create(owner, board)` and `create_with(owner, board, headers)` in `crates/board-server/tests/versions.rs`, beside `restore` and `versions`, posting with the session, the token and the server's origin unless told otherwise.

## 2. Rights and refusals

- [x] 2.1 Write the failing test `An owner creates a version by hand › Creating a version outside the owners is refused` (guest and reader tokens from the link routes, a request without an `Origin` header and one with a foreign `Origin`, board "t" put in the trash by `DELETE /board/t`, rows read with `rows`). Run `cargo test -p board-server --test versions creating_a_version_outside_the_owners`; expected failure: the first answer is 501, not 403 `forbidden`.
- [x] 2.2 Implement it: in `versions::create`, `owner_request(…, true)` → 403, then `refused_in_trash` → 400; a checked request still answers 501 (design D2).
- [x] 2.3 Write the failing test `An owner creates a version by hand › Creating a version below the minimum free disk is refused` (`min_free_disk_gb = 1000000000`, as the restore test). Run `cargo test -p board-server --test versions creating_a_version_below_the_minimum_free_disk`; expected failure: 501, not 507 `disk-low`.
- [x] 2.4 Implement it: the `media::room_for` check after the trash check.

## 3. Creating

- [x] 3.1 Write the failing test `An owner creates a version by hand › An owner keeps the current state as a version` (the board written then unloaded, the status, body and rows checked, the list read with `versions`, the document read with `downloaded`). Run `cargo test -p board-server --test versions an_owner_keeps_the_current_state`; expected failure: 501, not 201.
- [x] 3.2 Implement it: the stored path of design D2 (under `hub.boards`, `load` or the empty document, `add_version(…, "manual", …)`, 201 `{id, time, kind}`, `Cache-Control: no-store`, log `version-created`).
- [x] 3.3 Write the failing test `An owner creates a version by hand › A co-owner keeps the unwritten state of an open board` (`snapshot_seconds = 3600`; co-owner B added through the owner routes; A's socket counts the patches it receives after the creation). Run `cargo test -p board-server --test versions a_co_owner_keeps_the_unwritten_state`; expected failure: the `manual` version holds no "A" (the stored row was copied, not the room).
- [x] 3.4 Implement it: the open-room path of design D2 (`room.doc` and `room.seq` under the room's lock; no patch, no write).

## 4. Rate limit

- [x] 4.1 Write the failing test `The version routes are rate-limited per owner › Creating a version beyond the rate is refused`. Run `cargo test -p board-server --test versions creating_a_version_beyond_the_rate`; expected failure: 201, not 429 `rate-limited`, and one version stored.
- [x] 4.2 Implement it: `counted` in `create`, right after the owner check (design D5).

## 5. The same rules as the other versions (guards)

- [x] 5.1 Write the test `Versions are kept for the retention delay and within a count › Versions made by hand follow the cap`. Run `cargo test -p board-server --test versions versions_made_by_hand_follow_the_cap`; expected to pass at once after 3.2 (guard of design D3: `trim_versions` keeps its order, `before-restore` first then daily and `manual` by age): commit it as a guard and say so.
- [x] 5.2 Write the test `Versions are kept for the retention delay and within a count › A version made by hand older than the retention is removed`. Run `cargo test -p board-server --test versions made_by_hand_older_than_the_retention`; expected to pass at once (the purge ignores the kind, design D4): guard.
- [x] 5.3 Write the test `An owner creates a version by hand › A version made by hand counts in the rhythm`. Run `cargo test -p board-server --test versions counts_in_the_rhythm`; expected to pass at once (`store.save` counts from the newest version of any kind, design D4): guard.
- [x] 5.4 Write the test `An owner creates a version by hand › A version made by hand keeps the images it names` in `crates/board-server/tests/media.rs` (as `unused_images_are_collected_an_image_a_version_names_is_kept`, the version created through the route). Run `cargo test -p board-server --test media keeps_the_images_it_names`; expected to pass at once (`stored_assets` reads every version, design D4): guard.
- [x] 5.5 Write the test `An owner creates a version by hand › A version made by hand is restored like the others`. Run `cargo test -p board-server --test versions restored_like_the_others`; expected to pass at once (the restore route reads any version of the board): guard.

## 6. Stop point of Part A

- [ ] 6.1 Run `cargo test -p board-core --test layering`, `npm run lint:rust`, `npm run test:core`, `npm run lint`, `npm run typecheck` and `npm run test:unit`; all green (no new crate, no new dependency, design D9).
- [ ] 6.2 Check that every server scenario of the `document-versions` delta has its test and that `create` answers 501 nowhere.
- [ ] 6.3 Stop point (no code): tick sections 0 to 6 (`docs:` commit). An apply that ends its window here leaves a coherent, tested server; Part B starts in the next window.

# Part B: the page

## 7. The page's call

- [ ] 7.1 Stub: `createVersion(fetcher, csrf, board)` in `src/app/collab/versions.ts` whose body throws `new Error('not implemented')`, in its own commit with a `Stub:` line.
- [ ] 7.2 Write the failing Vitest tests in `src/app/collab/versions.test.ts`: `createVersion` posts `/board/<name>/versions` with `X-CSRF-Token` and `credentials: 'same-origin'` and resolves to `null` on 201, or to the refusal code (`rate-limited`, `disk-low`, `in-trash`, `forbidden`). Written with `await expect(…).resolves.toBe(…)` / `.toEqual(…)`. Run `npx vitest run src/app/collab/versions.test.ts`; expected failure: the `resolves` assertion (the promise rejected with `not implemented`).
- [ ] 7.3 Implement it (design D6): `createVersion` (the `manual` kind is read since 0.2).

## 8. Dictionaries

- [ ] 8.1 Write the failing Vitest test `Creating a version is named in both languages › The words of creating a version are in both dictionaries` in `src/i18n/i18n.test.ts` (the keys `versions.create`, `versions.created`, `versions.createFailed`, `versions.manual` with their English and French texts). Run `npx vitest run src/i18n`; expected failure: the assertion naming the first missing key.
- [ ] 8.2 Implement it: the keys in `src/i18n/en.ts` and `fr.ts`.

## 9. The Create a version button

- [ ] 9.1 Write the failing e2e test `The documents page creates a version by hand › Create a version from the dialog lists it marked by hand` in `e2e/document-versions.spec.ts`. Run the e2e file with `-g "Create a version from the dialog"`; expected failure: timeout waiting for the button "Create a version".
- [ ] 9.2 Implement it: `create` in `VersionsCalls`, bound by the documents page with `createVersion`; the button, "Version created.", the list read again, the "Created by hand" mark; any refusal reads `versions.createFailed` (the `rate-limited` message comes with 9.4, after its own Red).
- [ ] 9.3 Write the failing e2e test `The documents page creates a version by hand › Creating too many versions is refused in the dialog` (a second server of its own started in the test with `startSignedIn` and the extra line `max_version_requests_per_minute = 1`, stopped at its end). Run the e2e file with `-g "Creating too many versions"`; expected failure: the dialog reads "The version could not be created.", not "Too many requests. Try again in a minute." (9.2 maps no code).
- [ ] 9.4 Implement it: `rate-limited` → `versions.rateLimited`, any other code → `versions.createFailed`.
- [ ] 9.5 Write the test `The documents page creates a version by hand › A version made by hand is restored from the dialog` (board and documents page in two tabs of A; confirmation accepted with `page.once('dialog')`). Run the e2e file with `-g "restored from the dialog"`; expected to pass at once after 9.2 (the Restore button of 0118 serves every row): guard.

## 10. Undo/redo impact

- [ ] 10.1 Write the test `Creating a version is not an undo step › Undo after creating a version takes back the gesture before it` (`undo` and `redo` of `e2e/helpers/gestures.ts`; the board tab's history holds only the placing of "C"). Run the e2e file with `-g "Undo after creating a version"`; expected to pass at once (creating sends no patch, design D8): commit it as a guard and say so; if it fails, its own Green follows (a fix in the page, never in the test).

## 11. Languages

- [ ] 11.1 Write the e2e tests `Creating a version is named in both languages › Creating a version is written in English` and `… › Creating a version is written in French` (Playwright `locale` `en-US` and `fr-FR`). Run the e2e file with `-g "Creating a version is written"`; expected to pass at once if 8.2 and 9.2 give both languages: commit them as guards and say so; a missing French word fails on its text, and its Green follows.

## 12. Documentation and gate

- [ ] 12.1 Write `docs/decisions/0123-manual-version.md` (design D1 to D10, the cap order of D3 and the choices made without the owner) and its row in `docs/decisions/README.md`; add the `manual` kind and the creation route to the comment on versions in `crates/board-server/board-server.example.toml` (the test `the_example_file_holds_the_defaults` stays green).
- [ ] 12.2 Run `npm run lint`, `npm run lint:rust`, `npm run typecheck`, `npm run test:core`, `npm run test:unit`, `TTUFX_PORT=5191 TTUFX_SERVER_PORT=7181 TTUFX_SERVED_PORT=7183 npx playwright test e2e/document-versions.spec.ts e2e/documents-page.spec.ts --project=chromium`, then the full `npm run test:e2e` with the same ports; all green.
