# Tasks

Strict TDD (AGENTS.md, Workflow; `.agents/skills/opencode-batch/scripts/tdd-protocol.md`): each "Write the failing test" task is committed alone with its `Red:` line after it was seen failing for the right reason (an assertion, a missing route, field or element; never a compile error of the test itself: add the minimal stub signature in the test commit only when Rust needs it to compile, as the protocol allows); each "Implement" task is committed alone with its `Green:` line. Test names are `<Requirement> › <Scenario>` exactly as in the delta specs. Security-sensitive change: every Red command is replayed by the coordinator.

## 1. Keep the existing tests on the address trust

- [ ] 1.1 Write the failing test `An owner join needs a signed-in owner › A server that trusts addresses gives the owner role without a session` in `crates/board-server/tests/owner.rs` (a config with `trust_address_roles = true`, a join without cookie, the welcome role and the start log line). Run `cargo test -p board-server --test owner`; expected failure: `Config::parse` refuses the unknown field `trust_address_roles`.
- [ ] 1.2 Implement it: the field `trust_address_roles` (default false) in `config.rs`, `board-server.example.toml`, `board-server.docker.toml` (explicit `false`); the `address-roles-trusted` warn at start; `tests/common::config()` sets it true so every existing test keeps its meaning; `e2e/live-sync/board-server.toml`, `e2e/helpers/server.ts` (default on, an option to leave it out) and `scripts/dev-online.toml` set it true.
- [ ] 1.3 Write the failing test `An owner join needs a signed-in owner › A join without a session is refused` (a server with a provider entry and the default trust). Run `cargo test -p board-server --test owner`; expected failure: the welcome gives the role owner instead of the error `sign-in-required`.
- [ ] 1.4 Implement it: without trust, a join asking for the owner role and carrying no session gets `sign-in-required` and a close, and stores nothing.
- [ ] 1.5 Write the failing test `An owner join needs a signed-in owner › A guest still joins by the address`. Run `cargo test -p board-server --test owner`; expected: passes at once after 1.4 (commit as a guard and say so) or fails on the role.
- [ ] 1.6 Implement it only if 1.5 failed.

## 2. Configuration of the sign-in

- [ ] 2.1 Write the failing tests `Every limit comes from the configuration file › The sign-in fields take their defaults`, `› A whitelist entry takes the quota of its kind`, `› Two admin entries stop the server`, `› An issuer without https stops the server` in `crates/board-server/tests/config.rs` (the last two through the binary, like `› An unknown field stops the server`). Also update `› A missing field takes its default` to its new GIVEN (`trust_address_roles = true`). Run `cargo test -p board-server --test config`; expected failure: unknown fields `public_url`, `providers`, `session_seconds`, `max_pending_sign_ins`, and `owners` entries refused as strings.
- [ ] 2.2 Implement it: `public_url`, `providers.{google,microsoft}` (`issuer`, `client_id`, `client_secret`), `session_seconds`, `max_pending_sign_ins`, `[[owners]]` (`email`, `admin`, `quota_bytes`) with the checks of design D7 and a message naming the field; the example and Docker files documented with placeholders only.

## 3. The fake provider (dev-only crate)

- [ ] 3.1 Write the failing test `crates/board-core/tests/layering.rs` row for `board-oidc-fake` (allowed dependencies of design D9, never a dependency of `board-core`, `board-wasm` nor of `board-server` outside dev-dependencies). Run `cargo test -p board-core --test layering`; expected failure: the crate listed in the test is missing from the workspace.
- [ ] 3.2 Implement it: `crates/board-oidc-fake` (library `start()` and binary `--port`), RSA key drawn at start, discovery, JWKS, `/authorize` form (e-mail, subject, name, verified, fault), `/token`, two issuers (`google`, `microsoft` with `{tenantid}`); `opt-level = 3` for its big-number crates in the dev profile. Tooling, not product behavior: a smoke test in the crate (`cargo test -p board-oidc-fake`) that a token it issues verifies against its own JWKS.

## 4. Sign-in flow (server)

- [ ] 4.1 Write the failing tests in `crates/board-server/tests/auth.rs`, with a `sign_in(server, fake, email, provider)` helper in `tests/common`: `Owners sign in with Google or Microsoft › Signing in with Google brings the owner back to the board` and `› Signing in with Microsoft brings the owner back to the board` (server level: the callback redirects to the return path with a session cookie, and a join with that cookie and the right `Origin` gives the role owner). Run `cargo test -p board-server --test auth`; expected failure: `/auth/google/start` answers 404.
- [ ] 4.2 Implement it: `oidc.rs` (discovery and JWKS cache, PKCE, token exchange with `reqwest`/`rustls`, ID token check with `jsonwebtoken`), routes `/auth/{provider}/start` and `/callback` (design D3), pending sign-ins in memory with the sign-in cookie, schema version 3 (`meta`, `owners`, `identities`, `sessions`), `session.rs`, the owner join of design D6 for a known owner; the dependency rows of `layering.rs`.
- [ ] 4.3 Write the failing tests `Owners sign in with Google or Microsoft › The same address through both providers is one owner`. Run `cargo test -p board-server --test auth`; expected failure: two owner rows, or `not-owner` on the second join.
- [ ] 4.4 Implement it: the owner found by e-mail hash, the second identity linked to it.

