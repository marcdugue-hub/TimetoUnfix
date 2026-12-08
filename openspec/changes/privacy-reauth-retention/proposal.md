# Proposal

## Why

Change `account-deletion-privacy` (decision 0119, issue #251) let an owner delete its account in two presses and published a privacy page. On 2026-12-07 (issue #288) the owner asked for two follow-ups: a deletion must be confirmed by a **recent sign-in at the provider** (a session left open on a shared computer must not be enough to erase an account for good), and the privacy page must state **how long every kind of data is kept** and **what it is used for** (only to run the application, no commercial use).

## What Changes

- **A fresh sign-in before an account is deleted.** Each session records when its owner last entered its credentials at the provider (`authenticated_at`): the `auth_time` claim of the ID token when the provider gives one, else unknown. `DELETE /auth/account`, after its existing session, CSRF and `Origin` checks, SHALL refuse with 403 `reauth-required` a session whose `authenticated_at` is unknown or older than the new configuration field `reauth_seconds` (default 300). The freshness is decided by the server only; the page never claims it.
- **Re-authentication flow.** `GET /auth/{provider}/start?reauth=1&return=<path>` needs the browser's session; it binds the sign-in in progress to that session and asks the provider for a fresh sign-in (`max_age=<reauth_seconds>` to both providers, `prompt=login` to Microsoft). Its callback opens no new session: it checks the sign-in cookie and the session cookie of the browser, that the confirmed address is the session's own account, and the time of the sign-in (not older than `reauth_seconds`), then marks the session fresh from the token's `auth_time`, or, when the provider gives none, from the time the server recorded at the start of that re-authentication (refused when the round trip took longer than `reauth_seconds`; owner decision to confirm, design D11), and redirects to the return path. Any failure redirects with `sign-in=refused` and changes nothing. A replayed callback finds no sign-in in progress.
- **The page** sends the owner who confirms Delete my account with a stale session through the provider of its session (`/auth/session` gains `provider`) and back to the documents page with the deletion dialog open (`/documents?account=delete`); a refused re-authentication shows a message in the dialog.
- **Privacy page: retention.** "How long" lists the account (until deleted), sessions (the session lifetime), boards (until deleted, then the trash delay), versions, images (until no board nor version names them, then the grace delay), guest and reader links (until revoked or the board removed) and the server logs (a new optional configuration field `log_retention_days`; left out, the page says the host decides). `GET /privacy/facts` gains `sessionDays` and `logDays`.
- **Privacy page: purpose.** A new section "What it is used for": the data is used only to run the application (sign-in, storing and sharing boards, live collaboration), with no commercial use, no advertising, no sale or transfer to third parties, and no tracking or analytics. Both languages.
- **Fake provider** (`board-oidc-fake`, tests only): an `auth_time` claim (now by default, an age, or none), driven by a field of its form and of `Identity`.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `owner-auth`: sessions record the time of the sign-in at the provider; the deletion of an account requires a fresh one; the re-authentication flow and its checks; `/auth/session` names the provider.
- `privacy`: two more facts (session days, log days), the retention of every kind of data, and the purpose section.
- `documents-page`: the deletion dialog goes through the re-authentication when the server asks for it and comes back to it.
- `i18n`: the new privacy texts and the re-authentication messages in both languages.
- `sync-server`: the configuration file holds `reauth_seconds` and `log_retention_days`.

## Impact

- `crates/board-server`: configuration fields `reauth_seconds` and `log_retention_days` (and their lines in `board-server.example.toml`); schema version 8 of `board-server.sqlite` (columns `provider` and `authenticated_at` of `sessions`); `signin.rs` (the `reauth` start and callback, `auth_time` read), `session.rs` (freshness, `provider` in `/auth/session`), `account.rs` (`reauth-required`), `privacy.rs` (two facts). No new crate, no new dependency.
- `crates/board-oidc-fake`: the `auth_time` claim and its form field.
- Page: `src/app/collab/auth.ts` (`deleteAccount` tells `reauth-required` apart, `reauthAddress`, `provider`), `src/app/collab/privacy.ts` (two facts), `src/app/documents/DocumentsPage.tsx` (the `account=delete` marker), `src/app/account/DeleteAccountDialog.tsx` and `PrivacyPage.tsx` (no network call), dictionaries.
- Desktop app and local `.ttufx` files untouched; no `HostAdapter` change; file format unchanged.
- Deployment: Google gives `auth_time` only when "Session age claims" is enabled in the Google Auth Platform; without it a Google re-authentication still works, from the server's own start time (design D11), and the decision record recommends turning it on.
- Undo/redo: not concerned (no board gesture).
