# Tasks

Strict TDD (AGENTS.md, Workflow; `.agents/skills/opencode-batch/scripts/tdd-protocol.md`): each "Write the failing test" task is committed alone with its `Red:` line after it was seen failing for the right reason (an assertion on a status, a code, a row, a frame or an element; never a compile error or a refused configuration: a test that needs a symbol not written yet comes with a stub returning a neutral value in the test commit); each "Implement" task is committed alone with its `Green:` line. A test that passes at once is committed as a guard and the Red line says so. Test names are `<Requirement> › <Scenario>` exactly as in the delta specs. Every right and every server behaviour is proven by a server test (design D12) before any page work: Part A gives each route its own Red then Green in `crates/board-server/tests/documents.rs`, with the real behaviour (no route answers 501 at the stop point); Part B tests the page only. The apply may run over two windows; the stop point is 13.3.

Test level (design D12): server THEN → `cargo test -p board-server --test documents` (new `crates/board-server/tests/documents.rs`); page THEN → `npx playwright test e2e/documents-page.spec.ts --project=chromium` (new, a server of its own per worker through `startSignedIn`, helpers in new `e2e/helpers/documents.ts`); pure logic → Vitest. Test addresses use `example.test` only.

Scope (proposal, design Non-Goals): thumbnails and folders are deferred; do not start them.

# Part A: the server

## 1. Configuration

- [x] 1.1 Write the failing test `Configuration › trash_seconds and max_title_chars have defaults and are read` in `crates/board-server/tests/config.rs` (default 2 592 000 and 200; a file setting both is read). The test commit adds the two fields to `Config` with the value 0 as default, so that the configuration of later tests is accepted. Run `cargo test -p board-server --test config`; expected failure: the defaults read 0, not 2 592 000 and 200.
- [x] 1.2 Implement it: the defaults of design D2 and D7, and their lines in `EXAMPLE` with a comment.

## 2. The list and the protection of the list

- [x] 2.1 Write the failing tests `Only a signed-in owner reaches the documents page › The list needs a signed-in owner`, `The documents page lists the owner's boards and the boards shared with it › The server lists the boards of the caller only` and `Only a signed-in owner reaches the documents page › The root of the server opens the documents page` in new `crates/board-server/tests/documents.rs` (signed-in owners and joins through the helpers of `tests/common`; boards created by joining as owner, the co-owner added with `POST /board/b/owners`, the guest token from `PUT /board/a/links/guest`; the root asked on a server with a `web_root` holding an `index.html`, redirects not followed). Run `cargo test -p board-server --test documents`; expected failure: `GET /documents` answers the `index.html` fallback or 404/405 instead of 403 `forbidden`, then not the JSON lists; `/` answers 200 instead of 303 to `/documents`.
- [x] 2.2 Implement it: schema version 5 (design D1: columns `title` with default `''` and `deleted`; `save` writes `title`); `store.documents(caller, admin)` (design D2: `mine`, `shared`, `trash`, newest first); new `crates/board-server/src/documents.rs` with `GET /documents`, and `POST /documents` answering only the refusals of the session checks (a checked request answers 501 until 4.2, the next section); the redirect of a bare `/` when `web_root` is set (design D8); routes in `lib.rs`.

## 3. The titles of boards stored before

- [x] 3.1 Write the test `The documents page lists the owner's boards and the boards shared with it › A board stored before the title column is listed` (a version-4 database written with `rusqlite`: the schema of version 4 of `store.rs`, a board "a" with `owner = ''`, `PRAGMA user_version=4`; the server started on it, the admin signed in). It passes once section 2 is in (a guard of the migration, design D13).
- [x] 3.2 No implementation: the stored documents of version 4 hold no title to read (design D13).

## 4. Create

- [x] 4.1 Write the failing test `An owner creates a board from the documents page › The server creates a board of the caller` (the rows read with the `count` helper of `tests/common` or a `rusqlite` query; the join through the helpers). Run the file; expected failure: `POST /documents` answers 501 instead of 200 with a name.
- [x] 4.2 Implement it: the creation of design D4 in `POST /documents` (drawn name, empty folded document, caller at rank 0, one transaction, log `board-created`).

## 5. Rename

