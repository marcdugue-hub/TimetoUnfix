# Tasks

Strict TDD (AGENTS.md, Workflow; `.agents/skills/opencode-batch/scripts/tdd-protocol.md`): each "Write the failing test" task is committed alone with its `Red:` line after it was seen failing for the right reason (an assertion on a status, a code, a row, a frame or an element; never a compile error or a refused configuration: a test that needs a symbol not written yet comes with a stub returning a neutral value in the test commit); each "Implement" task is committed alone with its `Green:` line. A test that passes at once is committed as a guard and the Red line says so. Test names are `<Requirement> › <Scenario>` exactly as in the delta specs. Every right is checked by the server (design D2): the page tests come after the server tests that prove the refusals.

Test level (design D12): server THEN → `cargo test -p board-server --test documents` (new `crates/board-server/tests/documents.rs`); page THEN → `npx playwright test e2e/documents-page.spec.ts --project=chromium` (new, a server of its own per worker through `startSignedIn`, helpers in new `e2e/helpers/documents.ts`); pure logic → Vitest. Test addresses use `example.test` only.

Scope (proposal, design Non-Goals): thumbnails and folders are deferred; do not start them.

# Part A: the server

## 1. Configuration and schema

- [ ] 1.1 Write the failing test `Configuration › trash_seconds and max_title_chars have defaults and are read` in `crates/board-server/tests/config.rs` (default 2 592 000 and 200; a file setting both is read). The test commit adds the two fields to `Config` with the value 0 as default, so that the configuration of later tests is accepted. Run `cargo test -p board-server --test config`; expected failure: the defaults read 0, not 2 592 000 and 200.
- [ ] 1.2 Implement it: the defaults of design D2 and D7, and their lines in `EXAMPLE` with a comment.

## 2. The list and the protection of the routes

- [ ] 2.1 Write the failing tests `Only a signed-in owner reaches the documents page › The list needs a signed-in owner`, `The documents page lists the owner's boards and the boards shared with it › The server lists the boards of the caller only` and `Only a signed-in owner reaches the documents page › The root of the server opens the documents page` in `crates/board-server/tests/documents.rs` (signed-in owners and joins through the helpers of `tests/common`; boards created by joining as owner, the co-owner added with `POST /board/b/owners`; the root asked on a server with a `web_root` holding an `index.html`, redirects not followed). Run `cargo test -p board-server --test documents`; expected failure: `GET /documents` answers the `index.html` fallback or 404/405 instead of 403 `forbidden`, then not the JSON lists; `/` answers 200 instead of 303 to `/documents`.
- [ ] 2.2 Implement it: schema version 5 (design D1: `title`, `deleted`, the titles filled by the migration, `save` writes `title`); `store.documents(caller, admin)` (design D2: `mine`, `shared`, `trash`, newest first); new `crates/board-server/src/documents.rs` with `GET /documents` and `POST /documents` answering 403 `forbidden` through the session checks (creation itself comes with its page test, 11.2: until then a checked request answers 501); the redirect of a bare `/` when `web_root` is set (design D8); routes in `lib.rs`.

## 3. Rename

