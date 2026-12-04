# Proposal

## Why

Since `owner-auth` (decision 0111) a board has a list of owners, the creator first, but nothing fills the list beyond its creator: the only way to add a co-owner is to write the database by hand. Issue #248 (epic #230) asks that an owner add other whitelisted owners by e-mail, with the same rights as the creator, so that a workshop team can prepare and run a board together. Decision 0112 (`guest-links`) gave owners a Share dialog; managing the owners belongs next to the links.

## What Changes

- **Add a co-owner by e-mail**: a signed-in owner of a board types an e-mail address in the Share dialog. The server hashes it with its salt (the hash of `owner-auth`, never the address in clear) and refuses it with `not-whitelisted` when the hash is not on the whitelist; otherwise it appends the matching owner account to the board's owner list. An address that never signed in gets an owner account now, without a name; its first sign-in gives it the provider's name as before.
- **Equal rights**: every owner of the list has every right of the board: join as owner, read and set the links (already true through `is_owner`), add owners, remove any owner, the creator and itself included. Deleting a document comes with the documents page (#249), which checks the same owner list. The last owner of a list cannot be removed (`last-owner`): a board always has an owner.
- **Removal takes effect at once**: a removed owner connected to the board receives `not-owner` and is closed, which also drops its upload key; its page shows the screen of a board of another owner (already in `owner-auth`). Its later joins get `not-owner`, its link and owner requests `forbidden`. The checks and the delete run in one transaction, so two owners removing each other at once leave one owner.
- **Quota on the creator**: images of a board count against its creator, whoever uploads them, and still after the creator is removed from the list: the removal records the creator as the stored owner of the document when the first snapshot has not done it yet (literal reading of the brief, flagged to the owner).
- **The Share dialog lists the owners**: a section "Owners" lists them by display name, the creator first, "(you)" after the viewer, "Not signed in yet" for an account without a name; an e-mail field with Add; a Remove button per owner with a confirmation, disabled for the only owner. A refused address shows "This address is not on the list of owners of this server.". No step of the history.
- **Server-side enforcement**: every route checks the session, the CSRF token, the `Origin` and the owner list on the server, like the link routes; the page only hides what the server refuses anyway. No log line holds an address or its hash.
- New texts in English and French.
- Unchanged: the desktop app and local `.ttufx` files (no owner), the patch format, the sign-in, the links and the views of guests and readers.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `sharing`: owners add and remove co-owners from the Share dialog and through new routes `/board/<name>/owners`; every owner has the same rights; the creator's quota.
- `owner-auth`: the owner list is edited from the page (sharing); an account added before its first sign-in takes the provider's name at that sign-in.
- `i18n`: the owners section of the Share dialog in both languages.

## Impact

- Code: `crates/board-server` (new `owners.rs`: the routes; `store.rs`: owners of a document, add, remove, an account made from an address hash; `lib.rs`: the routes, the owner id of a participant, closing a removed owner; `links.rs`/`session.rs`: the owner check shared), `src/app/collab/` (new `owners.ts`, the only module that calls `/board/<name>/owners`), `src/app/share/ShareDialog.tsx` (the owners section, still without network), `src/app/BoardPage.tsx`, `src/i18n/` (fr, en), `src/layering.test.ts`, `crates/board-server/tests/owners.rs`, `e2e/co-owners.spec.ts`, `e2e/helpers/owners.ts`.
- Wire: HTTP routes `GET` and `POST /board/<name>/owners`, `DELETE /board/<name>/owners/<id>`; error codes `not-whitelisted`, `last-owner`, `no-owner`; `not-owner` may now come after a welcome. No schema change (the `document_owners` and `owners` tables of schema version 3 are enough).
- Decision record: `docs/decisions/0113-co-owners.md`.