- [x] 5.1 Write the failing tests `An owner renames a board from the documents page › A rename reaches the participants of an open board`, `› A rename of a board nobody has open is stored` and `› A blank title is refused` (B joined to "a" reads its frames; A's `PUT /board/a/title` with its session, token and origin; the stored title read through `GET /documents`). Run the file; expected failure: `PUT /board/a/title` answers 404/405, B receives no patch with a `properties` operation titled "Target", and no 400 `bad-title`.
- [x] 5.2 Implement it: `PUT /board/{name}/title` (design D3: `owner_request`, trimmed 1 to `max_title_chars`, the patch through the loaded room under `hub.boards` then its lock, `validate`, `accept`, `broadcast` from `server`, `changed`; else load, `board_model::patch::apply`, save at `seq + 1`).

## 6. Duplicate

- [x] 6.1 Write the failing test `An owner duplicates a board › A duplicate beyond the quota is refused` (A's `quota_bytes = 1000` in the whitelist; B uploads an image of 2 000 bytes to its board with the helpers of `tests/media.rs`, moved to `tests/common` in this commit if needed; B adds A; A posts `/board/b/duplicate`). Run the file; expected failure: 404/405 instead of 400 `quota-exceeded`.
- [x] 6.2 Implement it: `POST /board/{name}/duplicate` with the title check and the quota check in one transaction (design D5); a request within the quota answers 501 until 6.4.
- [x] 6.3 Write the failing test `An owner duplicates a board › The server duplicates a board for the caller only` (owners and links read through `GET /board/{name}/owners` and the links route, or the database; the copy joined by A). Run the file; expected failure: the answer is 501 instead of 200 with a name.
- [x] 6.4 Implement it: the copy of design D5 (source from the room under its lock or the store, drawn name, the given title, the same seeds, `seq` 0, the caller alone at rank 0, the `document_media` rows, no link, in the quota transaction).

## 7. The trash

- [x] 7.1 Write the failing tests `Deleting a board puts it in the trash › A co-owner deletes a board` and `› A board in the trash closes and refuses its participants` (the guest joins with the token of `PUT /board/a/links/guest`). Run the file; expected failure: `DELETE /board/a` answers 405 instead of 204, `trash` of `GET /documents` stays empty, B and the guest receive no `in-trash`/`link-invalid` and stay connected.
- [x] 7.2 Implement it: `DELETE /board/{name}` (design D6: `deleted = now`; under `hub.boards` then the room lock, the dirty room written, owners `in-trash`, link participants `link-invalid`, all closed, the room removed from the map); `claim` answers `in-trash` and the link join `link-invalid` for a board in the trash; a board route on a board in the trash answers 400 `in-trash` (design D2); log `board-deleted`.

## 8. Restore

- [x] 8.1 Write the failing tests `The trash keeps a board for a configured time › The server restores a board` and `› A board outside the trash is not restored`. Run the file; expected failure: `POST /board/a/restore` answers 404/405 instead of 204, then instead of 400 `not-in-trash`.
- [x] 8.2 Implement it: `POST /board/{name}/restore` with `owner_request` (`deleted = NULL`, 400 `not-in-trash` outside the trash, log `board-restored`).

## 9. Delete forever

- [x] 9.1 Write the failing tests `The trash keeps a board for a configured time › A board outside the trash is not deleted forever` and `› The server deletes forever a board in the trash` (`media_gc_seconds = 1`; the database read with the `count` helper of `tests/common`). Run the file; expected failure: `DELETE /board/a/forever` answers 405 instead of 400 `not-in-trash` and instead of 204, and the rows of "a" are still there.
- [x] 9.2 Implement it: `store.remove_board(name)` (design D7: `documents`, `document_owners`, `links`, `document_media` in one transaction); `DELETE /board/{name}/forever` (400 `not-in-trash` outside the trash); log `board-removed` with reason `owner`.

## 10. The purge of the trash

- [x] 10.1 Write the failing test `The trash keeps a board for a configured time › The server empties the trash after its time` (`trash_seconds = 1`, `media_gc_seconds = 1`). Run the file; expected failure: the row of "a" is still in `documents` after 3 seconds.
- [x] 10.2 Implement it: the purge at the start of each `collect_unused` turn through `store.remove_board`, log `board-removed` with reason `trash` (design D7).

## 11. The pages of a board, and every board route checked

- [x] 11.1 Write the failing tests `Only a signed-in owner reaches the documents page › The routes of a board refuse an owner outside its list` and `› The routes of a board need the session, its token and the server's origin`, and a test `Each board of the documents page has a Share button › The server gives the pages of a board to its owners` (A's `GET /board/a/pages` gives the ids and names of its two pages). Run the file; expected failure: `GET /board/a/pages` answers 404/405 instead of 403 `forbidden` and instead of the pages (the other routes already refuse: those assertions pass at once, say so in the Red line).
- [x] 11.2 Implement it: `GET /board/{name}/pages` (`{"pages": [{id, name}]}` of the room under its lock or the stored document) with `owner_request`.

## 12. The page's calls

- [x] 12.1 Write the failing Vitest tests of `readDocuments`, `createBoard`, `renameBoard`, `duplicateBoard`, `deleteBoard`, `restoreBoard`, `deleteForever`, `readPages`, `documentsAddress` and `isDocumentsAddress` in `src/app/collab/documents.test.ts` (a fake `fetch`: method, address, `X-CSRF-Token`, `credentials: 'same-origin'`, JSON body; a refused answer gives its code), the test commit adding `documents.ts` whose functions return `null` (or `''`/`false`) without calling `fetch`. In the same commit the rules of design D11 in `src/layering.test.ts` (they pass at once on the current tree: say so in the Red line). Run `npm run test:unit -- src/app/collab/documents.test.ts`; expected failure: the fake `fetch` is never called.
- [x] 12.2 Implement it: `src/app/collab/documents.ts`.

## 13. Stop point of Part A

- [x] 13.1 Check that no route of design D2 answers 501 (`grep -n 501 crates/board-server/src/documents.rs` finds nothing).
- [x] 13.2 Run `npm run lint:rust`, `npm run test:core`, `npm run test:unit`, and `npx playwright test e2e/owner-auth.spec.ts e2e/guest-links.spec.ts e2e/co-owners.spec.ts --project=chromium`; all green.
- [x] 13.3 Stop point (no code): tick sections 1 to 13 (`docs:` commit). An apply that ends its window here leaves a coherent, tested server; Part B starts in the next window.

# Part B: the page

## 14. The address and the sign-in

- [x] 14.1 Write the failing e2e test `Only a signed-in owner reaches the documents page › A visitor without a session is asked to sign in`. Run `npx playwright test e2e/documents-page.spec.ts --project=chromium`; expected failure: `/documents` shows the board editor, not the buttons "Sign in with Google" and "Sign in with Microsoft".
- [x] 14.2 Implement it: `src/app/main.tsx` chooses `DocumentsPage` when `isDocumentsAddress` is true (design D8); new `src/app/documents/DocumentsPage.tsx` showing `SignInScreen` without a session.

## 15. The banner and the list

- [x] 15.1 Write the failing e2e tests `The documents page warns that the server keeps no backup › The banner is shown`, `The documents page lists the owner's boards and the boards shared with it › The owner sees its boards and the boards shared with it`, `› A board without a title is named Untitled board` and `› Pressing a board opens it` (boards made by joining and titled through the Properties dialog, or through `PUT …/title` from the helpers; 30 boards by joining in a loop for the banner; `page.clock.setFixedTime` for the date). Run the file; expected failure: no banner text, no list "My boards".
- [x] 15.2 Implement it: the sticky banner, the sections My boards and Shared with me with title or "Untitled board", the date (`Intl.DateTimeFormat` of the browser's language), the title as a link to `/?board=<name>`; English and French keys (design D10).

## 16. New board

- [x] 16.1 Write the failing e2e test `An owner creates a board from the documents page › New board opens an empty board of the owner`. Run the file; expected failure: no button "New board".
- [x] 16.2 Implement it: the New board button calling `createBoard` and opening `/?board=<name>`.

## 17. Rename

- [x] 17.1 Write the failing e2e test `An owner renames a board from the documents page › The owner renames a board` (the title in the Properties dialog read as `e2e/document-properties.spec.ts` does). Run the file; expected failure: no button "Rename" on "Plan".
- [x] 17.2 Implement it: Rename with its inline field (Enter or OK, Escape cancels), the list read again.

## 18. Duplicate

- [x] 18.1 Write the failing e2e test `An owner duplicates a board › Duplicate makes a copy of the owner's own` (the owners and links of the copy are proven by 6.3). Run the file; expected failure: no button "Duplicate".
- [x] 18.2 Implement it: the Duplicate button sending "Copy of <title>" through `duplicateBoard`, the list read again.

## 19. Delete, the trash, restore, delete forever

- [x] 19.1 Write the failing e2e test `Deleting a board puts it in the trash › Delete moves a board to the trash` (the confirmation accepted with `page.once('dialog')`). Run the file; expected failure: no button "Delete".
- [x] 19.2 Implement it: Delete with `confirm`, the Trash section listing `trash`.
- [x] 19.3 Write the failing e2e test `The trash keeps a board for a configured time › Restore brings a board back`. Run the file; expected failure: no button "Restore".
- [x] 19.4 Implement it: the Restore button calling `restoreBoard`, the list read again.
- [x] 19.5 Write the failing e2e test `› Delete forever removes a board` (the page only: the rows removed are proven by 9.1). Run the file; expected failure: no button "Delete forever".
- [x] 19.6 Implement it: the Delete forever button with its `confirm`, calling `deleteForever`.
- [x] 19.7 Write the failing e2e test `Deleting a board puts it in the trash › The page explains a board in the trash` (sockets counted with `page.on('websocket')`). Run the file; expected failure: the text "This board is in the trash. Restore it from My boards." is not shown (the page shows the reconnect banner and opens new sockets).
- [x] 19.8 Implement it: `in-trash` as a refusal that ends the connection in `collab/client.ts` (no reconnect), and its screen in `src/app/account/` (browser language).

## 20. Search

- [x] 20.1 Write the failing Vitest tests of `matches(title, query)` in `src/app/documents/search.test.ts` (case, accents, several words, blank query matches all), the test commit adding `search.ts` returning `false`. Run `npm run test:unit -- src/app/documents/search.test.ts`; expected failure: `matches('Plan', 'plan')` is false.
- [x] 20.2 Implement it: `search.ts` (design D8).
- [x] 20.3 Write the failing e2e test `The owner searches its boards by title › Search keeps the matching boards`. Run the file; expected failure: no field "Search boards".
- [x] 20.4 Implement it: the search field filtering every section with `matches`.

## 21. Share per board and the way back

- [x] 21.1 Write the failing e2e test `Each board of the documents page has a Share button › The Share button of a board opens its Share dialog` (clipboard with `recordCopies` of `e2e/helpers/links.ts`). Run the file; expected failure: no button "Share" on "Plan".
- [x] 21.2 Implement it: `ShareDialog` mounted as is (design D8) with `readPages`, the link and owner functions of the board, `currentPage` = the first page.
- [x] 21.3 Write the failing e2e test `An online board leads back to the documents page › My boards leaves the board for the documents page`. Run the file; expected failure: no entry "My boards" in the account menu.
- [x] 21.4 Implement it: the My boards link of `AccountMenu.tsx` (document language), its address given as a prop from `documentsAddress()` by the board's wiring (design D8, D11).

## 22. Undo

- [x] 22.1 Write the e2e test `Managing documents is not an undo step › Undo after a rename undoes the gesture before` (two pages of A in one context: the board and `/documents`). Run the file; expected: passes at once (the rename is a remote patch, design D9): commit as a guard and say so; a failure would be the title undone or the Post-it kept.
- [x] 22.2 Implement it only if 22.1 failed.

## 23. Both languages

- [x] 23.1 Write the failing tests `The documents page is named in both languages › The documents page is written in English`, `› The documents page is written in French`, `› An untitled board and a copy are named in both languages`, `› The screen of a board in the trash is written in both languages`, `› The My boards entry follows the language` in `e2e/documents-page.spec.ts` (Playwright `locale`), and `› The documents words are in both dictionaries` in `src/i18n/i18n.test.ts` (the `documents.*` keys listed). Run `npx playwright test e2e/documents-page.spec.ts --project=chromium -g "both languages"` and `npm run test:unit -- src/i18n`; expected failure: the French texts are missing (earlier tasks may have written English placeholders in `fr.ts`); those already right are committed as guards and the Red line says so.
- [x] 23.2 Implement it: the French texts of `src/i18n/fr.ts` (the banner exactly as the brief gives it).

## 24. Documentation and gate

- [x] 24.1 Write the decision record `docs/decisions/0114-documents-page.md` (design D1 to D12, the deferred thumbnails and folders with their reasons, the owner points: sign-in heading reused, images of the trash still counted, the copy's title made by the page) and its row in `docs/decisions/README.md`; a line in the deployment notes for `trash_seconds`.
- [x] 24.2 Run `npm run lint`, `npm run lint:rust`, `npm run typecheck`, `npm run test:core`, `npm run test:unit`, and the full `npm run test:e2e`; all green. Tick every task (`docs:` commit).

## 25. Review fixes

- [x] 25.1 Spec: the root redirects a browser (a request that accepts HTML) only, in line with sync-server "The root gives the page".
- [x] 25.2 Write the failing store test `The trash keeps a board for a configured time › A board restored before its removal is kept` (inline in `store.rs`: `remove_board` on a board not in the trash). Expected failure: the board's rows are removed.
- [x] 25.3 Implement it: `remove_board` removes only a board whose `deleted` is set, in its transaction.
- [x] 25.4 Write the failing server test `An owner renames a board from the documents page › A rename of a board never written is stored`. Expected failure: the title listed is empty.
- [x] 25.5 Implement it: the rename of a closed board with no stored document stores an empty document with the title.
