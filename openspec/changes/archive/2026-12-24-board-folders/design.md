# Design

## Context

The Documents page (spec `documents-page`, decision 0146 for its More menu, 0147 for its Templates card) lists "My boards" (boards whose owner list has the caller in first place, rank 0 in `document_owners`) and "Shared with me" (any other rank) as flat lists, ordered by last change. The board-server stores boards in `documents` (a row may be missing for a board joined but never written), owner lists in `document_owners (document, owner_id, rank)`, and a stored owner `documents.owner` that carries the images' quota and keeps the creator after its removal from the list (`Store::remove_owner`). An account deletion (`Store::forget_owner`) promotes the lowest remaining rank to rank 0 in one transaction. The sign-in reads the OpenID Connect claims in `signin.rs`; the database holds per owner an e-mail hash and a display name only (spec `owner-auth`). The page reaches the documents routes only through `src/app/collab/documents.ts` (`src/layering.test.ts`). The schema is at version 9.

## Goals / Non-Goals

**Goals:**
- Folders one level deep per owner, with a stable id, an undeletable default folder, and a Move to item, as the brief (#352) and its overnight decisions state.
- A board always resolves to exactly one folder of its creator, with no data migration of the boards themselves.
- No new path for personal data beyond the given name kept as the default folder's name, erased with the account.

**Non-Goals:**
- Nested folders, drag-and-drop, sharing a folder, folders for co-owners' own classification of shared boards, folders in the Trash, folders in the desktop app.
- Live refresh of another open Documents page when a folder changes (it shows the change at its next load, as for the other actions of the page).

## Decisions

### D1. The creator of a board

The creator is the owner at rank 0 of the board's list; a board stored before owner accounts (no list) has the admin as creator. A list always has a rank 0: `remove_owner`, when it removes the rank-0 owner, promotes the lowest remaining rank to 0 and deletes the board's `board_folders` row in the same transaction, exactly as `forget_owner` already does for an account deletion (the brief's rule "the first remaining owner, in the existing board-owner order"); `documents.owner` (the images' quota) is left as `remove_owner` writes it today. The migration to version 10 does the same promotion once for the lists already without a rank 0. Only the creator may move a board. Alternative rejected at review: keep a list without rank 0 and use the stored owner as creator; such a board would stay in a removed account's folder that nobody can move, and its co-owners would never see it under "My boards" (a usability trap).

### D2. Storage (schema version 10)

```sql
CREATE TABLE folders (
  id TEXT PRIMARY KEY,           -- 22 characters, drawn like board names
  owner_id INTEGER NOT NULL,
  name TEXT,                     -- NULL: a default folder never named (shown "Default folder")
  is_default INTEGER NOT NULL,
  created INTEGER NOT NULL
);
CREATE UNIQUE INDEX folders_default ON folders (owner_id) WHERE is_default = 1;
CREATE INDEX folders_owner ON folders (owner_id);
CREATE TABLE board_folders (document TEXT PRIMARY KEY, folder TEXT NOT NULL);
CREATE INDEX board_folders_folder ON board_folders (folder);
```

A board without a `board_folders` row is in the default folder of its creator (D1). Rows exist only for boards in a custom folder. Consequences: creation, a join of an unknown board, an import, New board from template and a duplicate write no row (they start in the caller's default folder by construction, and a duplicate never copies the row); moving to the default folder deletes the row; deleting a custom folder deletes its rows and the folder in one transaction (boards in the trash included, since the row does not depend on the trash); restore keeps the row; Delete forever, the trash purge and an account deletion that removes a board delete its row with the board. Alternative considered: a `folder` column on `documents`; rejected because a board may have no `documents` row yet (spec `documents-page`, "A rename of a board never written is stored").

The default folder of every owner is created with the owner, in the same transaction: in `owner_signed_in` for a new account and in `add_owner` for an account created by address. The migration to version 10, in one transaction, creates the tables, one default folder (name NULL) per existing `owners` row, and promotes the lowest rank to 0 in each list without a rank 0 (D1); no placement row is written, so every existing board is in its creator's default folder.

### D3. The given name

`signin.rs` reads the standard `given_name` claim (no new scope: Google gives it with `profile`; Microsoft gives it only with optional claims, so it is often absent). `owner_signed_in` takes it as `Option<&str>`, trimmed, blank as none, cut to `max_title_chars` characters, and, when it is some, runs `UPDATE folders SET name = ?2 WHERE owner_id = ?1 AND is_default = 1` in its transaction: the default folder follows the given name of the latest sign-in that gives one, and a sign-in without it (Microsoft) keeps the last one. The default folder is neither renamed nor deleted by the owner (brief: "named after their first name", "undeletable"), so no rename is ever overwritten. Decision 0111 asks for the least personal data: the claim is part of the `profile` scope already asked, it is a part of the display name already kept, the brief asks for it, and it is kept only as the folder's name. It is stored nowhere else and never logged. The fake provider `crates/board-oidc-fake` gains a `given_name` field on its form, in its claims and in `claims_supported` (tests only).

### D4. Routes (`crates/board-server/src/folders.rs`)

| Route | Body | Answer |
|---|---|---|
| `POST /folders` | `{"name": "..."}` | 200 `{"id"}`; 400 `bad-folder-name`, `too-many-folders` |
| `PUT /folders/{id}/name` | `{"name": "..."}` | 204; 400 `bad-folder-name`, `default-folder`; 404 `not-found` |
| `DELETE /folders/{id}` | none | 204; 400 `default-folder`; 404 `not-found` |
| `PUT /board/{name}/folder` | `{"folder": "<id>"}` | 204; 403 `forbidden`; 400 `in-trash`; 404 `not-found` |

Every 403 below carries the code `forbidden`. Each handler takes `axum::body::Body` (never the `Json` or `Bytes` extractor, which would read the body before the checks), first runs `documents::caller(&hub, &headers, true)` (session, `X-CSRF-Token`, the server's `Origin`; else 403), then reads its body with `axum::body::to_bytes` capped at `max_title_chars * 6 + 64` bytes as `personal.rs` `title_of` does (a body over the cap or not the expected JSON: 400 `bad-folder-name`, or for the move 404 `not-found`), then the store in one transaction. The order of the move checks: the caller is an owner of the board (`owner_request`, else 403) and its creator (else 403), as the other board routes; the board is not in the trash (else 400 `in-trash`); the folder is the caller's (else 404 `not-found`). A folder id of another owner and an unknown id get the same 404 `not-found` with the same body, as `/templates/{id}` answers for another owner's template (`personal.rs` `not_found`). The folder count, default included, is checked in the creation transaction against `max_folders_per_owner`.

`GET /documents` adds `folders: [{id, name, default}]` (the caller's, `name` null for a default folder never named), a `folder` id on each board under `mine`, and on each board under `shared` a `folder: {id, name, default}` and `creator` (the creator's display name). The trash entries are unchanged. The order of folders and groups is the page's (D6); the server gives folders by creation time.

### D5. Account deletion

In the transaction of `forget_owner`, after the promotion of the new rank 0: delete the `board_folders` rows whose folder belongs to the account (those boards go to the default folder of their new creator, D1), then the account's folders. Boards removed with the account lose their rows with them. No row then names a folder of the account.

### D6. The page

- `src/app/collab/documents.ts`: `readDocuments` parses the new fields; `createFolder`, `renameFolder`, `deleteFolder`, `moveBoard`; the layering test names `/folders` in this module only.
- `src/app/documents/folders.ts` (pure, Vitest): `myFolders(listing, query)` and `sharedGroups(listing, query)` give the groups in order (default first, then by name with `localeCompare(…, {sensitivity: 'base'})`, then id; shared groups by folder name, then creator name, then id), each with its boards (last change first) after the search of `search.ts`, hiding groups without a match while the query is not blank; `folderLabel(folder, words)` gives the name or the localized "Default folder".
- `FolderGroup.tsx` (heading `h3` with the name, the creator's name in the muted colour under "Shared with me", the More menu of a custom folder, the rows or "No boards in this folder."), `FolderNameDialog.tsx` (New folder and Rename folder, one component), `DeleteFolderDialog.tsx`, `MoveToDialog.tsx`.
- `rowMenu.ts` gains the item `move` in the first group, after Download, for rows of "My boards" only (`rowMenuGroups({ move: boolean })`; decision 0146 left room for it), and `folderMenuGroups()` (Rename; Delete flagged `danger`). `MoreMenu.tsx` is unchanged: no submenu level. Move to opens `MoveToDialog.tsx`, a `<form>` holding one native radio group (the browser gives Up/Down with wrap and Enter submits), so no new keyboard model is written. The existing keyboard scenarios (Down twice reaches Share, End reaches Delete) keep their meaning.
- Every action reloads the listing after the server answers, as the other actions of the page do.
- Texts in `src/i18n/en.ts` and `fr.ts`; the folder heading uses the heading token colour, the menus and dialogs the existing tokens (`server-theme`), so a server theme applies without new tokens.

### HostAdapter

Nothing goes through the HostAdapter: folders exist only on the online Documents page; the desktop app has no Documents page.

## Security

- **Who may do what.** Every new route needs the owner session, its `X-CSRF-Token` and the server's `Origin` (403 `forbidden` before any body read or lookup). A folder is reachable only by its `owner_id`; another owner's folder answers exactly as an unknown id (404 `not-found`, as `/templates`), so ids cannot be probed. A board moves only by its rank-0 owner and only into the caller's own folders; co-owners read the creator's folder name and display name in `GET /documents` (they already see the creator's name in the Share dialog), never the creator's other folders. Guests, readers and address roles reach no folder route. Folder state is never sent to a room.
- **Limits in the TOML configuration.** `max_folders_per_owner` (default 100, refused at 0 at start, documented in `board-server.example.toml` and, commented out, in `deploy/board-server.toml`, so the "every field documented" checks cover it); names bounded by the existing `max_title_chars`; JSON bodies under axum's default limit. Rows per owner are thus bounded (100 folders, at most one placement row per board).
- **Validation.** Names trimmed and checked for 1 to `max_title_chars` characters; ids are opaque strings compared in SQL parameters, never interpolated. The page renders names as text (React), never as HTML.
- **Logs without content.** `folder-created`, `folder-renamed`, `folder-deleted` (with the number of boards returned) and `board-moved` carry folder ids, board names and counts only, never a folder name, a given name, an owner name or an owner id; a server test asserts it.
- **Personal data.** The given name is a new claim read at sign-in (no new scope) and kept only as the default folder's name; it is erased with the account (D5, folders deleted in the transaction of `forget_owner`) and named on the privacy page.
- **Migration.** Version 10 runs in one transaction like the earlier versions; it adds tables and rows and changes only the ranks of lists without a rank 0 (D1).
- **Concurrency.** Every folder write is one SQLite transaction under the store's mutex: a move into a folder being deleted either lands before (and is then returned to the default folder) or is refused with 404 `not-found`.

## Risks / Trade-offs

- [Given name missing at Microsoft] → the localized "Default folder" label; a later Google sign-in names it.
- [Removing the creator now promotes the next owner (D1)] → a co-owner who removed the creator finds the board under "My boards"; `e2e/co-owners.spec.ts` and `crates/board-server/tests/owners.rs` are rerun.
- [Another open Documents page shows a stale folder until it reloads] → same as the other actions of the page.
- [Two folders with the same name] → allowed by the brief; the shared groups carry the creator's name to tell them apart.

## Migration Plan

Schema version 10 adds two tables and one default folder per existing owner, in one transaction; no board row changes. An older server image opening a version 10 database ignores the new tables (boards then show without folders); no rollback of the schema.

## Owner flags

Choices made beyond the brief, to confirm or overturn at review:

1. **Creator = rank-0 owner; removing the creator promotes the next owner** (review fix): the rule of the brief for account deletion ("first remaining owner, in the existing board-owner order") is applied to the removal of the creator too, and once by the migration, so no board stays in a removed creator's folder that nobody can move (D1). This modifies `sharing`, "An owner removes an owner".
2. **No placement row = default folder** (D2); default folders created with the owner and by the migration.
3. **Given name from the OIDC `given_name` claim** (brief), within the `profile` scope already asked; the latest sign-in that gives one names the default folder; the fallback label is shown localized, not stored (D3). Checked against decision 0111: no new scope, a part of the display name already kept, kept only as the folder name, erased with the account.
4. **The default folder is neither renamed nor deleted** (review cut): it has no More menu; its name follows the given name. Cuts the rename guard and two scenarios.
5. **Order**: default folder first, then by name; Shared with me groups by folder name then creator name; boards by last change inside a folder.
6. **Shared groups show the creator's display name** beside the folder name, to tell apart identical names.
7. **Move to opens a dialog with a radio list** (review cut), not a submenu: native keyboard, no second menu level in `MoreMenu.tsx`, no keyboard model to write; the item sits after Download.
8. **One naming dialog for New folder and Rename folder** (review cut), not an inline rename on the heading.
9. **Empty folders show "No boards in this folder."**; during a search folders without a match are hidden.
10. **Another owner's or an unknown folder answers 404 `not-found`** (review fix), as `/templates`; a board the caller may not move answers 403 `forbidden`, as the other board routes.
11. **Cap `max_folders_per_owner` = 100, default folder included**; names bounded by `max_title_chars`.
12. **Moving does not change the date of the board.**
13. **Trash stays flat**; restore returns to the folder; deleting a folder also returns its trashed boards to the default folder.
14. **The account deletion dialog now says "your folders"**, and the privacy page names folders and the given name.
15. **Removing a co-owner other than the creator changes no folder**; removing the creator or deleting its account moves a surviving board to the new first owner's default folder.
16. **French words**: Nouveau dossier, Renommer le dossier, Nom du dossier, Dossier par défaut, Aucun tableau dans ce dossier., Déplacer vers, Déplacer, Supprimer ce dossier ?.
17. **Codes**: `bad-folder-name`, `too-many-folders`, `default-folder`, `not-found`.
18. **Three parts** (review): server; folders on the page; Move to, account and privacy texts, screens and docs; each with its gate.

## Open Questions

None blocking.

## Apply notes

- Images: the account that carries a board's images is now the stored owner (`documents.owner`) first, then the rank-0 owner, so that the promotion of D1 keeps the images of a removed creator on its account (the existing test `every_owner_has_the_same_rights_a_removed_creator_still_carries_the_boards_images` failed otherwise; fixed in the Green commit of 5.6).
- `MoreMenu.tsx` gained one optional prop, its accessible name, for the folder menus ("More actions for folder <name>"); no submenu level, as D6 says.
- Task 10.3 needed no code: every scenario of 10.2 already passed after sections 7 to 9 and was committed as a guard.
- The MODIFIED scenario "Delete is set apart at the end of a board row" (`e2e/themed-documents-page.spec.ts`) is listed in 10.2, not in 9.3: its former text failed from the Green commit of 9.4 to its guard commit in 10.2.
- Two more tests of the files of 10.5 read the MODIFIED texts ("Cancel keeps the account", the count of the How long items of the privacy page); they got a test commit of their own before the Green commit of 10.5, as did the words of `src/i18n/i18n.test.ts`.

