# Design

## Context

See proposal.md. State after `owner-auth` (0111), `guest-links` (0112), `co-owners` (0113), `documents-page` (0114), `presence` (0116) and `document-versions` (0118):

- `board-server` stores, per owner, a row of `owners` (`id`, `email_hash` salted with the server's secret, `name`, `created`), its `identities` (`provider`, `subject`, `owner_id`) and its `sessions` (`token_hash`, `owner_id`, `csrf`, `expires`). The owner list of a board is `document_owners` (`document`, `owner_id`, `rank`; rank 0 is the first owner, "My boards"). A board stored before owner accounts has no list and belongs to the admin entry of the whitelist. `documents.owner` names the account the board's images count against (its creator).
- `documents::delete` takes the room out of `hub.boards`, writes it if dirty, closes its participants (`close_all`: owners `in-trash`, links `link-invalid`) and calls `store.trash`. `documents::remove` calls `store.remove_board` under the lock of the rooms; `remove_board` deletes a board **in the trash** with its owner list, links, image links and versions (0118, D2 asks that an account deletion goes through it). `media::collect` removes images no stored document, room or version names after `media_grace_seconds`.
- `owners::remove` calls `store.remove_owner` and `room.close_owner(id)` (error `not-owner`).
- No thumbnail of a board is stored on the server (thumbnails, if any, are drawn in the browsers); nothing to remove for them.
- Guest names: a guest types its name on the name screen (spec `sharing`); the page keeps it in the browser's local storage and sends it with the join; the server relays it to the participants for the presence and neither stores nor logs it (spec `sharing`, "The guest name is neither stored nor logged"). No document field holds a guest's name (patches carry an author seed, not a name).
- The page: `src/app/main.tsx` picks the documents page by its address (`isDocumentsAddress`); `src/app/collab/auth.ts` is the only module that names `/auth/` routes; the screens of `src/app/account/` make no network call (`src/layering.test.ts`).

## Goals / Non-Goals

**Goals:** an owner deletes its account and everything only it owns, for good, after one confirmation; co-owned boards stay with their other owners; a privacy page in both languages, open to everyone, with the contact and the country from the configuration; no personal data in the repository; nothing heavy on the server.

**Non-Goals:** an export of all of an owner's data in one archive (each board is already downloadable, 0115); a deletion by the operator from the command line; removing an address from the whitelist (the configuration file stays the operator's); a cookie banner (no tracking cookie exists); a privacy page in the desktop app (it stores nothing on a server); deleting a guest's name from other participants' screens (it is never stored).

## Decisions

### D1. Configuration: the contact and the country

Two optional fields of `Config` (sync-server D8, every field has a default, an unknown field is refused):

- `privacy_contact: Option<String>`, the contact of the data controller shown as written (an address or a URL), trimmed; left out, the page says that the server states no contact. No length limit: it is the operator's own value, read once at start.
- `privacy_country: Option<String>`, the country of the server as an ISO 3166-1 alpha-2 code (`CA`); refused at parse unless two ASCII letters (`privacy_country: two letters, ISO 3166-1`), stored in uppercase. The page names the country in its language with `Intl.DisplayNames` (`Canada`, `Canada`), so the configuration holds no text to translate. Left out, the page says that the server states no country.

The example file shows both commented out with placeholder values (`privacy@example.test`, `CA`). The real contact lives only in the operator's configuration (`/data/board-server.toml` in the image), never in the repository. Neither is a limit; no new limit is introduced (the deletion has no rate: it happens once per account and needs a session, its CSRF token and the server's origin).

### D2. `GET /privacy/facts`

New module `privacy.rs`. A public route (no session, no cookie read, no cookie set), `Cache-Control: no-store`, answering `{"contact": string|null, "country": string|null, "trashDays": n, "versionDays": n, "imageDays": n}` where the days are `trash_seconds`, `version_retention_seconds` and `media_grace_seconds` divided by 86 400, rounded up (a configuration of a few seconds, as in the tests, reads 1 day). The answer is built from the `Config` only (no store read, no session read, no log line): it costs what `/health` costs, so it needs no rate limit of its own, and it holds only these five members, never another field of the configuration. Path `/privacy/facts`, not `/auth/…`: it is not an authentication route and guests read it too. The page itself lives at `/privacy`, served as `index.html` by the existing fallback of the web root (D12 of sync-server), so a link opens it without a new server route.

