# Tasks

Strict TDD (AGENTS.md, Workflow; `.agents/skills/opencode-batch/scripts/tdd-protocol.md`): each "Write the failing test" task is committed alone with its `Red:` line after it was seen failing for the right reason (an assertion on a status, a code, a header, a row count, a log line or an element; never a compile error). Test helpers and shells come first, in commits of their own with a `Helper:` line, so that every Red compiles and fails on an assertion. Where a test needs a product symbol not written yet, a separate commit adds only the empty minimum (`todo!()` in Rust, `throw new Error('not implemented')` in TypeScript) with a `Stub:` line, before the test commit; a stub never returns a neutral value. Each "Implement" task is committed alone with its `Green:` line. A test that passes at once is committed as a guard and its Red line says so and why. Test names are `<Requirement> › <Scenario>` exactly as in the delta specs. Security-sensitive: every Red is replayed by the coordinator (`red-check.sh`).

Part A proves every server behaviour (configuration, freshness, re-authentication, facts) and ends at the stop point 9. Part B is the page.

Test levels: configuration → `cargo test -p board-server --test config`; sessions and sign-in → `cargo test -p board-server --test auth`; freshness and re-authentication → `cargo test -p board-server --test account`; facts → `cargo test -p board-server --test privacy`; page logic → `npm run test:unit`; page → `npx playwright test e2e/privacy.spec.ts e2e/account-deletion.spec.ts --project=chromium` with `TTUFX_PORT=5191 TTUFX_SERVER_PORT=7181 TTUFX_SERVED_PORT=7183` (each spec starts servers of its own through `startSignedIn` of `e2e/helpers/auth.ts`). Time-based tests use `reauth_seconds` of 1 or 2 and waits of 2 or 3 seconds. Test addresses use `example.test` only.

# Part A: the server

## 1. Helpers and shells (no product behaviour)

- [x] 1.1 Helper: `crates/board-oidc-fake` gains the `auth_time` claim (design D8): `Identity.auth_age: Option<i64>` (default `Some(0)`, now), the form field `auth_age` (`""` now, `none` no claim, a whole number of seconds ago, negative in the future) and its "Auth age" text field. The server does not read `auth_time` yet, so every existing test stays green: run `cargo test -p board-server --test auth --test account` (all pass). Commit with a `Helper:` line.
- [x] 1.2 Helper: `crates/board-server/tests/common/auth.rs` gains `sign_in_identity(addr, fake, provider, &Identity) -> Signed` (a sign-in with a chosen identity, its cookie and CSRF token), `start_reauth(addr, provider, back, cookie) -> (status, location, sign-in cookie)`, `delete_account(addr, cookie, csrf, origin: Option<&str>, path, extra headers, body) -> (status, code)`, and `log_lines` reuse as in `tests/account.rs`. No new test. Run `cargo test -p board-server --test account` (all pass). Commit with a `Helper:` line.

## 2. Configuration

- [x] 2.1 Write the failing tests `Every limit comes from the configuration file › The sign-in fields take their defaults` (updated: `reauth_seconds` is 300 and `log_retention_days` left out) and `… › The re-authentication delay and the log retention are read` in `crates/board-server/tests/config.rs`, written against the `Debug` text of the parsed `Config` (they compile before the fields exist). Run `cargo test -p board-server --test config`; expected failure: the assertion on the `Debug` text (no field `reauth_seconds`), and the file setting the fields refused as holding an unknown field (assertion on `Ok`).
- [x] 2.2 Implement it: `reauth_seconds` (default 300) and `log_retention_days` (optional) in `Config` (design D1), and their lines in `crates/board-server/board-server.example.toml` (`the_example_file_holds_the_defaults` stays green).
- [x] 2.3 Write the failing tests `… › A re-authentication delay of zero is refused` and `… › A log retention of zero days is refused` (written after 2.2 on purpose: before the fields exist, the unknown-field error already names them and the tests would pass for the wrong reason). Run `cargo test -p board-server --test config zero`; expected failure: both files are accepted (assertion on `Err`).
- [x] 2.4 Implement it: 0 refused for both fields, with an error naming the field (design D1).

## 3. What a session records

