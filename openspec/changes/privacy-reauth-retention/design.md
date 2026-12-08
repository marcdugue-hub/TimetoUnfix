# Design

## Context

Decision 0111 (owner-auth) signs owners in with OpenID Connect through the `openidconnect` crate (PKCE, `state` bound to the browser by the `__Host-ttufx_signin` cookie, `nonce`, the ID token checked by the crate); sessions are rows `sessions (token_hash, owner_id, csrf, expires)` (schema version 3). Decision 0119 (account-deletion-privacy) added `DELETE /auth/account` behind `session::checked` (session, `X-CSRF-Token`, `Origin` of `public_url`), the documents page's `DeleteAccountDialog`, and the privacy page fed by `GET /privacy/facts`. Its "choices made without the owner" listed "asks for no fresh sign-in at the provider" and "says nothing of how long the host keeps the server's log lines": issue #288 overrules both.

## Goals / Non-Goals

Goals: a deletion needs a recent sign-in at the provider, checked by the server; the privacy page states retention and purpose of every kind of data, values from the configuration.

Non-goals: re-authentication for any other action (sign out, rename, owner lists, links); a step-up for guests or readers (they have no account); an "export my data" feature; changing how long anything is kept.

## Decisions

### D1. Configuration

Two new fields of `Config`:
- `reauth_seconds` (u64, default 300): how recent the sign-in at the provider must be to delete an account. 0 stops the server at start with an error naming the field.
- `log_retention_days` (optional u64, default left out): how long the host keeps the server's log lines, as the operator states it (the server itself writes JSON lines to stdout and keeps nothing; the rotation is the host's). 0 stops the server with an error naming the field.

Both get a commented line in `crates/board-server/board-server.example.toml` (`reauth_seconds = 300`, `# log_retention_days = 14`); the test `the_example_file_holds_the_defaults` keeps the example and the defaults equal.

### D2. When the owner last signed in at the provider (schema version 8)

`sessions` gains two columns: `provider TEXT` (`google` or `microsoft`, the provider of the sign-in that opened the session; NULL for a row of an older schema) and `authenticated_at INTEGER` (Unix seconds of the last credential entry at the provider; NULL = unknown). A normal sign-in stores `authenticated_at` = the token's `auth_time` claim when it carries one (read with `claims.auth_time()` of the crate, after the crate's checks), else NULL: without `auth_time` the server cannot tell an old single sign-on of the provider from a credential entry, so it never guesses from the time of the callback. A sign-in whose `auth_time` lies more than 60 seconds in the future is refused (`sign-in=refused`, reason `auth-time`). Rows of schema 7 are migrated with NULL in both (their owners re-authenticate to delete).

A session is **fresh** when `authenticated_at` is not NULL and `now - authenticated_at <= reauth_seconds`. This is computed by the server on each `DELETE /auth/account`; nothing the request carries (query, header, body) can change it.

### D3. `DELETE /auth/account`