### D3. `DELETE /auth/account`

New module `account.rs` (the `/auth/` prefix: it acts on the session's account, like `/auth/name` and `/auth/sign-out`). Checks: `session::checked` (made `pub(crate)`: a stored session from the cookie, its `X-CSRF-Token`, an `Origin` equal to the origin of `public_url`; a missing `Origin` or a server without `public_url` is refused) else 403 `forbidden` and no change. A guest or reader link token is never a session, so a link cannot reach the route; the session cookie is `SameSite=Lax` and a cross-site `DELETE` carries no `X-CSRF-Token` nor the server's `Origin`, so a cross-site request cannot either. Then, under the lock of the rooms (`hub.boards`, the order of a join, so that no join of the account interleaves), in this order:

1. **Sessions.** `store.end_sessions(owner)` deletes every session of the account, so no other tab of it can act during the deletion (its joins and routes get `sign-in-required` / 403). The HTTP routes that change owner lists, links or boards all need a session of a listed owner, so none of the account's own can run from here on.
2. **The boards owned alone.** `store.account_boards(owner, admin)` returns, in one read, the boards whose list holds the account, split into `alone` (the list holds only it; for the admin entry also the boards with no list and no stored owner, stored before owner accounts) and `shared` (the list holds another account too). For each board of `alone`: the room, if loaded, is taken out of `hub.boards`, and under its lock marked `removed` (a new field of `Room`: `dirty` cleared, and `write` returns at once for a removed room, so neither a scheduled snapshot nor the idle unload that starts after it writes it back) and closed (D4); then `store.trash` (when not already in the trash; a board never written is stored empty first, as today) and `store.remove_board`. So the removal is exactly the removal of a board deleted forever (0118 D2): owner list, links, image links and versions in one transaction per board.

The flag alone does not cover a write already under way: `write` takes the snapshot under the room's lock and calls `store.save` after releasing it, so a `save` started before the removal can land after `remove_board` and, through its `INSERT … ON CONFLICT`, store the board again with no owner list, that is as a board of the admin. Likewise an upload authorised before the removal (`media.rs`: the upload key is checked, the locks released, the image decoded) would link its image to the removed board, never collected and counted against the admin quota. So the store remembers the removal: `remove_board` records the name in a new table `removed_boards` (schema version 7) in its transaction, `save` stores nothing for a recorded name, and `put_media` refuses it (code `removed`, the route answers 410) in the same transaction as its insert, whatever the order of the tasks. Rejected: `save` never creating a row: a board joined by address, the title of a board never written and the operator's `board-server link` are stored by their first `save`. A recorded name is never stored by `save` again; new boards have drawn names (`create_board`, `import_board`), so only an address join of a removed name under `trust_address_roles` would lose its writes.
3. **The account, in one transaction.** `store.forget_owner(owner)`: for every board whose list holds the account, its row is deleted and, when it held rank 0 or the list has no rank 0, the remaining owner of the lowest rank takes rank 0; every board whose stored owner (`documents.owner`) is the account gets the owner now at rank 0 of its list (D6); then the identities, the sessions left (a sign-in may have landed since step 1) and the owner row are deleted. Then the rooms of the `shared` boards, if loaded, close the account's connections (D4) and keep the others.

The answer is 204 with the session cookie cleared (`Max-Age=0`, as Sign out). If a step fails, the answer is 503 `unavailable`, and the state is safe: a failure in step 1 or 2 leaves the account whole (only some boards it owned alone removed, never a board of another owner touched), a failure in step 3 rolls the whole step back; in every case the account can sign in again and delete again (every step is idempotent: a board half-way in the trash is still in `alone`). The remaining work is one `remove_board` per board owned alone: no decode, no rendering.

**No row names the id afterwards.** `owners.id` is an `INTEGER PRIMARY KEY` without `AUTOINCREMENT`: SQLite may give a deleted id to the next new account. So step 3 deletes every row that names the id (owner lists, stored owners of boards, identities, sessions, owner row), and a test counts them (spec `owner-auth`, "The account leaves no row"); in memory, the rooms keep an id only for a connected participant, and those are closed. No schema change is needed for it.

`Store::delete_account` is not one transaction for the whole on purpose: `remove_board` (decision 0118 D2 asks to reuse it) holds its own transaction, and the rooms must be closed between the reads and the writes under the lock of the rooms. The part that touches other owners' boards (step 3) is one transaction.

### D4. Closing the connections

`Room::close_owner` takes the error code: `not-owner` for `owners::remove` (unchanged), `sign-in-required` for an account deletion. For a board removed with the account, the room closes every participant: the deleted account's connections with `sign-in-required`, the participants of a link with `link-invalid` (as `close_all` does for links). No other owner can be joined to a board owned alone. The page already shows the sign-in screen on `sign-in-required` and the link screen on `link-invalid` (specs `owner-auth`, `sharing`), so no page change is needed for the other tabs.

### D5. Images

The image rows of a removed board are not deleted at once: `remove_board` removes its `document_media` links and its versions, and the next passes of `media::collect` remove every image no stored document, room or version names after `media_grace_seconds` (default one day). An image that another board of another owner names stays (images are stored once by content). This is the brief's "images no one else references are deleted", with the existing grace delay; the privacy page states it with the image days of the facts (D2).

### D6. Co-owned boards

"Documents with other owners stay with them." When the deleted account created the board (rank 0), the remaining owner of lowest rank becomes first owner, so the board leaves the others' "Shared with me" for the first of them's "My boards", and its images count against that owner (`documents.owner`). The same holds for a board the account created and was removed from earlier (`remove_owner` kept its id in `documents.owner`, co-owners D4, and the list then has no rank 0): the owner of lowest rank takes rank 0 and `documents.owner`. Rejected: keeping the deleted id in `documents.owner`: the account no longer exists, its quota no longer exists, the images would count against nobody, and a new account given the same id (D3) would carry them and, for a board with no list, claim it. The new first owner may exceed its quota; that only blocks its next uploads (spec `sync-server`, quota), it never refuses the deletion.

### D7. The logs

One line `info` event `account-deleted` with `{"removed": n, "left": m}` (the counts of boards removed and left to other owners) and one `board-removed` line per removed board with `"reason": "account"`. No line holds the e-mail address, the display name, the address hash nor the account id (owner-auth, "The server keeps the least personal data"). The lines written before the deletion hold no address nor name either (sign-in lines name the provider only, join lines a random participant id); the only account id in a line is the `owner` of `quota-high`, which names no account once the account is deleted. The server cannot rewrite its past lines on the standard output: how long they live is the host's log rotation, an operator setting outside the repository (open for the owner: whether the privacy page states it).

### D8. The page: Delete my account

The documents page gets, after its sections, an "Account" section with the button "Delete my account". It opens `DeleteAccountDialog` (in `src/app/account/`, no network call): the title "Delete your account?", the text "Your account and every board you own alone, with its versions and images, will be deleted for good. Boards you share with other owners stay with them. This cannot be undone.", and the buttons Cancel and "Delete my account". A dialog rather than `window.confirm`: it names what is deleted and what stays, and its focus starts on Cancel. Confirming calls `deleteAccount(fetcher, csrf)` of `src/app/collab/auth.ts` (`DELETE /auth/account`, `X-CSRF-Token`, `credentials: 'same-origin'`; `true` on 204); then the documents page shows the sign-in screen with the message "Your account has been deleted." (a new `message` key of `SignInScreen`). A refusal shows "Your account could not be deleted. Try again." in the dialog. The button is not in the account menu of a board: the documents page is the owner's home, and the deletion closes every board anyway.

### D9. The page: the privacy page

`src/app/collab/privacy.ts` holds `isPrivacyAddress(location)` (`/privacy`, trailing slashes ignored) and `readPrivacyFacts(fetcher)` (the only module naming `/privacy/facts`; `null` when the route fails). `main.tsx` renders `PrivacyPage` (in `src/app/account/`, no network call, its facts a prop promise) on that address when the page is not the desktop shell. The page is in the browser's language (`screenLanguage(navigator.language)`, as the documents page), with these sections (English texts in the spec `privacy`, French in `i18n`): What is stored, Where, How long, Backups, Cookies, Deleting your data, Contact. Dates and numbers come from the facts; the country through `Intl.DisplayNames(language, { type: 'region' })`.

The link "Privacy" is an `<a href="/privacy" target="_blank" rel="noopener">` on the sign-in screen (also its refusal form), at the top of the documents page beside the banner, and on the guest name screen; a new tab keeps the sign-in or the join where it was. A reader joins without a screen (spec `sharing`), so it has no link; the page is open to it by its address.

Guests: the brief says a guest's name is stored "only in the documents (as an author of shapes' presence data, if any) and in their browser". Today no document holds it (Context), so the page says what is true: "The name a guest types is kept in the guest's browser and shown to the participants of the board while the guest is there; the server neither stores nor logs it." If a later change writes guest names into documents, that change updates this sentence.