## 5. Whitelist and verified e-mail

- [ ] 5.1 Write the failing unit tests of `verified(kind, claims)` (Google `email_verified`, Microsoft `xms_edov`, personal tenant, missing claims) in `crates/board-server/src/oidc.rs` (design D2) and the server tests `Only the addresses of the whitelist become owners › An address outside the whitelist is refused with a clear page` (server level: redirect to `?sign-in=refused`, no cookie, no row), `› An unverified address is refused`, `› The whitelist ignores case and spaces`, `› An address taken off the whitelist loses its sessions` (restart on the same data directory with another whitelist). Run `cargo test -p board-server`; expected failure: a session cookie is set for a non-listed or unverified address / a match fails on case.
- [ ] 5.2 Implement it: `whitelist.rs` (normalisation, salted hash, map hash → entry at start), the verified rule, the refusal redirect, the whitelist check on every owner join.

## 6. Checks of the provider's answer

- [ ] 6.1 Write the failing tests `The sign-in checks the answer of the provider › A callback with an unknown state is refused`, `› A callback in another browser is refused`, `› A token for another client is refused`, `› A token with a wrong signature is refused`, `› A token with another nonce is refused`, `› A return address of another origin is not followed` (the fake's fault selector). Run `cargo test -p board-server --test auth`; expected failure: a session is set or the redirect goes to the given address (commit as guards the ones 4.2 already satisfies, and say which).
- [ ] 6.2 Implement what fails.

## 7. Personal data

- [ ] 7.1 Write the failing tests `The server keeps the least personal data › The database holds no e-mail address` (every file of the data directory, the address in lower and upper case), `› The hash is salted per server`, `› The logs hold no e-mail address` (events `sign-in`, `sign-in-refused`, `sign-out`). Run `cargo test -p board-server --test auth`; expected failure: the events are missing from the logs (and any leak found).
- [ ] 7.2 Implement it: the log events with provider and reason only.

## 8. Session cookie and lifetime

- [ ] 8.1 Write the failing tests `The session lives in a protected cookie › The database does not hold the token` and `› A session ends after its lifetime` (server level: `session_seconds = 1`, a join after 2 seconds gets `sign-in-required`), and the attribute check of `› The session cookie is HttpOnly, Secure and Lax` on the `Set-Cookie` header. Run `cargo test -p board-server --test auth`; expected failure: an attribute missing or the expired session accepted.
- [ ] 8.2 Implement it: cookie attributes, hashed token, expiry check, removal of expired rows by the collection task.

## 9. Owner of a board

- [ ] 9.1 Write the failing tests `A board belongs to the owner who creates it › A new board belongs to the owner who opens it`, `› The board of another owner is refused`, `› The admin owns the boards made before sign-in` (a version 2 database fixture built by the test with an older schema), `› An owner beyond its number of documents is refused`, and `An owner join needs a signed-in owner › A join with a session from another origin is refused` in `crates/board-server/tests/owner.rs`. Run `cargo test -p board-server --test owner`; expected failure: the role owner given where `not-owner`, `too-many-documents` or `sign-in-required` is expected.
- [ ] 9.2 Implement it: `documents.owner` set at creation, `''` mapped to the admin entry's owner, the count per owner, the `Origin` check of the upgrade.

## 10. CSRF, sign out and display name (server)

- [ ] 10.1 Write the failing tests `State-changing requests are protected against cross-site requests › A sign out without the token is refused`, `› A change of name from another origin is refused`, and `An owner signs out › The cookie of an ended session no longer works` (server level). Run `cargo test -p board-server --test auth`; expected failure: `/auth/sign-out` and `/auth/name` answer 404.
- [ ] 10.2 Implement it: `GET /auth/session`, `POST /auth/name` (trim, 1 to 80 characters, else 400 `bad-name`), `POST /auth/sign-out`, the CSRF and `Origin` checks, `account` in the owner's welcome.

## 11. Quotas per owner

- [ ] 11.1 Write the failing test `Uploads stay within the quota of the document's owner and the free disk › Each owner has the quota of its whitelist entry` in `crates/board-server/tests/media.rs`. Run `cargo test -p board-server --test media`; expected failure: A receives 201 (the admin quota is used for every document).
- [ ] 11.2 Implement it: `quota_of(owner)` reads the whitelist entry of the owner (the owner quota for an owner off the list).

## 12. The page: screens and client (Vitest first)

- [ ] 12.1 Write the failing Vitest tests in `src/app/account/*.test.ts`: the sign-in marker of the address (`sign-in=refused|failed`, removed after reading), the return path built from the page address, the screen language from `navigator.language`; and in `src/app/collab/client.test.ts`: `sign-in-required`, `not-owner` and `too-many-documents` end the connection without reconnecting. Run `npx vitest run src/app/account src/app/collab`; expected failure: missing module / a reconnection is scheduled.
- [ ] 12.2 Implement it: the pure functions of `src/app/account/`, the terminal join errors in `client.ts`, the `src/layering.test.ts` row for `src/app/account/`.
- [ ] 12.3 Write the failing e2e tests in `e2e/owner-auth.spec.ts` (fake provider binary and a dedicated served server started by the test, page on `http://localhost:<port>`): `Owners sign in with Google or Microsoft › An owner without a session sees the sign-in screen`, `› Signing in with Google brings the owner back to the board` (with a second owner tab receiving the Post-it), `› Signing in with Microsoft brings the owner back to the board`. Run `npx playwright test e2e/owner-auth.spec.ts --project=chromium`; expected failure: the sign-in screen is not found.
- [ ] 12.4 Implement it: `SignInScreen` and its wiring in the online page (providers from `/auth/session`).
- [ ] 12.5 Write the failing e2e tests `Only the addresses of the whitelist become owners › An address outside the whitelist is refused with a clear page` (page and no cookie through `context.cookies()`), `The session lives in a protected cookie › The session cookie is HttpOnly, Secure and Lax` (cookie flags through `context.cookies()`, `document.cookie`), `› A session ends after its lifetime`, `The page explains a board of another owner › The board of another owner is explained`. Run the same command; expected failure: the refusal or owner screen is not found / a reconnection happens.
- [ ] 12.6 Implement it: the refusal screen, `OwnerScreen`.

## 13. Account menu, sign out, display name (page)

- [ ] 13.1 Write the failing e2e tests `An owner signs out › Signing out shows the sign-in screen`, `An owner has a display name it can change › The display name comes from the provider`, `› The owner changes the display name`, `› A later sign-in keeps the changed name`, `› An empty name is refused`. Run `npx playwright test e2e/owner-auth.spec.ts --project=chromium`; expected failure: the account button is not found.
- [ ] 13.2 Implement it: `AccountMenu` in the top bar (online signed-in owner only), the name field (Enter stores, empty keeps the previous), Sign out with the CSRF token.
- [ ] 13.3 Undo/redo impact: write the failing e2e test `An owner has a display name it can change › The name change is not an undo step`. Run the same command; expected: passes at once if no history entry is made (commit as a guard and say so), else fails on the board after undo.
- [ ] 13.4 Implement it only if 13.3 failed (keep the account actions out of the history).

## 14. Texts in both languages

- [ ] 14.1 Write the failing tests `The sign-in screens are named in both languages › The sign-in screen is written in English`, `› The sign-in screen is written in French`, `› The refusal screen is written in both languages`, `› The screen of another owner's board is written in both languages`, `› The screen of too many boards is written in both languages` (e2e, Playwright `locale`), `› The sign-in words are in both dictionaries` (Vitest on `src/i18n/`), and `The account menu is named in both languages › The account menu follows the language` (e2e). Run `npx vitest run src/i18n` and `npx playwright test e2e/owner-auth.spec.ts --project=chromium`; expected failure: missing keys / English text in a French browser.
- [ ] 14.2 Implement it: the keys in `src/i18n/` (fr, en), the language choice of the screens.

## 15. Documentation and gate

- [ ] 15.1 Write the decision record `docs/decisions/NNNN-owner-auth.md` (next free number) and its row in `docs/decisions/README.md`; update `AGENTS.md` (online boards: sign-in, `trust_address_roles`, the fake provider, the new crate in Layers) and the deployment notes (OAuth client registration, redirect addresses, `xms_edov`).
- [ ] 15.2 Run the gate: `npm run lint`, `npm run lint:rust`, `npm run typecheck`, `npm run test:core`, `npm run test:unit`, `npx playwright test e2e/owner-auth.spec.ts e2e/live-sync.spec.ts e2e/online-client.spec.ts e2e/online-images.spec.ts --project=chromium`, then the full `npm run test:e2e`; check that no real e-mail address, IP address or secret was added (`rg` on the diff).