- [x] 3.1 Write the failing test `A session knows when its owner signed in at the provider › The session names its provider` in `crates/board-server/tests/auth.rs` (the member set of `/auth/session` compared: `signedIn`, `name`, `csrf`, `providers`, `provider`). Run `cargo test -p board-server --test auth session_names_its_provider`; expected failure: the answer has no `provider` member (assertion).
- [x] 3.2 Implement it: schema version 8 of `board-server.sqlite` (`sessions.provider TEXT`, `sessions.authenticated_at INTEGER`, both NULL for older rows; design D2), `create_session` stores the provider, `Session` reads it, `session::info` gives it. `authenticated_at` stays NULL until 4.2.
- [x] 3.3 Write the failing test `A session knows when its owner signed in at the provider › A token from the future is refused` (fake `auth_age = -3600`). Run `cargo test -p board-server --test auth token_from_the_future`; expected failure: the callback redirects to the return path without `sign-in=refused` and sets a session cookie (assertions).
- [x] 3.4 Implement it: read `claims.auth_time()` after the crate's checks; more than 60 seconds ahead → `Outcome::Refused("auth-time")` (design D2).

## 4. Freshness of a deletion (checked by the server, never by the page)

- [x] 4.1 Write the failing tests `Deleting an account needs a recent sign-in at the provider › A deletion long after the sign-in asks for a fresh one`, `… › A sign-in without `auth_time` is not fresh`, `… › A sign-in whose `auth_time` is old is not fresh`, `… › A request cannot claim freshness` and `… › A fresh session elsewhere does not make a session fresh` in `crates/board-server/tests/account.rs`. Run `cargo test -p board-server --test account fresh`; expected failure: the deletions are answered 204, not 403 `reauth-required` (assertion on status and code).
- [x] 4.2 Implement it: a normal sign-in stores `authenticated_at` = `auth_time` or NULL, never the callback time (design D2); `account::delete` checks freshness after `session::checked` and before any change (design D3), answering 403 `reauth-required` and logging `account-delete-reauth` without address, name nor id. Every existing test of `tests/account.rs` stays green (the fake's default `auth_time` is now).
- [x] 4.3 Write the test `Deleting an account needs a recent sign-in at the provider › Freshness is not told without the token and the origin`. Run `cargo test -p board-server --test account freshness_is_not_told`; expected to pass at once after 4.2 (guard: it pins the order of the checks, design D3, so that a later refactor never answers `reauth-required` to a request without the CSRF token or with another `Origin`): commit it as a guard and say so; if it fails, its own Green follows.

## 5. Re-authentication: the start

- [x] 5.1 Write the failing tests `An owner re-authenticates at its provider › A re-authentication asks the provider for a fresh sign-in` (the query of the `Location` parsed: `max_age`, `prompt`) and `… › A re-authentication without a session goes nowhere`. Run `cargo test -p board-server --test account reauth_start`; expected failure: the `Location` holds no `max_age` nor `prompt`, and the start without a session redirects to the provider (assertions).
- [x] 5.2 Implement it: `start` reads `reauth=1`; without `session::current` it redirects to the return path with `sign-in=refused` and no sign-in cookie; else `Pending.reauth = Some((session token hash, owner email hash))` and the authorization request gets `max_age` (`set_max_age`) for both providers and `prompt=login` (`add_prompt(CoreAuthPrompt::Login)`) for Microsoft (design D4). The flag is kept server side only.

## 6. Re-authentication: the callback

- [x] 6.1 Write the failing test `An owner re-authenticates at its provider › A re-authentication makes the session fresh` (sessions counted with `common::count`, log lines captured, A's address searched in them). Run `cargo test -p board-server --test account reauth_makes_fresh`; expected failure: the callback sets a new session cookie and stores one more session, and the deletion with the first cookie is answered 403 `reauth-required` (assertions).
- [x] 6.2 Implement it: a callback whose pending sign-in has `reauth` opens no session; it sets `authenticated_at` of the bound session (`Store::refresh_session(token_hash, owner_id, at)`, a change only to a stored, unexpired session of that owner) to `auth_time`, else to `started` kept at the start (design D11; `Pending.started` added here); logs `reauth` with the provider; redirects to the return path with the sign-in cookie cleared only (design D4).
- [x] 6.3 Write the failing tests `An owner re-authenticates at its provider › A re-authentication without `auth_time` that comes back late is refused`, `… › A re-authentication whose `auth_time` is old is refused`, `… › A re-authentication as another account is refused` and `… › A re-authentication callback with another session is refused`. Run `cargo test -p board-server --test account reauth_refused`; expected failure: the callbacks redirect without `sign-in=refused` (all four), and the deletion of A is answered 204 in the third and fourth (assertions).
- [x] 6.4 Implement it: the browser's session cookie must hash to the bound token hash and the bound session must still be stored and unexpired (reason `browser`), the token's address hash must equal the bound owner's (reason `other-account`), and the time of the re-authentication (`auth_time`, else `started`) no older than `reauth_seconds` at the callback (reason `stale`); every refusal leaves the sessions, owners and identities as they were and redirects with `sign-in=refused` (design D4, D11).
- [x] 6.5 Write the tests `An owner re-authenticates at its provider › A re-authentication without `auth_time` counts from its start` and `… › A replayed re-authentication callback is refused`. Run `cargo test -p board-server --test account reauth_guard`; expected to pass at once after 6.4 (guards: the first pins the rule of design D11 for both providers against a later "always require auth_time", which would make deletion impossible on a Google deployment at its default; the second pins the single use of the `state`, which the pending map already gives): commit them as guards and say so; if one fails, its own Green follows.

## 7. Privacy facts

- [x] 7.1 Write the failing tests `The server gives the facts of the privacy page from its configuration › The facts come from the configuration` and `… › A server without a contact gives none`, updated in `crates/board-server/tests/privacy.rs` to the modified scenarios (the exact member set now with `sessionDays` and `logDays`). Run `cargo test -p board-server --test privacy`; expected failure: the member set lacks `sessionDays` and `logDays` (assertion).
- [x] 7.2 Implement it: `privacy::facts` gives `sessionDays` and `logDays` (design D7), still without session, cookie, store read nor log line.

## 8. Server review

- [x] 8.1 Refactor if needed (no behaviour change): the reauth branch of `callback` in a function of its own; comments name design D2 to D4.
- [ ] 8.2 Run `npm run lint:rust` and `npm run test:core` (all green); `crates/board-core/tests/layering.rs` unchanged and green.
- [ ] 8.3 No regression of the page with Part A alone: run `npm run build`, then `TTUFX_PORT=5191 TTUFX_SERVER_PORT=7181 TTUFX_SERVED_PORT=7183 npx playwright test e2e/account-deletion.spec.ts e2e/privacy.spec.ts e2e/owner-auth.spec.ts --project=chromium` (all green, unchanged: the fake's default `auth_time` is now and `reauth_seconds` defaults to 300, so the current deletion flow still deletes; the extra members of `/auth/session` and `/privacy/facts` are ignored by the page).

## 9. STOP POINT (end of Part A)

- [ ] 9.1 Stop here and report: the server part is complete and green, and the page works unchanged on it (8.3); until Part B, a real owner whose session is stale sees "Your account could not be deleted. Try again." (the 403 `reauth-required` read as a refusal), which is why Part A never leaves the branch alone; the coordinator reviews the server diff (`signin.rs`, `session.rs`, `account.rs`, `store.rs`, `config.rs`) and replays every Red of Part A with `red-check.sh` before Part B starts. No page file is touched before this point.

# Part B: the page

## 10. Helpers and shells

- [ ] 10.1 Helper: `e2e/helpers/auth.ts` `confirmAtProvider` gains `fields.authAge` (fills "Auth age"); `startSignedIn` already takes extra TOML lines (`reauth_seconds = 2`, `log_retention_days = 14`). Run `npx playwright test e2e/account-deletion.spec.ts --project=chromium` (all pass). Commit with a `Helper:` line.
- [ ] 10.2 Stub: `reauthAddress` and `readAccountMarker` in `src/app/collab/auth.ts` throwing `not implemented`, `SessionInfo.provider?: string | null`, and the return type of `deleteAccount` widened to `'deleted' | 'reauth' | 'failed'` with its present behaviour mapped (`true` → `'deleted'`, `false` → `'failed'`) and its callers adjusted; `PrivacyFacts.sessionDays`/`logDays` typed. Commit with a `Stub:` line (the `deleteAccount` mapping keeps every existing test green: run `npm run test:unit`).

## 11. Page logic (Vitest)

- [ ] 11.1 Write the failing tests in `src/app/collab/auth.test.ts`: `deleteAccount` gives `'reauth'` for 403 `{"code":"reauth-required"}`, `'failed'` for 403 `forbidden`; `reauthAddress('microsoft')` is `/auth/microsoft/start?reauth=1&return=%2Fdocuments%3Faccount%3Ddelete`; `readAccountMarker` reads and removes `account=delete` and keeps `sign-in` for `readSignInMarker`; `readSession` keeps `provider`. Run `npx vitest run src/app/collab/auth.test.ts`; expected failure: `'failed'` received instead of `'reauth'`, and the stubs throw `not implemented`.
- [ ] 11.2 Implement it (design D6).
- [ ] 11.3 Write the failing test in `src/app/collab/privacy.test.ts`: `readPrivacyFacts` keeps `sessionDays` and `logDays` (null when missing or not a number). Run `npx vitest run src/app/collab/privacy.test.ts`; expected failure: `undefined` received.
- [ ] 11.4 Implement it.
- [ ] 11.5 Write the failing tests `The privacy page is written in both languages › The privacy words are in both dictionaries` and `The account deletion is written in both languages › The account deletion words are in both dictionaries` (updated to list the new keys: the purpose section, each retention item, the host-decides text, the dialog note, the re-authentication refusal) and `The account deletion is written in both languages › The re-authentication messages are written in French`, in the dictionary tests of `src/i18n/`. Run `npx vitest run src/i18n`; expected failure: the new keys are missing (assertion).
- [ ] 11.6 Implement it: the keys in `src/i18n/en.ts` and `fr.ts` with the texts of the delta specs (design D7 for the English, the French of the i18n scenarios).

## 12. The privacy page

- [ ] 12.1 Write the failing tests `The privacy page tells what the server keeps › The privacy page tells what is stored` (updated: the section "What it is used for"), `… › The privacy page tells how long each kind of data is kept`, `… › A server that states no log retention leaves it to the host`, `… › The privacy page tells what the data is used for`, `The privacy page is written in both languages › The privacy page is written in English` and `… › The privacy page is written in French` (updated) and `… › The purpose of the data is written in French` in `e2e/privacy.spec.ts`, and `The server gives the facts…` unchanged. Run `TTUFX_PORT=5191 TTUFX_SERVER_PORT=7181 TTUFX_SERVED_PORT=7183 npx playwright test e2e/privacy.spec.ts --project=chromium`; expected failure: the heading "What it is used for" and the retention items are not found (locator assertions).
- [ ] 12.2 Implement it: `PrivacyPage.tsx` (the purpose section after "What is stored", "How long" as a list, the log item from `logDays`), no network call besides `readPrivacyFacts`.

## 13. The deletion through a re-authentication

- [ ] 13.1 Write the failing tests `An owner deletes its account from the documents page › An old sign-in is confirmed at the provider before the deletion` and `… › A re-authentication as another account deletes nothing` in `e2e/account-deletion.spec.ts` (servers with `reauth_seconds = 2`; the wait of 3 seconds as `page.waitForTimeout`, the only way to age a sign-in at the server). Run `TTUFX_PORT=5191 TTUFX_SERVER_PORT=7181 TTUFX_SERVED_PORT=7183 npx playwright test e2e/account-deletion.spec.ts --project=chromium -g "re-authentication|old sign-in"`; expected failure: after the first confirmation the dialog shows "Your account could not be deleted. Try again." and the provider's form is never shown (locator assertion).
- [ ] 13.2 Implement it: `DocumentsPage.tsx` navigates to `reauthAddress(session.provider ?? providers[0])` on `'reauth'`, reads the `account=delete` marker at load to open the dialog, with the refusal message when `sign-in=refused` or `failed` came back; `DeleteAccountDialog.tsx` shows the note and the `reauthFailed` message (no network call; design D6).
- [ ] 13.3 Undo/redo: no new board gesture; run `… -g "not an undo step"` (the existing `Deleting the account is not an undo step` stays green) and say so in the Green report.
- [ ] 13.4 Run the whole `e2e/account-deletion.spec.ts`, `e2e/privacy.spec.ts` and `e2e/owner-auth.spec.ts` (all green: the fake's default `auth_time` keeps the earlier scenarios fresh).

## 14. Decision and gate

- [ ] 14.1 Write `docs/decisions/0124-privacy-reauth-retention.md` (design D1 to D10, deployment notes: Google "Session age claims" in the Google Auth Platform, Microsoft `prompt=login`, `reauth_seconds` and `log_retention_days` in `/data/board-server.toml`; the choices of 0119 it overrules; the choices made without the owner) and its row in `docs/decisions/README.md`.
- [ ] 14.2 Gate: `npm run lint`, `npm run lint:rust`, `npm run typecheck`, `npm run test:core`, `npm run test:unit`, then the full `npm run test:e2e` with the Playwright environment above; all green.
