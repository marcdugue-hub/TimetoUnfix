## Why

The Documents page of the online server lists every board of an owner in one flat list (spec `documents-page`); facilitators who run many workshops lose their boards in it (issue #352, epic #343). Folders one level deep give each owner a simple order, without changing who owns or shares a board. The page now has a More menu per row (#333, decision 0146) and a Templates card (#349): this change builds on both.

## What Changes

- **Folders of an owner, one level deep, with a stable identity**: each owner has folders, each with a server-drawn id and a name; two folders with the same name stay two folders. A board belongs to exactly one folder of its creator (the first owner of its list, as "My boards" already defines it); a list always keeps a first owner: removing the creator promotes the remaining owner placed first, as an account deletion already does.
- **An undeletable default folder per owner**, named from the provider's given name when the sign-in gives one (the latest that gives one), else shown with the localized label "Default folder" / "Dossier par défaut"; the owner neither renames nor deletes it.
- **Placement rules**: new boards, joined unknown boards, imported boards, boards made from a template and duplicated boards start in the caller's default folder; existing boards are in their creator's default folder after the migration; deleting a custom folder returns its boards (in the trash too) to the same creator's default folder; a restored board comes back to its folder; when an account deletion leaves a board with surviving owners, the board goes to the default folder of the first remaining owner, in the board-owner order. Membership, contents, links and title of the board never change with its folder.
- **Folder management on the Documents page**: "My boards" shows the creator's folders as groups (default first, then by name), each custom folder with a More menu (Rename, through the naming dialog; Delete, with a confirmation); a secondary button **New folder** opens the naming dialog. No drag-and-drop.
- **Move to**: the More menu of a board under "My boards" gains **Move to**, opening a small dialog that lists the creator's folders as radio buttons (the current one checked). Boards under "Shared with me" have no Move to.
- **Shared with me** keeps its own card and groups the boards by their creator's folder, each group headed by the folder name and the creator's display name; co-owners read this classification and cannot change it. Sharing never copies nor moves a board; a guest or reader link never adds a board to the signed-in Documents list.
- **Search and ordering preserved**: within a folder, the most recently changed board first; while the search field is not blank, folders without a matching board are hidden. Existing row actions (Rename, Duplicate, Share, Versions, Download, Delete) and the Trash (a flat list) are unchanged.
- **Security (server)**: new routes `POST /folders`, `PUT /folders/{id}/name`, `DELETE /folders/{id}`, `PUT /board/{name}/folder`, each behind the session, its `X-CSRF-Token` and the server's `Origin`, checked before the body is read; only the creator moves its board and only into its own folders; another owner's folder answers like an unknown one, 404 `not-found` as `/templates`; a cap `max_folders_per_owner` in the TOML configuration; folder names bounded by `max_title_chars` and never logged.
- **Account deletion and privacy**: deleting an account erases its folders; the deletion dialog and the privacy page name the folders and the given name kept as the default folder's name.
- **Not undo steps**: creating, renaming and deleting a folder and moving a board touch no board history (like the other gestures of the Documents page).
- All new texts in English and French; the folder groups, menus and dialogs wear the server theme.

## Capabilities

### New Capabilities

None: folders are a part of the Documents page.

### Modified Capabilities

- `documents-page`: folders, the default folder, placement rules, folder management, Move to, the grouping of "My boards" and "Shared with me", the migration, the trash and the account deletion (ADDED); the list and its order, the More menu items, the button set and danger colours, the French words, the names of the row actions, the undo rule, the account deletion dialog and the board left by a deleted account (MODIFIED).
- `sharing`: sharing a board neither copies nor moves it, and a link does not list a board on the Documents page (ADDED); removing the creator promotes the next owner and returns the board to its default folder (MODIFIED "An owner removes an owner").
- `owner-auth`: the given name read at sign-in for the default folder (MODIFIED "The server keeps the least personal data") and the folders erased with the account (MODIFIED "An owner deletes its account").
- `privacy`: the privacy page names the folders (MODIFIED "The privacy page tells what the server keeps").

## Impact

- Server: `crates/board-server/src/config.rs` (`max_folders_per_owner`), `store.rs` (schema version 10: tables `folders` and `board_folders`, placement on creation, import, duplicate, folder deletion, account deletion), a new `crates/board-server/src/folders.rs` (routes), `documents.rs` (the listing), `owners.rs` and `store.rs` `remove_owner` (the promotion), `signin.rs` (the `given_name` claim), `lib.rs` (routes), `board-server.example.toml`, `deploy/board-server.toml`; tests `crates/board-server/tests/folders.rs`, `config.rs`, `account.rs`. The fake provider `crates/board-oidc-fake` gives a `given_name` claim on demand (tests only).
- Page: `src/app/collab/documents.ts` (folder calls, still the only module naming the documents routes), `src/app/documents/` (folder groups, folder More menu, the folder naming, Delete folder and Move to dialogs, the item Move to in `rowMenu.ts`), `src/i18n/`, the privacy page `src/app/account/PrivacyPage.tsx`.
- Tests: Vitest for the client calls, the folder ordering and grouping and the menu items; e2e `e2e/board-folders.spec.ts` (new) and updates of `e2e/documents-row-more-menu.spec.ts`, `e2e/themed-documents-page.spec.ts`, `e2e/account-deletion.spec.ts`, `e2e/privacy.spec.ts`, `e2e/co-owners.spec.ts`; `crates/board-server/tests/owners.rs` (the promotion); review screens in `e2e/screens/`.
- Docs: decision `docs/decisions/0149-board-folders.md`, README (the new cap).
- No HostAdapter function, no desktop change: folders exist only on the online Documents page.