- [ ] 3.1 Write the failing tests `An owner renames a board from the documents page › A rename reaches the participants of an open board` and `› A blank title is refused` (B joined to "a" reads its frames; A's `PUT /board/a/title` with its session, token and origin; the stored title read through `GET /documents`). Run `cargo test -p board-server --test documents`; expected failure: `PUT /board/a/title` answers 404/405, B receives no patch with a `properties` operation titled "Target", and no 400 `bad-title`.
- [ ] 3.2 Implement it: `PUT /board/{name}/title` (design D3: `owner_request`, trimmed 1 to `max_title_chars`, the patch through the loaded room under `hub.boards` then its lock, `validate`, `accept`, `broadcast` from `server`, `changed`; else load, `board_model::patch::apply`, save at `seq + 1`).

## 4. Duplicate: the quota

- [ ] 4.1 Write the failing test `An owner duplicates a board › A duplicate beyond the quota is refused` (A's `quota_bytes = 1000` in the whitelist; B uploads an image of 2 000 bytes to its board with the helpers of `tests/media.rs`, moved to `tests/common` in this commit if needed; B adds A; A posts `/board/b/duplicate`). Run `cargo test -p board-server --test documents`; expected failure: 404/405 instead of 400 `quota-exceeded`.
- [ ] 4.2 Implement it: `POST /board/{name}/duplicate` (design D5) with the title check and the quota check in one transaction; the copy itself comes with its page test (13.2): until then a request within the quota answers 501.

## 5. The trash

- [ ] 5.1 Write the failing tests `Deleting a board puts it in the trash › A co-owner deletes a board` and `› A board in the trash closes and refuses its participants` (the guest joins with the token of `PUT /board/a/links/guest`). Run `cargo test -p board-server --test documents`; expected failure: `DELETE /board/a` answers 405 instead of 200/204, `trash` of `GET /documents` stays empty, B and the guest receive no `in-trash`/`link-invalid` and stay connected.
- [ ] 5.2 Implement it: `DELETE /board/{name}` (design D6: `deleted = now`; under `hub.boards` then the room lock, the dirty room written, owners `in-trash`, link participants `link-invalid`, all closed, the room removed from the map); `claim` answers `in-trash` and the link join `link-invalid` for a board in the trash; log `board-deleted`.

## 6. Delete forever and the purge

- [ ] 6.1 Write the failing tests `The trash keeps a board for a configured time › A board outside the trash is not deleted forever` and `› The server empties the trash after its time` (`trash_seconds = 1`, `media_gc_seconds = 1`; the database read with the `count` helper of `tests/common`). Run `cargo test -p board-server --test documents`; expected failure: `DELETE /board/a/forever` answers 405 instead of 400 `not-in-trash`, and the row of "a" is still in `documents` after 3 seconds.
- [ ] 6.2 Implement it: `store.remove_board(name)` (design D7: `documents`, `document_owners`, `links`, `document_media` in one transaction); the purge at the start of each `collect_unused` turn; `DELETE /board/{name}/forever` refusing a board outside the trash with 400 `not-in-trash` (the removal of a board in the trash comes with its page test, 14.6); log `board-removed` with its reason.

## 7. Every board route checks the owner

- [ ] 7.1 Write the failing test `Only a signed-in owner reaches the documents page › The routes of a board refuse an owner outside its list` (C calls `PUT …/title`, `POST …/duplicate`, `GET …/pages`, `DELETE /board/a`, `POST …/restore`, `DELETE …/forever`). Run `cargo test -p board-server --test documents`; expected failure: `GET /board/a/pages` and `POST /board/a/restore` answer 404/405 instead of 403 `forbidden` (the routes of sections 3 to 6 already refuse).
- [ ] 7.2 Implement it: `GET /board/{name}/pages` (`{"pages": [{id, name}]}` of the room or the stored document) and `POST /board/{name}/restore` with `owner_request`; restore answers 501 for an owner until its page test (14.4).

## 8. The page's calls, and the stop point of Part A

- [ ] 8.1 Write the failing Vitest tests of `readDocuments`, `createBoard`, `renameBoard`, `duplicateBoard`, `deleteBoard`, `restoreBoard`, `deleteForever`, `readPages` in `src/app/collab/documents.test.ts` (a fake `fetch`: method, address, `X-CSRF-Token`, `credentials: 'same-origin'`, JSON body; a refused answer gives its code), the test commit adding `documents.ts` whose functions return `null` without calling `fetch`. In the same commit the rules of design D11 in `src/layering.test.ts` (they pass at once on the current tree: say so in the Red line). Run `npm run test:unit -- src/app/collab/documents.test.ts`; expected failure: the fake `fetch` is never called.
- [ ] 8.2 Implement it: `src/app/collab/documents.ts`.
- [ ] 8.3 Stop point of Part A (no code): run `npm run lint:rust`, `npm run test:core`, `npm run test:unit`, and `npx playwright test e2e/owner-auth.spec.ts e2e/guest-links.spec.ts e2e/co-owners.spec.ts --project=chromium`; all green. Tick sections 1 to 8 (`docs:` commit).

# Part B: the page

## 9. The address and the sign-in

- [ ] 9.1 Write the failing e2e test `Only a signed-in owner reaches the documents page › A visitor without a session is asked to sign in`. Run `npx playwright test e2e/documents-page.spec.ts --project=chromium`; expected failure: `/documents` shows the board editor, not the buttons "Sign in with Google" and "Sign in with Microsoft".
- [ ] 9.2 Implement it: `src/app/main.tsx` chooses `DocumentsPage` on `/documents` (design D8); new `src/app/documents/DocumentsPage.tsx` showing `SignInScreen` without a session.

## 10. The banner and the list

- [ ] 10.1 Write the failing e2e tests `The documents page warns that the server keeps no backup › The banner is shown`, `The documents page lists the owner's boards and the boards shared with it › The owner sees its boards and the boards shared with it`, `› A board without a title is named Untitled board` and `› Pressing a board opens it` (boards made by joining and titled through the Properties dialog, or through `PUT …/title` from the helpers; 30 boards by joining in a loop for the banner; `page.clock.setFixedTime` for the date). Run the file; expected failure: no banner text, no list "My boards".
- [ ] 10.2 Implement it: the sticky banner, the sections My boards and Shared with me with title or "Untitled board", the date (`Intl.DateTimeFormat` of the browser's language), the title as a link to `/?board=<name>`; English and French keys (design D10).

## 11. New board

- [ ] 11.1 Write the failing e2e test `An owner creates a board from the documents page › New board opens an empty board of the owner`. Run the file; expected failure: no button "New board" (or `POST /documents` answers 501).
- [ ] 11.2 Implement it: the creation of design D4 in `POST /documents` (drawn name, empty document, caller at rank 0, one transaction, `board-created`) and the New board button opening `/?board=<name>`.

## 12. Rename

- [ ] 12.1 Write the failing e2e test `An owner renames a board from the documents page › The owner renames a board` (the title in the Properties dialog read as `e2e/document-properties.spec.ts` does). Run the file; expected failure: no button "Rename" on "Plan".
- [ ] 12.2 Implement it: Rename with its inline field (Enter or OK, Escape cancels), the list read again.

## 13. Duplicate

- [ ] 13.1 Write the failing e2e test `An owner duplicates a board › Duplicate makes a copy of the owner's own` (owner list through `readOwners` of `e2e/helpers/owners.ts`, links through `readLinks` of `e2e/helpers/links.ts`). Run the file; expected failure: no button "Duplicate" (or 501 from the route).
- [ ] 13.2 Implement it: the copy of design D5 in `POST /board/{name}/duplicate` (source from the room or the store, drawn name, the given title, the same seeds, `seq` 0, the caller alone, the `document_media` rows, no link, in the quota transaction) and the Duplicate button sending "Copy of <title>".

## 14. Delete, the trash, restore, delete forever

- [ ] 14.1 Write the failing e2e test `Deleting a board puts it in the trash › Delete moves a board to the trash` (the confirmation accepted with `page.once('dialog')`). Run the file; expected failure: no button "Delete".
- [ ] 14.2 Implement it: Delete with `confirm`, the Trash section listing `trash`.
- [ ] 14.3 Write the failing e2e test `The trash keeps a board for a configured time › Restore brings a board back`. Run the file; expected failure: no button "Restore" (or 501 from the route).
- [ ] 14.4 Implement it: `POST /board/{name}/restore` (`deleted = NULL`, 400 `not-in-trash` outside the trash, `board-restored`) and the Restore button.
- [ ] 14.5 Write the failing e2e test `› Delete forever removes a board` (the database read through a helper of `e2e/helpers/server.ts` on the server's data directory, or `GET /documents` plus a join that creates a fresh empty board, as the helper allows). Run the file; expected failure: no button "Delete forever".
- [ ] 14.6 Implement it: the removal of a board in the trash through `store.remove_board` in `DELETE …/forever`, and the button with its `confirm`.
- [ ] 14.7 Write the failing e2e test `Deleting a board puts it in the trash › The page explains a board in the trash` (sockets counted with `page.on('websocket')`). Run the file; expected failure: the text "This board is in the trash. Restore it from My boards." is not shown (the page shows the reconnect banner and opens new sockets).
- [ ] 14.8 Implement it: `in-trash` as a refusal that ends the connection in `collab/client.ts` (no reconnect), and its screen in `src/app/account/` (browser language).

## 15. Search

- [ ] 15.1 Write the failing Vitest tests of `matches(title, query)` in `src/app/documents/search.test.ts` (case, accents, several words, blank query matches all), the test commit adding `search.ts` returning `false`. Run `npm run test:unit -- src/app/documents/search.test.ts`; expected failure: `matches('Plan', 'plan')` is false.
- [ ] 15.2 Implement it: `search.ts` (design D8).
- [ ] 15.3 Write the failing e2e test `The owner searches its boards by title › Search keeps the matching boards`. Run the file; expected failure: no field "Search boards".
- [ ] 15.4 Implement it: the search field filtering every section with `matches`.

## 16. Share per board and the way back

- [ ] 16.1 Write the failing e2e test `Each board of the documents page has a Share button › The Share button of a board opens its Share dialog` (clipboard with `recordCopies` of `e2e/helpers/links.ts`). Run the file; expected failure: no button "Share" on "Plan".
- [ ] 16.2 Implement it: `ShareDialog` mounted as is (design D8) with `readPages`, the link and owner functions of the board, `currentPage` = the first page.
- [ ] 16.3 Write the failing e2e test `An online board leads back to the documents page › My boards leaves the board for the documents page`. Run the file; expected failure: no entry "My boards" in the account menu.
- [ ] 16.4 Implement it: the My boards link of `AccountMenu.tsx` (document language).

## 17. Undo

- [ ] 17.1 Write the e2e test `Managing documents is not an undo step › Undo after a rename undoes the gesture before` (two pages of A in one context: the board and `/documents`). Run the file; expected: passes at once (the rename is a remote patch, design D9): commit as a guard and say so; a failure would be the title undone or the Post-it kept.
- [ ] 17.2 Implement it only if 17.1 failed.

## 18. Both languages

- [ ] 18.1 Write the failing tests `The documents page is named in both languages › The documents page is written in English`, `› The documents page is written in French`, `› An untitled board and a copy are named in both languages`, `› The screen of a board in the trash is written in both languages`, `› The My boards entry follows the language` in `e2e/documents-page.spec.ts` (Playwright `locale`), and `› The documents words are in both dictionaries` in `src/i18n/i18n.test.ts` (the `documents.*` keys listed). Run `npx playwright test e2e/documents-page.spec.ts --project=chromium -g "both languages"` and `npm run test:unit -- src/i18n`; expected failure: the French texts are missing (earlier tasks may have written English placeholders in `fr.ts`); those already right are committed as guards and the Red line says so.
- [ ] 18.2 Implement it: the French texts of `src/i18n/fr.ts` (the banner exactly as the brief gives it).

## 19. Documentation and gate

- [ ] 19.1 Write the decision record `docs/decisions/0114-documents-page.md` (design D1 to D12, the deferred thumbnails and folders with their reasons, the owner points: sign-in heading reused, images of the trash still counted, the copy's title made by the page) and its row in `docs/decisions/README.md`; a line in the deployment notes for `trash_seconds`.
- [ ] 19.2 Run `npm run lint`, `npm run lint:rust`, `npm run typecheck`, `npm run test:core`, `npm run test:unit`, and the full `npm run test:e2e`; all green. Tick every task (`docs:` commit).