Order of checks: (1) `session::checked` exactly as today, else 403 `forbidden` (so that freshness is never revealed nor checked without the session, the CSRF token and the server's `Origin`); (2) freshness, else 403 `{"code": "reauth-required"}` with nothing changed and a log line `account-delete-reauth` (no address, name nor id); (3) the deletion of 0119 D3 unchanged. The freshness is per session: a fresh session in another browser of the same account does not make this one fresh.

### D4. The re-authentication flow

`GET /auth/{provider}/start?reauth=1&return=<path>`:
- needs the browser's session cookie of a stored, whitelisted session (`session::current`); without one it redirects to the return path with `sign-in=refused` (log `sign-in-refused`, reason `reauth-without-session`) and never to the provider;
- keeps in the pending sign-in (memory, as today) `reauth: Some(session token hash, session owner's email hash)` and `started` (the server's Unix seconds at the start); both live only server side, so a callback cannot add nor change them;
- the return path goes through `own_path` like every sign-in (a path of the server's own origin, else `/`): no open redirect, on success, refusal or a start without a session;
- adds `max_age=<reauth_seconds>` to the authorization request of both providers (OIDC Core 3.1.2.1: the provider must then return `auth_time`), and `prompt=login` for Microsoft (documented by the Microsoft identity platform: it forces the credentials). Google documents `prompt` values `none`, `consent` and `select_account` only, so the server does not send `login` to Google (an undocumented value could make Google refuse the request, and then no Google owner could delete). Google returns `auth_time` when the "Session age claims" setting of the Google Auth Platform is on (deployment note).

The `reauth` callback (same route `/auth/{provider}/callback`; the `state` tells it apart):
- the existing checks run unchanged: `state` known, unexpired, removed at first use (a replayed callback finds nothing: `sign-in=refused`, reason `state`), of the right provider, equal to the browser's sign-in cookie; the code exchanged with the PKCE verifier; the ID token checked by the crate (signature, issuer, audience, expiry, nonce; Microsoft's tenant issuer); the address verified and on the whitelist;
- the browser's session cookie must hash to the token hash kept at start (reason `browser`): a callback opened in another browser, or after a sign out, changes nothing;
- the address hash of the token must be the email hash of the session's owner (reason `other-account`): confirming another account, even a whitelisted one, makes nothing fresh and opens no session;
- the time of the re-authentication: the token's `auth_time` when present, else `started` kept at the start (D11); it must be no older than `reauth_seconds` at the callback (reason `stale`: a provider that ignored `max_age`, or a round trip without `auth_time` that took longer than `reauth_seconds`). The same rule holds for both providers;
- success: `authenticated_at` of the bound session set to that time (`Store::refresh_session(token_hash, owner_id, at)`, which changes a row only when the session is still stored, unexpired and of that owner: a session ended or an account deleted between the start and the callback is refused with reason `browser`), no new session, no new cookie, the CSRF token unchanged, no owner nor identity row created or changed, log `reauth` with the provider; redirect to the return path. Failure: redirect to the return path with `sign-in=refused` (or `sign-in=failed` when the provider is unreachable), the session unchanged.

A normal sign-in (`reauth` absent) behaves as today and stores `provider` and `authenticated_at` (D2).

Replay and CSRF summary: the re-authentication start without a session never reaches the provider and keeps nothing in memory; the `state` is single-use and bound to the browser by its cookie; the code is single-use and bound to the PKCE verifier; the token is bound to the `nonce`; the re-authentication is bound to one session of one account. A cross-site page can make a browser start a re-authentication (a top-level GET carries the `SameSite=Lax` cookie), but that only asks the owner to sign in at its provider; a fresh session still needs the CSRF token and the server's `Origin` to delete anything.

### D5. `/auth/session` names the provider

Its answer for a signed-in browser gains `provider` (`google`, `microsoft`, or null for a migrated row). It does not give the freshness: the page learns it only from the answer of the deletion.

### D6. The page

- `src/app/collab/auth.ts` (still the only module calling `/auth/`): `deleteAccount` returns `'deleted' | 'reauth' | 'failed'` (`'reauth'` for 403 with code `reauth-required`); `reauthAddress(provider)` gives `/auth/<provider>/start?reauth=1&return=%2Fdocuments%3Faccount%3Ddelete`; `readAccountMarker(location, replace)` reads and removes `account=delete` like `readSignInMarker`; `SessionInfo.provider`.
- `DocumentsPage.tsx`: on `'reauth'` it navigates to `reauthAddress(session.provider ?? first provider of the server)`; on load, the marker `account=delete` opens the dialog again, with the message "Your sign-in could not be confirmed. Your account was not deleted." when `sign-in=refused` or `sign-in=failed` is there too. The owner then confirms once more (the brief: "brings them back to the deletion dialog"; deleting with no press on the return was rejected as a deletion the person did not see).
- `DeleteAccountDialog.tsx` gains the sentence "You may be asked to sign in again to confirm." and the `reauthFailed` message; it stays without network.
- Undo: not concerned. The re-authentication and the deletion are no board gesture: nothing enters a board history (0119 D11), and the existing scenario "Deleting the account is not an undo step" stays green.

### D7. The privacy page

`GET /privacy/facts` gains `sessionDays` (`session_seconds` in days rounded up) and `logDays` (`log_retention_days`, or null). It stays public, sessionless, cookieless, without store read nor log line.

"How long" becomes a list, one item per kind of data: account (until the owner deletes it), sessions (`sessionDays`), boards (until deleted, then `trashDays` in the trash), versions (`versionDays`), images (until no board nor version names them, then `imageDays`), guest and reader links (until revoked or the board removed), log lines (`logDays`, or "The host of this server decides how long it keeps them."). "What is stored" gains one sentence (asked by the coordinator during apply, since the session now keeps it): "With each session of an owner: the provider of its sign-in and the time it last signed in at the provider, used only to confirm a deletion of the account." (French: "Avec chaque session d'un propriétaire : le fournisseur de sa connexion et l'heure de sa dernière connexion chez ce fournisseur, utilisés uniquement pour confirmer la suppression du compte."). A new section "What it is used for" (French "À quoi elles servent"), placed after "What is stored", says: "The data is used only to run the application: signing in, storing and sharing boards, and live collaboration." and "No commercial use, no advertising, no sale or transfer to third parties, no tracking or analytics." `src/app/collab/privacy.ts` reads the two new facts (missing or wrong type: session days 0 is never shown; `logDays` null).

### D8. Fake provider

`board-oidc-fake` gains an `auth_time` claim: `Identity.auth_age: Option<i64>` (`Some(0)` by default; `None` = no claim) serialised as the form field `auth_age` (`""` = now, the default; `none` = no claim; a whole number = that many seconds ago, negative for a time in the future), and a text field "Auth age" in its form. The default (now) keeps every existing test fresh. The fake does not enforce `max_age` nor `prompt`: tests assert what the server sends from the `Location` of the start.

### D9. Layering and shells

No new crate, module or dependency. `board-server` still never uses `board-core`; `board-oidc-fake` stays a dev-dependency. `src/layering.test.ts` unchanged (auth.ts and privacy.ts keep their routes). Nothing goes through the `HostAdapter`: the online server only; the desktop app shows neither the privacy page nor Delete my account.

### D10. Tests

Server: `cargo test -p board-server --test config` (fields), `--test account` (freshness, re-authentication, `reauth-required`), `--test auth` (`provider`, `auth_time`), `--test privacy` (facts), `cargo test -p board-oidc-fake` if needed. Page: `npm run test:unit` (`auth.test.ts`, `privacy.test.ts`, dictionaries), `e2e/account-deletion.spec.ts`, `e2e/privacy.spec.ts` (own servers through `startSignedIn`; Playwright env `TTUFX_PORT=5191 TTUFX_SERVER_PORT=7181 TTUFX_SERVED_PORT=7183`).

### D11. A provider that gives no `auth_time` (owner decision to confirm)

The brief asks the server to verify `auth_time` "when present"; it does not say what happens when the provider gives none, which is Google's default (its "Session age claims" setting is off unless the operator turns it on). Chosen reading, the simplest that keeps deletion possible for every owner while the server alone judges freshness: on a **re-authentication** callback without `auth_time`, the server takes the time it recorded at the start of that re-authentication (`started`, kept in its memory, never read from the request) as the time of the sign-in, and refuses the callback when that time is already older than `reauth_seconds`. The start time is a lower bound of any credential entry of the round trip, so freshness is never overstated; the round trip itself is bound to the browser (`state` and its cookie), the session (its token hash) and the account (its address hash), single-use and protected by PKCE and `nonce`. A **normal** sign-in without `auth_time` stays unknown (stale), since no `max_age` was asked.

Alternative (rejected for now, owner to confirm): fail closed, refusing a re-authentication without `auth_time` from Google (reason `no-auth-time`), so that a Google owner can delete its account only once the operator has turned "Session age claims" on. Stronger (it proves a credential entry), but deletion is impossible on a Google deployment left at its default, and a forgotten setting turns into an owner who cannot erase its data. A middle option, also open: send `prompt=select_account` to Google on a re-authentication, which forces at least an explicit choice of account at Google (not the password).

## Risks / Trade-offs

- A provider that sends no `auth_time` and ignores `max_age` (Google without "Session age claims", if its own session is still open in the browser) may complete the round trip without asking for the credentials: the server then knows only that the owner went through the provider, with the same account, from the same browser and session, within `reauth_seconds`. See D11 for the alternative. With `auth_time` the check is exact; the deployment note recommends turning "Session age claims" on.
- Every existing session is stale after the migration, and a sign-in without `auth_time` is stale from the start: those owners re-authenticate once to delete. Acceptable for a rare, final action.
- `reauth_seconds` measures from the credential entry, not from the callback: a slow owner who waits more than five minutes in the dialog re-authenticates again.

## Choices made without the owner (to confirm)

- During apply, `deleteAccount` kept its boolean in the stub of task 10.2 and was widened to `'deleted' | 'reauth' | 'failed'` only by the implementation of 11.2, after its failing test (a stub never changes behaviour); the two existing assertions of `auth.test.ts` were updated in the test commit.
- "How long" items read "A session: 30 days." and so on; the log item without `log_retention_days` reads "The server's log lines. The host of this server decides how long it keeps them."

- Freshness unknown (no `auth_time`) on a normal sign-in counts as stale, not as "now".
- The re-authentication must confirm the same account (same address); another whitelisted account is refused rather than switched to.
- `prompt=login` only for Microsoft; `max_age` for both.
- A re-authentication without `auth_time` counts from its start when it comes back within `reauth_seconds` (D11), for both providers.
- After the return, the owner presses Delete my account once more; the page never deletes on its own on arrival.
- `log_retention_days` is a number of days stated by the operator; the server does not rotate logs itself.
- The purpose section is a section of its own ("What it is used for"), not a sentence of "What is stored".
