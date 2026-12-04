# 0113 - Co-owners: owners add and remove the owners of a board, all with the same rights

**Status**: Proposed (owner's decisions of issue #248, 2026-12-02; change `co-owners`). Builds on 0111 (owner sign-in, owner lists, quotas) and 0112 (Share dialog, owner routes with CSRF and `Origin`).

## Context

Since 0111 a board has a list of owners, its creator first, but nothing filled it beyond the creator. The owner decided that a document can have several owners, with no editor role: an owner adds another whitelisted owner by e-mail, every owner can do everything, and the storage counts against the creator.

## Decision

- **D1. Adding by the address hash.** `POST /board/{name}/owners` with `{"email": "…"}`: the server computes the salted hash of 0111 and refuses with 400 `not-whitelisted` an address whose hash is not on the whitelist. Otherwise, in one transaction that re-checks the caller, the account of that hash is found or created with an empty name (an address that never signed in can be added) and appended at `MAX(rank) + 1` once (adding twice changes nothing). A board stored before owner accounts first gets the admin entry's account at rank 0. The address is never stored nor logged. At its first sign-in an account without a name takes the provider's name. Trade-off accepted by the brief: an owner learns whether an address is on the whitelist.
- **D2. Removing.** `DELETE /board/{name}/owners/{id}` (the account id the list gives): the caller re-checked (403 `forbidden`), `no-owner` (404), `last-owner` (400) and the delete in one SQLite transaction, so that two owners removing each other leave one owner. Any owner removes any owner, the creator and itself included. After the commit, under the rooms' lock then the room's (the order of a join), the removed owner's connections receive `not-owner` and are closed, which drops their upload keys; its link and owner requests get `forbidden` and its joins `not-owner` because every check reads the list.
- **D3. Routes.** `GET`, `POST /board/{name}/owners` and `DELETE /board/{name}/owners/{id}`, for a signed-in owner of the board with its `X-CSRF-Token` and the server's `Origin` (always for `POST` and `DELETE`, for `GET` when one is sent): the owner check of the link routes, now `session::owner_request`. The answer is `{"owners": [{"id", "name" | null, "creator", "you"}]}` in rank order, `Cache-Control: no-store`. Log events `owner-added` and `owner-removed` carry the board only. On the page only `src/app/collab/owners.ts` names the route (`src/layering.test.ts`).
- **D4. The creator's quota.** Images count against the rank-0 account, else the stored owner of the document (`documents.owner`). Removing the rank-0 account first records it as the stored owner when no snapshot did (the empty document stored at sequence 0 when the board was never written), so that a removed creator keeps carrying the board's images (literal reading of the brief).
- **D5. The page.** The Share dialog gains a section "Owners": each owner by name, "(you)" after the viewer, "Not signed in yet" without a name, a Remove button (disabled for the only owner) asking "Remove this owner from the board?", and an e-mail field with Add (disabled while blank) that shows the new list or "This address is not on the list of owners of this server.". The dialog stays without network: the page gives it `readOwners`, `addOwner` and `removeOwner`. An owner who removes itself gets the server's `not-owner`: the page shows the screen of a board of another owner. English and French.
- **D6. No undo step.** Owners are a setting of the server, not of the document: nothing in the history, nothing in the `.ttufx` file.

## Constraint for the documents page (#249)

"My boards" are the boards where the owner holds rank 0, "Shared with me" the boards where it holds another rank of `document_owners`. Deleting a document SHALL check `is_owner`, so that every owner may delete it.

## Consequences

- No schema change (version 4), no new crate, no configuration change.
- Open for the owner: a creator removed from the list keeps the quota of the board (the alternative moves it to the first remaining owner; account deletion, #251, will decide for a deleted creator); an added address that never signed in shows as "Not signed in yet" (no address is kept to show); the last owner cannot be removed (delete the board instead, #249).
