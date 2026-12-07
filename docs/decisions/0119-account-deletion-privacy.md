# 0119 - Account deletion and the privacy page: an owner deletes its account for good, everyone reads what the server keeps

**Status**: Proposed (owner's decisions of issue #251, 2026-12-02; change `account-deletion-privacy`). Builds on 0102 (the board server), 0107 (images on the server), 0111 (owner sign-in), 0112 (guest and reader links), 0113 (co-owners), 0114 (documents page) and 0118 (document versions).

## Context

The online mode keeps personal data (GDPR; the owner of the project is the data controller). The owner asked that an owner can delete its account and everything only it owns, after a confirmation and for good, co-owned boards staying with their other owners; and for a privacy page in French and English, reachable from the sign-in page, the documents page and the guest join page, that says what is stored, where, how long, that there is no backup and no tracking cookie, how to delete, and the controller's contact, a configuration value never written in the repository.

## Decision

- **D1. Configuration**: two optional fields, `privacy_contact` (shown as written, trimmed) and `privacy_country` (ISO 3166-1 alpha-2, refused at start unless two ASCII letters, stored in uppercase, named by the browser with `Intl.DisplayNames`). The example file shows placeholders only (`privacy@example.test`, `CA`); the real contact lives only in the operator's `/data/board-server.toml`. No new limit.
- **D2. `GET /privacy/facts`**: public, no session read, no cookie set, no store read, no log line, `Cache-Control: no-store`; exactly `contact`, `country`, `trashDays`, `versionDays`, `imageDays` (`trash_seconds`, `version_retention_seconds`, `media_grace_seconds` in days rounded up). It costs what `/health` costs. The page `/privacy` is served by the existing fallback of the web root.
- **D3. `DELETE /auth/account`**: a session, its `X-CSRF-Token` and the server's `Origin` (`session::checked`), else 403 `forbidden`. Under the lock of the rooms: the account's sessions ended; each board it owns alone (for the admin also the boards stored before owner accounts) taken out of the rooms, marked `removed` so that no pending snapshot writes it back, closed, trashed and removed with `remove_board` (0118 D2: owner list, links, image links, versions); then one transaction (`forget_owner`) deletes every row naming the account (owner lists, identities, sessions, owner row) and gives its co-owned boards to the next owner. 204 with the session cookie cleared; 503 `unavailable` on a failure, every step idempotent. No tombstone: SQLite may reuse the id, so no row may name it afterwards (a test counts them).
- **D4. Connections**: `Room::close_owner` takes the code: `not-owner` for `owners::remove`, `sign-in-required` for a deleted account. A removed board closes its links with `link-invalid`. The page already shows the sign-in and link screens on them.
- **D5. Images**: not deleted at once; `remove_board` drops the image links and the collection removes every image no document, room or version names after `media_grace_seconds`. An image another board names stays.
- **D6. Co-owned boards**: the remaining owner of lowest rank takes rank 0 ("My boards") and `documents.owner` (the account its images count against), also for a board the account created and had left. It may exceed its quota; that only blocks its next uploads.
- **D7. Logs**: `account-deleted` with `removed` and `left`, one `board-removed` with `"reason": "account"` per board; no address, name, hash nor account id. The host's log rotation is outside the repository.
- **D8. Delete my account**: an Account section at the end of the documents page; `DeleteAccountDialog` (native `<dialog>`, Cancel focused first) says what is deleted and what stays; confirming calls `deleteAccount` of `src/app/collab/auth.ts`, then the documents page shows the sign-in screen with "Your account has been deleted."; a refusal shows "Your account could not be deleted. Try again." in the dialog.
- **D9. The privacy page**: `src/app/collab/privacy.ts` (`isPrivacyAddress`, `readPrivacyFacts`, the only module naming `/privacy/facts`); `src/app/account/PrivacyPage.tsx` in the browser's language with the sections What is stored, Where, How long, Backups, Cookies, Deleting your data and Contact, saying when the server states no contact or no country. A link "Privacy" (`PrivacyLink`, a new tab) on the sign-in screen, the documents page and the guest name screen; none on a local document nor in the desktop app.
- **D10. Layering**: no new crate, no new dependency; `board-server` gains `account.rs` and `privacy.rs`, still without `board-core`; `src/layering.test.ts` gains the rule of `/privacy/facts`; the screens of `src/app/account/` stay without network.
- **D11. Undo**: deleting an account is not an undo step: it is made on the documents page, outside every board history, and is final; a co-owner's board keeps its own history (e2e: undo and redo of its own Post-it after the deletion).
- **D12. Tests**: `cargo test -p board-server --test config`, `--test privacy`, `--test account`; `src/app/collab/privacy.test.ts`, `auth.test.ts`, the layering rule and the dictionaries; `e2e/privacy.spec.ts` and `e2e/account-deletion.spec.ts`, each with a server of its own.

## Choices made without the owner (to confirm)

- The deletion lives on the documents page only, in an Account section; its confirmation is a dialog with Cancel focused, not a typed word, and asks for no fresh sign-in at the provider.
- A co-owned board created by the deleted account passes to the next owner by rank, who carries its images.
- Images are removed by the existing collection after its grace delay, not at once; the page states the delay.
- The country is an ISO code named by the browser; the contact is shown as written; both optional, the page saying when they are missing.
- The privacy page says guest names are kept in the guest's browser and never stored nor logged by the server, which is what the server does, rather than the brief's "stored in the documents".
- The links open the privacy page in a new tab.
- The privacy page says nothing of how long the host keeps the server's log lines.

## Consequences

- An owner can leave for good in two presses; a later sign-in with the same address makes a new empty account (the whitelist stays the operator's).
- No backup can bring a deleted account or board back; the page and the dialog say so.
- A partial failure leaves the account alive without a session and some boards removed; a second deletion finishes it.
