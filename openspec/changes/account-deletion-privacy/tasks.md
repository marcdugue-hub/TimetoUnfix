# Tasks

Strict TDD (AGENTS.md, Workflow; `.agents/skills/opencode-batch/scripts/tdd-protocol.md`): each "Write the failing test" task is committed alone with its `Red:` line after it was seen failing for the right reason (an assertion on a status, a code, a row count, a log line or an element; never a compile error). Where a test needs a symbol not written yet, a separate commit adds only the empty minimum (`todo!()` in Rust, `throw new Error('not implemented')` in TypeScript) with a `Stub:` line, before the test commit; a stub never returns a neutral value. Each "Implement" task is committed alone with its `Green:` line. A test that passes at once is committed as a guard and its Red line says so and why. Test names are `<Requirement> › <Scenario>` exactly as in the delta specs. Part A proves every server behaviour and ends at a stop point (11.2); Part B is the page.

Test levels: configuration → `cargo test -p board-server --test config`; facts → `cargo test -p board-server --test privacy` (new); deletion → `cargo test -p board-server --test account` (new, owners signed in through `tests/common`); page logic → `npm run test:unit`; page → `npx playwright test e2e/privacy.spec.ts --project=chromium` and `npx playwright test e2e/account-deletion.spec.ts --project=chromium` (new, each with a server of its own through `startSignedIn` of `e2e/helpers/auth.ts`). Time-based server tests use 1-second intervals. Test addresses use `example.test` only; no real address, name or contact anywhere.

# Part A: the server

## 1. Configuration (first, so that later tests can set the fields)

- [x] 1.1 Write the failing tests `The server gives the facts of the privacy page from its configuration › The privacy fields take their defaults` and `… › A country that is not two letters is refused` in `crates/board-server/tests/config.rs`, written against the `Debug` text of the parsed `Config` and the error text (they compile before the fields exist): an empty file gives `privacy_contact: None` and `privacy_country: None`; a file with `privacy_country = "ca"` and `privacy_contact = "privacy@example.test"` is accepted with `Some("CA")` and the contact; `privacy_country = "Canada"` is refused with an error naming `privacy_country`. Run `cargo test -p board-server --test config privacy_fields`; expected failure: the assertion on the `Debug` text (no such field), the file setting them refused as an unknown field (assertion on `Ok`).
- [x] 1.2 Implement it: the two fields of design D1 in `Config` with their checks (two ASCII letters stored in uppercase; contact trimmed), and their commented lines in `crates/board-server/board-server.example.toml` with placeholder values only (`privacy@example.test`, `CA`) (the test `the_example_file_holds_the_defaults` stays green).

## 2. The facts route

- [x] 2.1 Write the failing tests `The server gives the facts of the privacy page from its configuration › The facts come from the configuration` (the exact set of members compared, the log lines captured as in `tests/auth.rs`) and `… › A server without a contact gives none` in new `crates/board-server/tests/privacy.rs`. Run `cargo test -p board-server --test privacy`; expected failure: `GET /privacy/facts` is answered 404, not 200 (no route).
- [x] 2.2 Implement it: new module `privacy.rs` with `facts` and its route in `lib.rs` (design D2: public, built from `Config` only, no store or session read, no log line, `Cache-Control: no-store`, trash, version and image days rounded up, no cookie).

## 3. The deletion route and its rights

- [x] 3.1 Write the failing test `An owner deletes its account › A deletion without the token or from another origin is refused` in new `crates/board-server/tests/account.rs`. The six requests of the scenario (no session; the guest link token only; no token; a wrong token; no `Origin`; `Origin: http://evil.example`). Run `cargo test -p board-server --test account refused`; expected failure: the answers are 404 or 405 (no route), not 403 `forbidden`.
- [x] 3.2 Implement it: new module `account.rs` with `delete` and the route `DELETE /auth/account` in `lib.rs`, `session::checked` made `pub(crate)` and called first (design D3); a checked request is answered 501 until 4.2.

## 4. Boards owned alone

