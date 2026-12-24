# 0149 - Folders of the boards on the documents page

**Status**: Proposed (decisions of issue #352, 2026-12-24; change `board-folders`).

## Context

The documents page of an online server listed "My boards" and "Shared with me" as flat lists ordered by last change (decisions 0146, 0147). Issue #352 asks for folders one level deep per owner: a default folder named after the owner's first name that cannot be deleted, folders of one's own, a Move to action, and co-owners who see a shared board in its creator's classification. The batch decisions add: no nesting, no drag-and-drop, no folder shared as such, the Trash stays flat, folders exist only online.

## Decision

- **Creator** (D1): the creator of a board is the owner at rank 0 of its list (the admin for a board stored before owner accounts). A list always has a rank 0: removing the rank-0 owner promotes the lowest remaining rank in the same transaction, as an account deletion already did, and the migration does it once for the lists already without one. Only the creator moves a board.
- **Storage** (D2, schema version 10): `folders (id, owner_id, name, is_default, created)` with one default folder per owner (a unique partial index), and `board_folders (document, folder)` holding a row only for a board in a custom folder: no row is the creator's default folder. New, joined, imported, duplicated boards and boards made from a template start in the caller's default folder by construction; a move to the default folder deletes the row; deleting a folder deletes its rows (boards in the trash included) and the folder in one transaction; Delete forever, the trash purge and an account deletion delete the rows of the boards they remove. The default folder is created with the owner (`owner_signed_in`, `add_owner`) and by the migration for every existing owner.
- **Given name** (D3): `signin.rs` reads the standard `given_name` claim (no new scope), trimmed, blank as none, cut to `max_title_chars`; the latest sign-in that gives one names the default folder; without one the page shows the localized "Default folder". It is kept nowhere else and never logged. The default folder is neither renamed nor deleted (400 `default-folder`).
- **Routes** (D4): `POST /folders`, `PUT /folders/{id}/name`, `DELETE /folders/{id}` and `PUT /board/{name}/folder`, each behind the owner session, its `X-CSRF-Token` and the server's `Origin` (403 `forbidden` before any body read), bodies capped and read after that check; names of 1 to `max_title_chars` characters (400 `bad-folder-name`); another owner's folder answers exactly as an unknown id (404 `not-found`); a board moves only by its creator (403 `forbidden`), not from the trash (400 `in-trash`), only into the caller's folders. `GET /documents` adds the caller's `folders`, a `folder` id on each of its boards, and on each shared board its `folder` and its `creator` display name.
- **Limits and logs**: `max_folders_per_owner` (default 100, the default folder included, 0 refused at start; 400 `too-many-folders`). The events `folder-created`, `folder-renamed`, `folder-deleted` (with the number of boards returned) and `board-moved` carry ids and counts, never a name.
- **Account deletion** (D5): in the transaction of `forget_owner`, the placement rows in the account's folders and the account's folders are deleted; the boards left to others go to their new creator's default folder.
- **Page** (D6): `src/app/collab/documents.ts` alone calls the folder routes (`src/layering.test.ts`); `src/app/documents/folders.ts` orders the folders (default first, then by name ignoring case and accents, then id) and the shared groups (folder name, creator name, id), boards last changed first, hiding groups without a match while searching. My boards shows each folder as a group headed by its name with its rows or "No boards in this folder.", New folder after New board from template (one dialog for New folder and Rename folder), a More menu on each custom folder (Rename; Delete, confirmed, in the danger colour) and Move to after Download in the More menu of a board row, a dialog holding one native radio group. Shared with me groups the boards by the creator's folder followed by the creator's name in the muted colour, with no folder action. The Trash stays a flat list. The dialog of Delete my account and the privacy page name the folders and the given name.

## Security

- Every new route needs the owner session, its token and the server's origin before any body read or lookup; folder ids are opaque strings in SQL parameters; another owner's folder cannot be told from an unknown one; co-owners read only the creator's folder name and display name of a board they own.
- Rows per owner are bounded by `max_folders_per_owner` and one placement row per board; names by `max_title_chars`.
- Folder state is never sent to a room: a move or a folder change is no undo step of any board.
- The given name is kept only as the default folder's name and erased with the account.

## Owner flags as applied

The 18 owner flags of the design were applied as written; the four marked choices (a removed creator falls back to the next owner, the given name names the default folder, the default folder is not renamed, Move to as a dialog) were accepted by the coordinator.

## Choices made at apply

- The account that carries a board's images is the stored owner (`documents.owner`) first, then the rank-0 owner: the promotion of D1 must not move the images of a removed creator to the next owner (`every_owner_has_the_same_rights_a_removed_creator_still_carries_the_boards_images`).
- `MoreMenu.tsx` takes an optional accessible name, so that a folder's menu is named "More actions for folder <name>"; it has no other change and no submenu level.
- The focus returns to the More button of a moved row once the listing is drawn again in its new folder.

## Consequences

- Another open documents page shows a folder change at its next load, as for the other actions of the page.
- An older server image opening a version 10 database ignores the new tables; boards then show without folders.
- A Microsoft sign-in rarely gives `given_name`: its owners see "Default folder" until a sign-in names it.
