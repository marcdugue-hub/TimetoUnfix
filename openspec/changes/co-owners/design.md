# Design

## Context

See proposal.md (Why). Current state, observed in the code after `owner-auth` (decision 0111) and `guest-links` (decision 0112):

- `crates/board-server/src/store.rs`, schema version 4: `owners (id, email_hash UNIQUE, name NOT NULL, created)`, `identities`, `sessions`, `document_owners (document, owner_id, rank, PRIMARY KEY (document, owner_id))`, `links`. `claim` creates an unknown document with its opener at rank 0 and lets in any owner of the list; a document without a list (stored before owner accounts, `documents.owner = ''`) belongs to the admin entry of the whitelist. `is_owner` answers the same question without creating. `save` copies the rank-0 owner into `documents.owner` once; `put_media` counts an image against the rank-0 owner, else `documents.owner`, else the admin.
- `owner_signed_in` finds the account by address hash and creates it with the provider's name at the first sign-in; a known account keeps its name.
- `whitelist.rs`: `email_hash(salt, email)` (HMAC-SHA256 of the trimmed, lowercased address), `Whitelist::holds(hash)`, `Whitelist::admin()`.
- `links.rs`: `owner_request(hub, headers, board, origin_required)` (session, `X-CSRF-Token`, `Origin`, `is_owner`), `answer` with `Cache-Control: no-store`. `room.rs`: `Participant` holds `account` (the display name), `link`, `name`; no owner id.
- The page: `src/app/share/ShareDialog.tsx` is network-free and receives `read`, `set`, `regenerate`, `copy` from `BoardPage.tsx`; `src/app/collab/links.ts` is the only caller of `/links` (layering test). `client.ts` ends the connection on `not-owner` whenever it comes (line `message.t === 'error' && isOwnerRefusal`), and `BoardPage` shows the screen of a board of another owner.
- No documents page yet (#249): the "Shared with me" section of the brief is part of #249.

## Goals / Non-Goals

**Goals:**
- An owner adds a whitelisted owner by e-mail and removes any owner; all owners have the same rights; every check on the server.
- No address in clear in the database or the logs; the creator's quota carries the board.

**Non-Goals:**
- The "Shared with me" section and deleting a document: documents page (#249). It reads `document_owners`: rank 0 is the creator ("My boards"), any other rank is "Shared with me"; its delete route SHALL check `is_owner`, so every owner may delete (constraint written in the decision record).
- Roles between owners (editor, viewer): the owner decided there is none.
- Notifying the added owner (e-mail): the server sends no mail.
- The desktop app: no online document, no owner. No `HostAdapter` function is added.

## Decisions

### D1. An owner is added by the hash of its address

`POST /board/{name}/owners` with `{"email": "…"}`: the server computes `email_hash(salt, email)` and refuses with 400 `not-whitelisted` when `whitelist.holds` is false (an empty or malformed address included: it is simply not on the list). Otherwise `store.add_owner(board, hash, admin)`:

1. finds the account of that hash, or creates it with an empty name (`INSERT OR IGNORE INTO owners (email_hash, name, created) VALUES (?1, '', now)`), so that an address that never signed in can be added;
2. when the document has no list yet (a board made before owner accounts, design D6 of `owner-auth`), first writes its current owner, the admin entry's account (created the same way from `whitelist.admin()` when it never signed in), at rank 0, so that the admin keeps the board;
3. appends the account at rank `MAX(rank) + 1` unless it is already in the list (adding twice changes nothing, 200).

`add_owner` takes the caller's account id and, in the same transaction, checks that the caller is still in the list (or, for a board without a list, is the admin): otherwise it changes nothing and the route answers 403 `forbidden`. The route's `owner_request` check runs before, in another lock, so an owner removed between the two cannot act (D2).

The address itself is never stored nor logged; the answer is the owner list (D3). `owner_signed_in` gives an account whose name is empty the provider's name (or `Owner`) at its first sign-in, so the rule of `owner-auth` ("taken from the provider at its first sign-in") still holds for an added owner.

Rejected: a table of pending invitations by hash resolved at sign-in. The account row is the same data (a salted hash), with one code path for joins and quotas.

Known trade-off: an owner can learn whether an address is on the whitelist (200 or `not-whitelisted`). Owners are the people the admin listed; the brief asks for that message.

### D2. Removing an owner

`DELETE /board/{name}/owners/{id}`: `id` is the account id given by the list (D3). `store.remove_owner(document, caller, id)` does every check and the delete in one SQLite transaction under the connection's lock: 403 `forbidden` when the caller is no longer in the list, 404 `no-owner` when `id` is not in the list of the board, 400 `last-owner` when it is the only owner; otherwise the row is deleted (ranks are not renumbered: rank 0 stays the creator while it is listed). Any owner may remove any owner, the creator and itself included (brief: equal rights). Because the count and the delete happen in one transaction and the caller is re-checked in it, two owners who remove each other at once leave exactly one owner: the second request finds its caller gone (403) or the list at one owner (400 `last-owner`).

Then, after the delete is committed, the route takes `hub.boards` and then the room's lock (the order of `join`) when the room is loaded, and every participant whose `owner` (new field of `Participant`: the account id of a signed-in owner, `None` otherwise) is the removed id receives the error `not-owner` and is removed (its queue closes, as `link-revoked` does). `join` holds `hub.boards` from its `claim` until the participant is in the room, so a join whose `claim` read the old list is already in the room when the removal closes it, and a later join reads the new list: no join of the removed owner slips through. Removing the participant also drops its upload key, so its uploads get 403 `forbidden` at once (`media::authorised` reads the room); its link requests get 403 because `is_owner` reads the list on every request. Its later joins get `not-owner` through `claim`. Its sessions stay valid for its other boards.

A board left with a list cannot be emptied, so `claim` never falls back to `documents.owner` for a board made after `owner-auth`.

### D3. Routes

| Route | Method | Answer |
| --- | --- | --- |
| `/board/{name}/owners` | GET | `{"owners": [{"id": n, "name": "…" \| null, "creator": bool, "you": bool}]}` in rank order |
| `/board/{name}/owners` | POST | body `{"email": "…"}`; adds (D1); answers the list |
| `/board/{name}/owners/{id}` | DELETE | removes (D2); answers the list |

All three need a signed-in owner of the board, its `X-CSRF-Token`, and the server's `Origin` (POST and DELETE always; GET only when one is sent), exactly the check of the link routes: `owner_request` moves from `links.rs` to `session.rs` (refactor task) and both modules use it. Otherwise 403 `forbidden`, changing nothing; a board that is not stored is `forbidden` too. `name` is `null` for an account that never signed in; `creator` is true for the account of `documents.owner` (the account the quota counts, D4); `you` for the caller. Answers carry `Cache-Control: no-store`. A body that is not `{"email": string}` is 400 `bad-request`.

Logs: events `owner-added` and `owner-removed` with the board only (no address, no hash, no id).

The page calls them from a new module `src/app/collab/owners.ts` only (`readOwners`, `addOwner`, `removeOwner`, taking `fetch` and the CSRF token like `links.ts`; a refused answer gives its code); `src/layering.test.ts` gains "names `/owners` in `src/app/collab/` only".

### D4. The creator's quota

No change in `put_media`: it counts against the rank-0 account, else `documents.owner` (the creator, written by `save` at the first snapshot). An image uploaded by a co-owner counts against the creator. After the creator is removed, rank 0 is gone and `documents.owner` must still name the creator: the board keeps counting against it (literal reading of the brief: "Storage counts against the creator's quota", kept by the coordinator and flagged to the owner). Gap closed by this change: `save` writes `documents.owner` only at the first snapshot (`snapshot_seconds` after the first change), so a creator removed before it would leave the owner empty and move the board's images to the admin. `remove_owner`, when the removed account holds rank 0, first records it in `documents.owner` in the same transaction: an `UPDATE … WHERE owner = ''` on a stored document, or, for a document not stored yet, the empty document stored at seq 0 with that owner (as `board-server link` stores an unknown board; the room's next snapshot, seq ≥ 0, replaces its content and keeps the owner). Owner point: the alternative is to move the board to the first remaining owner; account deletion (#251) will have to decide what happens to the boards of a deleted creator.

The `creator` flag of the list (D3) is the account of `documents.owner`, or the rank-0 account when the document was not saved yet.

### D5. The page

- `ShareDialog.tsx` gains a section "Owners" under the links, fed by three new props `readOwners`, `addOwner`, `removeOwner` (functions from `BoardPage`; the dialog stays without network, so #249 mounts it as is). The list shows each owner by name, "(you)" after the viewer, "Not signed in yet" for a `null` name; one Remove button per owner (accessible name "Remove <name>", or "Remove" with the "Not signed in yet" text), disabled when the list holds one owner; Remove asks "Remove this owner from the board?" with Confirm and Cancel (the confirmation of New link). An e-mail field "Owner's e-mail address" (type `email`, but the check is the server's) and an Add button, disabled while the field is blank; Add sends the address, empties the field and shows the new list, or shows "This address is not on the list of owners of this server." and keeps the field.
- After removing itself, the page needs nothing new: the server's `not-owner` frame ends the connection and `BoardPage` shows the screen of a board of another owner (and closes the dialog with the board).
- The section uses the document's language, like the rest of the dialog.

### D6. Undo

Owners are a setting of the server, not of the document: no gesture of the section goes through the gateway, so none is a step of the history. One e2e test (`Managing owners is not an undo step › Undo after adding an owner undoes the gesture before`) checks undo and redo around an add.

### D7. Tests

- Server scenarios (THEN about statuses, rows, frames, logs) in `cargo test -p board-server --test owners` (new `crates/board-server/tests/owners.rs`), reusing `tests/common` (`signed_in`, `sign_in`, the fake provider, `count`, `data_files`, `holds`); new helpers `add_owner`, `remove_owner`, `read_owners` in `tests/common/links.rs` beside `set_link`. The quota scenario reuses the upload helpers of `tests/media.rs` (moved to `tests/common` if needed, in the test commit).
- Page scenarios in Playwright, `e2e/co-owners.spec.ts`: a server of its own with the fake provider and two whitelisted addresses (`startSignedIn(fake, [A, B])`), A and B in separate browser contexts; new helpers in `e2e/helpers/owners.ts` (open the owners section, add an address, remove an owner).
- Tests written before a route exists call it and assert the status (405 or 404 today), so every Red is an assertion; the Vitest test of `owners.ts` comes with a stub module whose functions return `null` without calling `fetch`. The refusals (403 `forbidden`) and the log check are written with the first routes' tests, so they fail before the routes exist instead of passing at once as guards of code written without a test.
- The race of two owners removing each other is tested by sending both `DELETE` at once (`tokio::join!`); the single-transaction design (D2) makes the outcome deterministic whatever the order.
- The quota scenario after the creator's removal uses a long `snapshot_seconds` and an admin entry that is neither A nor B, so it fails before D4's gap is closed (the upload would count against the admin).
- Test addresses use `example.test` only (no real address in the repository).
- Choices made during apply: the e2e server of a worker serves several tests, so its whitelist holds Ada and one `newcomer-N@example.test` address per test that must add an address that never signed in; the rows of the owners section show the name in an element of its own (`data-testid="owner-name"`), since each row also holds its Remove button; until task 8.2, `fr.ts` held the English words of the section (the French ones came test-first with section 8).

### D8. Layering

No new crate, no new dependency: `layering.rs` unchanged. `src/layering.test.ts`: `/owners` only from `src/app/collab/`; `src/app/share/` stays without `fetch` nor `WebSocket` (existing rule).

## Risks / Trade-offs

- [Whitelist oracle for owners] → D1; accepted by the brief's message.
- [A removed creator keeps paying for the board] → D4; literal reading kept by the coordinator; owner point.
- [A join or a removal racing another removal] → D2: checks and delete in one transaction, closing under the join's lock order.
- [Two owners not signed in yet look alike in the list ("Not signed in yet")] → the server keeps no address to show (kept by the coordinator: no e-mail stored); the name appears after their first sign-in. Owner point.
- [A removed owner keeps a copy of what it saw] → unavoidable; its connection is closed at once.

## Migration

None: schema version 4 is enough. Boards made before owner accounts get the admin at rank 0 when their first co-owner is added.

## Open Questions

Owner points (the simplest reading of the brief was taken):

- The creator removed from the list keeps the quota of the board (D4).
- An added address that never signed in shows as "Not signed in yet"; nothing else is known about it (D5).
- The last owner cannot be removed (`last-owner`); to get rid of a board, delete it (#249).
- "Shared with me" and deletion come with #249, which reads the same list (rank 0 the creator).
