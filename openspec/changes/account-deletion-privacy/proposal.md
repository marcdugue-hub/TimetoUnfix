# Proposal

## Why

The online server (decisions 0101, 0111) keeps personal data of its owners (a provider id, a salted hash of the e-mail address, a display name, their boards) and shows the names of guests. The owner of the project is the data controller of this personal deployment and decided on 2026-12-02 (issue #251) to respect the users' data (GDPR): an owner can delete its account for good, and a privacy page tells everyone what is stored, where, for how long, and how to delete it.

## What Changes

- **An owner deletes its account** from the documents page, after a confirmation dialog; the deletion is final. The server (new route `DELETE /auth/account`, session, CSRF token and the server's origin required) ends every session of the account, removes for good every board whose owner list holds only this account (in the trash or not; for the admin entry also the boards stored before owner accounts) through the existing removal of a board deleted forever (`remove_board`: owner list, links, versions, image links), marks the rooms of the removed boards so that no pending snapshot writes them back, and then, in one transaction, leaves every board with other owners to them (the next owner becomes first owner and carries the board's images, also for a board the account created and was removed from) and deletes the owner row, its identities and its sessions, so that no row names the account's id any more (SQLite may give it to the next account). Images no other board or version names are then removed by the existing collection of unused images. The account's open connections are closed with `sign-in-required`; the guests and readers of a removed board with `link-invalid`. A later sign-in of the same whitelisted address starts a new, empty account.
- **A privacy page** at `/privacy`, in English and French (the language of the browser), open without a session, reachable from the sign-in screen, the documents page and the guest name screen: what is stored (provider and provider id, salted e-mail hash, display name, the boards with their images and versions, guest names as typed), where (a rented virtual private server in the country of the configuration), how long (trash and versions, from the configuration), no backup, no tracking cookie, how to delete, and the contact of the data controller.
- The contact and the country are **configuration values** of the server (`privacy_contact`, `privacy_country`), never in the repository; the page reads them, with the trash and version retention in days, from a new public route `GET /privacy/facts`.

## Capabilities

### New Capabilities

- `privacy`: the privacy page, its facts from the server's configuration, and its links from the sign-in screen, the documents page and the guest name screen.

### Modified Capabilities

- `owner-auth`: an owner deletes its account (the server's deletion, its rights, its effects on boards, connections and logs, and that it is final).
- `documents-page`: the Delete my account button and its confirmation; a board of a deleted co-owner stays in the documents page of the other owners.
- `i18n`: the privacy page and the account deletion in both languages.

## Impact

- `crates/board-server`: two optional configuration fields and their lines in `board-server.example.toml`; route `GET /privacy/facts` (new module `privacy.rs`); route `DELETE /auth/account` (new module `account.rs`) and `Store::delete_account`, which reuses `trash` and `remove_board`; a close of a room's connections of one owner with a given code. No new crate, no new dependency; `board-server` still never uses `board-core`; no schema change.
- Page: `src/app/collab/privacy.ts` (the only caller of `/privacy/facts`), `deleteAccount` in `src/app/collab/auth.ts` (the only caller of the `/auth/` routes), `src/app/account/PrivacyPage.tsx` and `DeleteAccountDialog.tsx` (no network call), the privacy links on the sign-in screen, the documents page and the guest name screen, dictionaries, `src/layering.test.ts`.
- The desktop app and local `.ttufx` files are untouched (the privacy page and account deletion exist only on the online server); no `HostAdapter` change; the file format is unchanged.