### D10. Layering

No new crate, no new dependency. `board-server` gains `account.rs` and `privacy.rs`, which use `board-model` and the store only, never `board-core` (`crates/board-core/tests/layering.rs` unchanged). In `src/layering.test.ts`: a new rule, `src/app/collab/privacy.ts` names `/privacy/facts` and no other file does (written before `readPrivacyFacts` is, so that it fails first on the missing name, like the rule of the documents routes); the existing rules already cover `deleteAccount` (an `/auth/` route in `collab/auth.ts`) and the new screens of `src/app/account/` (no fetch, no socket). No shell-dependent part: nothing goes through the `HostAdapter`; the desktop app never shows the privacy page nor the deletion (it has no server account).

### D11. Undo

Deleting the account is not an undo step: it is made from the documents page, outside every board history, and is final. A co-owner's board tab is untouched by it except for the presence of the departed owner; its own history is unchanged (e2e: undo and redo of its own Post-it after the deletion).

### D12. Order of work

Part A proves every server behaviour with `cargo test` (`tests/config.rs`, new `tests/privacy.rs`, new `tests/account.rs`) and ends at a stop point; Part B is the page (Vitest for the calls, layering and dictionaries; Playwright `e2e/privacy.spec.ts` and `e2e/account-deletion.spec.ts`, each with a server of its own through `startSignedIn`).

