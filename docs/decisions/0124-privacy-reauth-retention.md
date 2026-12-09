# 0124 - A fresh sign-in before an account is deleted, and the retention and purpose of the data on the privacy page

**Status**: Accepted (owner's decisions of issue #288, 2026-12-07, D11 confirmed by the owner on 2026-12-08: without `auth_time`, freshness counts from the server-side start of the re-authentication; change `privacy-reauth-retention`). Follows 0119 (account deletion and the privacy page) and 0111 (owner sign-in); overrules two "choices made without the owner" of 0119: the deletion "asks for no fresh sign-in at the provider", and the page "says nothing of how long the host keeps the server's log lines".

## Context

After 0119 the owner asked that deleting an account needs a recent sign-in at the provider (Google or Microsoft), checked by the server, and that the privacy page states how long every kind of data is kept and that it is used only to run the application, with no commercial use, in both languages.

## Decision

- **D1. Configuration**: `reauth_seconds` (default 300) is how recent the sign-in at the provider must be to delete an account; `log_retention_days` (optional) is how long the host keeps the server's log lines, as the operator states it (the server writes JSON lines to stdout and keeps none). 0 is refused for both at start, with a message naming the field.
- **D2. Sessions (schema version 8)**: `sessions.provider` and `sessions.authenticated_at` (Unix seconds of the last credential entry at the provider; NULL for older rows). A normal sign-in stores the ID token's `auth_time` when present, else NULL: never the time of the callback. A token whose `auth_time` lies more than 60 seconds in the future is refused (`auth-time`). A session is fresh when `authenticated_at` is known and no older than `reauth_seconds`, decided by the server alone.
- **D3. `DELETE /auth/account`**: the session, CSRF and `Origin` checks of 0119 first (403 `forbidden`), then freshness (403 `reauth-required`, nothing changed, a log line `account-delete-reauth` without address, name nor id), then the deletion of 0119 unchanged. Freshness belongs to one session.
- **D4. Re-authentication**: `GET /auth/{provider}/start?reauth=1&return=<path>` needs the browser's stored session (else back to the return path with `sign-in=refused`, never to the provider); the pending sign-in keeps, in memory only, the session's token hash, owner and email hash, and the start time; the request gets `max_age=<reauth_seconds>` for both providers and `prompt=login` for Microsoft only (Google documents no `login` prompt). Its callback runs every check of a sign-in, then requires the bound session cookie in the browser (`browser`), the same account (`other-account`) and a time of re-authentication no older than `reauth_seconds` (`stale`); success sets `authenticated_at` of that stored, unexpired session (`Store::refresh_session`), opens no session, sets no session cookie, changes no owner nor identity, logs `reauth` with the provider. The `state` stays single-use.
- **D5. `/auth/session`** gives `provider`, never the time of the sign-in nor the freshness.
- **D6. The page**: `deleteAccount` answers `'deleted' | 'reauth' | 'failed'`; on `'reauth'` the documents page goes to `reauthAddress(provider)` whose return is `/documents?account=delete`; back there the marker reopens the deletion dialog (with "Your sign-in could not be confirmed. Your account was not deleted." when `sign-in=refused` or `failed` came back), and the owner presses Delete my account once more: the page never deletes on arrival. The dialog adds "You may be asked to sign in again to confirm."
- **D7. Privacy page**: `/privacy/facts` adds `sessionDays` and `logDays` (null when not stated). A section "What it is used for" after "What is stored" (only to run the application; no commercial use, advertising, sale or transfer, tracking or analytics); "How long" becomes one item per kind of data (account, session, board and trash, version, image and grace, guest and reader link, log lines or "The host of this server decides how long it keeps them."); "What is stored" names the provider and the time of the last sign-in kept with each session.
- **D8. Fake provider**: `board-oidc-fake` gives `auth_time` (form field "Auth age": empty now, `none` no claim, seconds ago, negative in the future); it does not enforce `max_age` nor `prompt`.
- **D9. Layering**: no new crate, module nor dependency; `src/layering.test.ts` and `layering.rs` unchanged.
- **D10. Undo**: the re-authentication and the deletion are no board gesture; "Deleting the account is not an undo step" stays green.
- **D11. A provider without `auth_time`**: on a re-authentication callback without `auth_time` the server takes the start time it recorded itself and refuses the callback when that time is older than `reauth_seconds`; a normal sign-in without `auth_time` stays unknown (stale).

## Deployment notes

- Google: turn on "Session age claims" in the Google Auth Platform, so that tokens carry `auth_time` and the check is exact. Without it, D11 applies.
- Microsoft: `prompt=login` forces the credentials; nothing to configure.
- `/data/board-server.toml`: `reauth_seconds` (default 300) and, if the host rotates its logs, `log_retention_days`.
- Every session opened before the upgrade (schema 7) is stale: its owner re-authenticates once to delete.

## Choices made without the owner (to confirm)

- Freshness unknown (no `auth_time`) on a normal sign-in counts as stale.
- The re-authentication must confirm the same account; another whitelisted account is refused rather than switched to.
- `prompt=login` only for Microsoft; `max_age` for both.
- A re-authentication without `auth_time` counts from its start when it comes back within `reauth_seconds` (D11), for both providers. Alternatives left open: fail closed for Google until "Session age claims" is on, or send `prompt=select_account` to Google.
- After the return, the owner presses Delete my account once more.
- `log_retention_days` is a statement of the operator; the server does not rotate logs.
- The purpose is a section of its own; the sign-in time kept with each session is named in "What is stored" (asked by the coordinator during apply).