- [x] 4.1 Write the failing test `An owner deletes its account › A board owned alone is removed with its versions and links` (the version of "a" made with `snapshot_seconds = 1` and `version_interval_seconds = 1`, as in `tests/versions.rs`; A's Post-it placed through its connection right before the deletion; the rows counted with `common::count` after 3 seconds). Run `cargo test -p board-server --test account owned_alone`; expected failure: 501 instead of 204.
- [x] 4.2 Implement it: `Store::end_sessions(owner)`, `Store::account_boards(owner, admin)` (the lists holding only the account; legacy boards come in 9.2), the sessions ended first, for each board the room taken out of `hub.boards` and marked `removed` under its lock (new `Room` field; `write` returns at once for a removed room), `store.trash` when not in the trash, then `store.remove_board` (design D3, steps 1 and 2); 204 with the cleared session cookie. Without the `removed` field the pending snapshot of A's Post-it stores "a" again after 1 second, so the test needs it.

## 5. The account rows

- [x] 5.1 Write the failing test `An owner deletes its account › The account leaves no row` (a second identity of A through the Microsoft fake, in a second client). The test counts every row naming A's id: `owners`, `identities`, `sessions`, `document_owners` and `documents.owner`. Run `cargo test -p board-server --test account leaves_no_row`; expected failure: the count of owner rows of A is 1, not 0.
- [x] 5.2 Implement it: `Store::forget_owner` (one transaction: the account's rows of `document_owners`, its identities, its sessions left and its owner row), last step of the route (design D3, step 3).

## 6. Co-owned boards

- [x] 6.1 Write the failing test `An owner deletes its account › A co-owned board stays with the other owners` (B added through the owner routes; `documents.owner` of "s" read from the database). Run `cargo test -p board-server --test account co_owned`; expected failure: the owner list of "s" still holds A.
- [x] 6.2 Implement it in `Store::forget_owner`, same transaction (design D3 step 3, design D6: the next owner by rank takes rank 0 and `documents.owner`), and close the account's connections of the loaded rooms of the `shared` boards with the existing `close_owner` (its code comes in 7.2).
- [x] 6.3 Write the failing test `A board of a deleted co-owner stays in the documents page of the others › The next owner finds the board in My boards` as a server test in `tests/account.rs` (three owners; `GET /documents` of B and C). Run `cargo test -p board-server --test account next_owner`; expected to pass at once after 6.2 (guard: it pins the rank rule of design D6 for a list of three): commit it as a guard and say so; if it fails, its own Green follows.
- [x] 6.4 Write the failing test `An owner deletes its account › A board the account created and left names it no more` (A removed from "r" by B through `DELETE /board/r/owners/{id}`; the image uploaded as in `tests/media.rs` before; `documents.owner` and the ranks read from the database; the image's account read through the quota as in `tests/media.rs`). Run `cargo test -p board-server --test account created_and_left`; expected failure: the stored owner of "r" is A's id, not B's.
- [x] 6.5 Implement it: `forget_owner` also gives every board whose `documents.owner` is the account to the owner of lowest rank of its list, which takes rank 0 (design D6).

## 7. Connections

- [x] 7.1 Write the failing test `An owner deletes its account › The connections of the account are closed`. Run `cargo test -p board-server --test account connections`; expected failure: A's connection to "s" receives `not-owner` (6.2), not `sign-in-required`, and the guest of "a" no `link-invalid` within the wait (assertions on the received frames).
- [x] 7.2 Implement it: `Room::close_owner(owner, code)` (`not-owner` kept for `owners::remove`), and for a removed board every participant closed, links with `link-invalid` and the account with `sign-in-required` (design D4).

## 8. Images and finality

- [ ] 8.1 Write the test `An owner deletes its account › The images of the removed boards are collected` (images uploaded as in `tests/media.rs`). Run `cargo test -p board-server --test account images`; expected to pass at once after 4.2 (guard: `remove_board` drops the image links and `media::collect` already removes unnamed images; it protects design D5 against a later direct delete of shared images): commit it as a guard and say so; if it fails, its own Green follows.
- [ ] 8.2 Write the test `The deletion of an account is final › A deleted owner signs in to a new empty account`. Run `cargo test -p board-server --test account new_empty_account`; expected to pass at once after 5.2 (guard: no tombstone of the account is kept and no row names the old id, design D3; it pins that a new account, possibly given the same id by SQLite, inherits nothing): commit it as a guard and say so; if it fails, its own Green follows.

## 9. The admin and the logs

- [ ] 9.1 Write the failing test `An owner deletes its account › The admin's boards made before sign-in go with its account` (`common::version_2_database`, as the owner-auth test of the admin). Run `cargo test -p board-server --test account admin`; expected failure: the count of rows of "old" is 1, not 0.
- [ ] 9.2 Implement it: `account_boards` adds, for the admin entry, the boards with no owner list (design D3).
- [ ] 9.3 Write the failing test `An owner deletes its account › The logs of a deletion hold no address nor name` (the log lines captured as in `tests/auth.rs`). The lines written from the request to the answer are checked for A's address, its name and its id as a JSON number or string. Run `cargo test -p board-server --test account logs`; expected failure: no `account-deleted` line.
- [ ] 9.4 Implement it: the `account-deleted` line with `removed` and `left`, and `board-removed` with `"reason": "account"` per removed board (design D7).

## 10. Layering

- [ ] 10.1 Run `cargo test -p board-core --test layering`: `board-server` still has no `board-core` dependency; no change expected (no new crate). If it fails, fix in its own commit.

## 11. Stop point of Part A

- [ ] 11.1 Run `npm run lint:rust` and `npm run test:core`; all green. Check that every server scenario of the delta specs (`privacy` requirement 1, `owner-auth` both requirements, the server form of `documents-page` requirement 2) has its test, that no route answers 501, and that a removed room cannot be written back (the `removed` field exists and `owned_alone` waits past `snapshot_seconds`).
- [ ] 11.2 Stop point (no code): tick sections 1 to 11 (`docs:` commit). An apply that ends its window here leaves a coherent, tested server; Part B starts in the next window.

# Part B: the page

## 12. The page's calls

- [ ] 12.1 Stub: `src/app/collab/privacy.ts` with `isPrivacyAddress(location)` and `readPrivacyFacts(fetcher)`, and `deleteAccount(fetcher, csrf)` in `src/app/collab/auth.ts`, whose bodies `throw new Error('not implemented')`, in their own commit with a `Stub:` line.
- [ ] 12.2 Write the failing Vitest tests in `src/app/collab/privacy.test.ts` (`isPrivacyAddress` true for `/privacy` and `/privacy/`, false for `/documents` and `/`; `readPrivacyFacts` gets `/privacy/facts` and returns the facts, `null` on a failed answer) and in `src/app/collab/auth.test.ts` (`deleteAccount` sends `DELETE /auth/account` with `X-CSRF-Token` and `credentials: 'same-origin'`, `true` on 204, `false` otherwise). Run `npx vitest run src/app/collab/privacy.test.ts src/app/collab/auth.test.ts`; expected failure: the thrown `not implemented`.
- [ ] 12.3 Write the failing layering rule in `src/layering.test.ts`: `src/app/collab/privacy.ts` names `/privacy/facts` and no other file does (as the rule of the documents routes). Run `npx vitest run src/layering.test.ts`; expected failure: the stub of 12.1 does not name the route (assertion on the list of files naming it).
- [ ] 12.4 Implement them (design D8, D9): 12.2 and 12.3 green.

## 13. Dictionaries

- [ ] 13.1 Write the failing Vitest tests `The privacy page is written in both languages › The privacy words are in both dictionaries` and `The account deletion is written in both languages › The account deletion words are in both dictionaries` (the keys `privacy.*`, `account.section`, `account.delete`, `account.deleteTitle`, `account.deleteText`, `account.deleteCancel`, `account.deleteConfirm`, `account.deleteFailed`, `auth.accountDeleted`, present and non-empty in `en` and `fr`). Run `npx vitest run src/i18n`; expected failure: the assertion naming the first missing key.
- [ ] 13.2 Implement it: the keys in `src/i18n/en.ts` and `fr.ts` (texts of the specs `privacy`, `documents-page` and `i18n`).

## 14. The privacy page

- [ ] 14.1 Write the failing e2e test `The privacy page tells what the server keeps › The privacy page tells what is stored` in new `e2e/privacy.spec.ts` (`startSignedIn` with the extra configuration lines `privacy_contact = "privacy@example.test"`, `privacy_country = "CA"`). Run `npx playwright test e2e/privacy.spec.ts --project=chromium -g "tells what is stored"`; expected failure: timeout waiting for the heading "Privacy".
- [ ] 14.2 Implement it: `src/app/account/PrivacyPage.tsx` (design D9) and its address in `src/app/main.tsx`.
- [ ] 14.3 Write the failing e2e test `… › A page without a contact says so` (a second server of the file without the privacy fields). Run the file with `-g "without a contact"`; expected failure: no text "This server states no contact." (unless 14.2 already shows it: then commit it as a guard and say so).
- [ ] 14.4 Implement it, if needed.
- [ ] 14.5 Write the test `… › The privacy page sets no cookie` (`context.cookies()` empty after `/privacy` and the name screen of a guest link). Run the file with `-g "sets no cookie"`; expected to pass at once (guard: the facts route sets no cookie and the guest name lives in local storage; it protects the "no tracking cookie" sentence of the page): commit it as a guard and say so.

## 15. The privacy links

- [ ] 15.1 Write the failing e2e tests `The privacy page is reachable from the sign-in, documents and guest screens › The sign-in screen links to the privacy page`, `… › The documents page links to the privacy page` and `… › The guest name screen links to the privacy page` (the new tab taken with `context.waitForEvent('page')`). Run the file with `-g "links to the privacy page"`; expected failure: timeout waiting for the link "Privacy".
- [ ] 15.2 Implement it: the link in `SignInScreen.tsx`, `DocumentsPage.tsx` and `src/app/share/NameScreen.tsx` (design D9).
- [ ] 15.3 Write the test `… › A local document has no privacy link`. Run the file with `-g "local document"`; expected to pass at once (the links live only on the online screens): commit it as a guard and say so.

## 16. Delete my account

- [ ] 16.1 Write the failing e2e test `An owner deletes its account from the documents page › Cancel keeps the account` in new `e2e/account-deletion.spec.ts`. Run `npx playwright test e2e/account-deletion.spec.ts --project=chromium -g "Cancel keeps the account"`; expected failure: timeout waiting for the button "Delete my account".
- [ ] 16.2 Implement it: the Account section of `DocumentsPage.tsx` and `src/app/account/DeleteAccountDialog.tsx` with Cancel focused (design D8); the confirm button calls a `deleteAccount` prop of the page, wired to the server and followed by the sign-in screen only in 16.4.
- [ ] 16.3 Write the failing e2e test `… › Confirming deletes the account` (B signed in through a second context to make "Shared"). Run the file with `-g "Confirming deletes the account"`; expected failure: no text "Your account has been deleted.".
- [ ] 16.4 Implement it: `deleteAccount` wired in `main.tsx`, the sign-in screen with the message `auth.accountDeleted`, the refusal message in the dialog.
- [ ] 16.5 Write the test `… › Another tab of the deleted owner shows the sign-in screen`. Run the file with `-g "Another tab"`; expected to pass at once (the server closes the account's connection with `sign-in-required`, 7.2, and the board page already shows the sign-in screen on it): commit it as a guard and say so; if it fails, its own Green follows.

## 17. Undo/redo impact

- [ ] 17.1 Write the test `An owner deletes its account from the documents page › Deleting the account is not an undo step` (`undo` and `redo` of `e2e/helpers/gestures.ts` in B's tab). Run the file with `-g "not an undo step"`; expected to pass at once (the deletion is no patch of the board; design D11): commit it as a guard and say so; if it fails, its own Green follows (a fix in the page, never in the test).

## 18. Languages

- [ ] 18.1 Write the e2e tests `The privacy page is written in both languages › The privacy page is written in English`, `… › The privacy page is written in French` and `… › The privacy link follows the language` in `e2e/privacy.spec.ts`, and `The account deletion is written in both languages › The account deletion is written in English` and `… › The account deletion is written in French` in `e2e/account-deletion.spec.ts` (Playwright `locale` `en-US` and `fr-FR`). Run `npx playwright test e2e/privacy.spec.ts e2e/account-deletion.spec.ts --project=chromium -g "written in|follows the language"`; expected failure: none if 13.2, 14.2 and 16.4 already give both languages — then commit them as guards and say so; a missing French word or an English country name in the French page fails on its text.
- [ ] 18.2 Implement what 18.1 shows missing, if anything.

## 19. Documentation and gate

- [ ] 19.1 Write `docs/decisions/0119-account-deletion-privacy.md` (design D1 to D12, the choices made without the owner) and its row in `docs/decisions/README.md`; add `privacy_contact` and `privacy_country` to the deployment notes where the configuration file is described (`README.md` or the notes of decision 0111), saying that the real contact lives only in the server's configuration file.
- [ ] 19.2 Run `npm run lint`, `npm run lint:rust`, `npm run typecheck`, `npm run test:core`, `npm run test:unit`, `npx playwright test e2e/privacy.spec.ts e2e/account-deletion.spec.ts e2e/documents-page.spec.ts e2e/owner-auth.spec.ts e2e/guest-links.spec.ts --project=chromium`, then the full `npm run test:e2e`; all green.