## Risks / Trade-offs

- **The admin deletes the boards stored before owner accounts** with its account (they are its own, spec `owner-auth`). Acceptable: the dialog says "every board you own alone"; the operator can export them first.
- **A partial failure** leaves some boards removed and the account alive without a session (D3); a second deletion finishes it. No backup can bring a removed board back (the page says the server keeps none).
- **Images stay up to `media_grace_seconds`** after the deletion (D5); the privacy page says so.
- **Ids are reused by SQLite** (D3): a missed reference would hand a deleted account's data to the next new account; the deletion removes every row naming the id and a test counts them.
- **A removed room written back** by a pending snapshot would bring the board back as an admin board (D3, step 2); the room is marked `removed` and a test waits past `snapshot_seconds`; a write or an upload already under way is refused by the store through `removed_boards`, and store tests run them after `remove_board`.
- **No re-authentication**: the deletion needs the session, its CSRF token and the server's origin, not a fresh sign-in at the provider (the session lasts its configured time). A recent-sign-in check is possible later (open for the owner).
- **The whitelist still holds the address**: a later sign-in makes a new empty account. Taking an address off the whitelist is the operator's edit of the configuration (owner-auth).

## Choices made without the owner

- The deletion button lives on the documents page only, in an "Account" section (D8), and its confirmation is a dialog with Cancel focused, not a typed word.
- A co-owned board created by the deleted account passes to the next owner by rank, who carries its images (D6).
- Images are removed by the existing collection after its grace delay, not at once (D5).
- The country is an ISO code named by the browser, and the contact is shown as written; both optional, the page saying when they are missing (D1).
- The privacy page says guest names are not stored on the server, which is what the server does today, rather than the brief's "stored in the documents" (D9).
- The links open the privacy page in a new tab (D9).
- The deletion asks for no fresh sign-in at the provider (Risks).
- The privacy page says nothing of how long the host keeps the server's log lines (D7).
