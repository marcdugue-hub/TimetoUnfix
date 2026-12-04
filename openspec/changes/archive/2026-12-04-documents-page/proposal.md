# Proposal

## Why

A signed-in owner of the online server (decisions 0111 to 0113) has no home: it reaches a board only by typing its address, cannot see the boards it owns or the boards shared with it, and cannot delete a board (the last owner of a board cannot be removed, decision 0113 points to this change). Issue #249 gives the owner's decisions for that home.

## What Changes

- A **documents page** at `/documents` of the online server, for signed-in owners only (a visitor without a session gets the sign-in screen; the server refuses every route of the page without a session). The bare root `/` of the server sends to it.
- A **banner** always visible at the top: "This server has no backup policy. Remember to export your important boards locally." (French text of the brief).
- **My boards** (the owner holds rank 0 of `document_owners`, or the admin for a board made before owner accounts) and **Shared with me** (any other rank), each board with its title and the date of its last change, newest first.
- **New board** (the server draws the name, the caller first owner), **Rename** (the document's own title, also sent to the participants of an open board), **Duplicate** (a copy owned by the caller alone, same pages and shapes, no link, within the caller's image quota), **Delete** (to the **trash**, any owner may do it).
- **Trash**: restore, delete forever; the server empties it after `trash_seconds` (configuration, default 30 days). A board in the trash cannot be joined: an owner gets `in-trash` (explained), a link participant `link-invalid`, and the participants of an open board are closed.
- **Search** by title on the page.
- The **Share** button of `guest-links` on each board, opening the same Share dialog.
- A **My boards** entry in the account menu of an online board, back to the documents page.
- Every right is checked by the server; managing documents is not an undo step of any board.

Deferred (the brief is larger than one apply run of about 1 h 45; each deferred item is a change of its own, listed in design.md):

- **Thumbnails** generated in the browser: a render to a small image when a board is closed or saved, a new upload route with its size limit and quota, storage and serving under the content security policy. It is the largest item and independent of the list; the list shows the title and date only for now.
- **Folders, one level** (create, rename, delete with documents back to the root, move a document): a table, four routes and their page; nothing of this change depends on them.

## Capabilities

### New Capabilities

- `documents-page`: the home of a signed-in owner on the online server: its boards and the boards shared with it, create, rename, duplicate, delete to a trash kept for a configured time, restore and delete forever, search, the Share dialog per board, the backup banner, and the server routes behind them with their checks.

### Modified Capabilities

- `i18n`: the documents page, its banner, its confirmations, the screen of a board in the trash and the My boards entry are named in both languages.

## Impact

- `crates/board-server`: schema version 5 of `board-server.sqlite` (`documents.title`, `documents.deleted`), new module `documents.rs` (routes `GET`/`POST /documents`, `PUT /board/{name}/title`, `POST /board/{name}/duplicate`, `DELETE /board/{name}`, `POST /board/{name}/restore`, `DELETE /board/{name}/forever`, `GET /board/{name}/pages`), the join refusal `in-trash`, the purge of the trash beside the collection of unused images, the redirect of `/`, configuration fields `trash_seconds` and `max_title_chars`. No new crate, no new dependency.
- Page: new `src/app/documents/` (screens, no network), new `src/app/collab/documents.ts` (the only caller of these routes), `src/app/main.tsx` or `BoardPage.tsx` choose the documents page on `/documents`, the account menu gains My boards, the client handles `in-trash`; English and French dictionaries; `src/layering.test.ts` rules.
- The desktop app and local `.ttufx` files are untouched; no `HostAdapter` function is added.
