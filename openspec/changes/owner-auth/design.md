# Design

## Context

See proposal.md (Why). Current state, observed in the code:

- `crates/board-server/src/rights.rs` reads the role from the join query (`Role::from_query`): no role or `role=owner` is an owner (decision 0107, D6, "the address is trusted").
- `crates/board-server/src/config.rs` already holds `owners: Vec<String>` and `max_documents_per_owner` (read for later, unused), `admin_quota_bytes` and `owner_quota_bytes`.
- `store.rs` is at schema version 2: `documents.owner` exists and is `''` (the admin account) for every document (decision 0109, D5, D11).
- A join refusal is an `{"t":"error","code":…}` frame followed by a close (`lib.rs`, `participate`); the page (`src/app/collab/client.ts`) reconnects with a backoff after any close.
- The page of an online board is the web build, served by the board-server (`web_root`) in production; `?board=` takes a WebSocket address or a bare name resolved on the page's host. Under the server's policy, `connect-src 'self' wss:`.
- Tests: `crates/board-server/tests/common` builds in-process servers from `Config::default()`; `e2e/helpers/server.ts` (`startServer(extra)`) starts a dedicated server binary; the Playwright config starts a shared server for `live-sync` (Vite page on `localhost`, server on `127.0.0.1`) and a served page (`start-served.sh`).

## Goals / Non-Goals

**Goals:**
- Owner sign-in in the server itself, testable end to end with a fake provider.
- No e-mail address in clear in the database or the logs.
- The existing tests and `npm run dev:online` keep running without a provider, through an explicit opt-in.

**Non-Goals:**
- Guest links and the end of address-trusted guest and reader roles (#247); several owners on one document; an owner home page listing documents; Apple; e-mail and password; refresh tokens or any call to the provider after the sign-in (we only need the identity once).
- The desktop app: it never signs in (it has no online documents in this batch). No `HostAdapter` function is added: everything of this change happens in the web page and the server; the shell is untouched.

## Decisions

### D1. OpenID Connect in the server, by hand on two small libraries

Authorization code flow with PKCE (`S256`), `state` and `nonce`, confidential client (`client_secret_post`), scopes `openid email profile`. The server fetches the provider's discovery document (`<issuer>/.well-known/openid-configuration`) and its JWKS lazily at the first sign-in, caches them, and refetches the JWKS once when a token names an unknown `kid`. The ID token is checked: signature (RS256 only, the algorithm of Google and Microsoft), `iss`, `aud` equal to the client id, `exp` (60 s of leeway), `nonce` equal to the one of the pending sign-in.

- Libraries: `reqwest` (default features off, `rustls-tls`, `json`) for the two HTTPS calls (token, discovery/JWKS), `jsonwebtoken` (`rust_crypto` backend) for the verification, `sha2` + `hmac` for hashes, `base64` for tokens. All pure Rust, no system library (the Docker image stays static).
- Rejected: the `openidconnect` crate (complete but large and generic, a heavier dependency tree for two providers); skipping the signature check because the token comes straight from the token endpoint over TLS (allowed by OIDC Core 3.1.3.7, but the review of a security change is simpler with the full check, and the fake provider would then need TLS); an identity provider container (excluded by the owner).
- Microsoft (`common` endpoint): its discovery `issuer` holds the placeholder `{tenantid}`; the expected issuer of a token is that template with the token's `tid` claim. Google: the issuer is fixed.

### D2. Which e-mail is trusted

The whitelist is matched against the `email` claim only when the provider states it verified: Google, `email_verified == true`; Microsoft, `xms_edov == true` (the optional claim "email domain owner verified", to enable in the app registration) or the personal-account tenant `9188040d-6c67-4c5b-b112-36a304b66dad` (Microsoft accounts' addresses are verified by Microsoft). Anything else is refused as unverified. This blocks the known attack where a Microsoft tenant sets any `email` on its own users. The fake provider sets `email_verified` (both kinds) so the rule is one function `verified(kind, claims)` with a unit test per branch.

### D3. Routes

| Route | Method | Purpose |
| --- | --- | --- |
| `/auth/{provider}/start?return=<path>` | GET | draws `state`, `nonce`, PKCE verifier; stores the pending sign-in; sets `__Host-ttufx_signin=<state>` (HttpOnly, Secure, Lax, 10 min); redirects to the provider |
| `/auth/{provider}/callback` | GET | checks the state cookie and the pending sign-in, exchanges the code, checks the token and the whitelist, creates the session, redirects to the return path; on any failure redirects to `<return>?sign-in=refused` (`refused`) or `?sign-in=failed` |
| `/auth/session` | GET | `{"signedIn":bool,"name":…,"csrf":…,"providers":["google","microsoft"]}` for the page (same origin only, no CORS) |
| `/auth/name` | POST | JSON `{"name":…}`; CSRF |
| `/auth/sign-out` | POST | CSRF; deletes the session row, clears the cookie |

`{provider}` is `google` or `microsoft`, the two keys of the configuration. The return path must start with `/` and not `//` (else `/`): the server never redirects off its origin. The sign-in cookie is the browser binding of the `state` (login CSRF). Pending sign-ins live in memory (a map with a 10-minute expiry, capped by `max_pending_sign_ins`; beyond the cap the start answers 503): a restart only loses the sign-ins in progress.

### D4. Session and CSRF

- Cookie `__Host-ttufx_session=<token>`, 32 random bytes (`getrandom`) in base64url, `HttpOnly; Secure; SameSite=Lax; Path=/`, `Max-Age` = `session_seconds`. The `__Host-` prefix forbids `Domain`, so the cookie is bound to the host that set it (`timetounfix.lesensdelia.fr` in production); `ttufx.lesensdelia.fr` only redirects and never sees it.
- Stored: `sessions (token_hash BLOB PRIMARY KEY, owner_id, csrf, expires)`, `token_hash` = SHA-256 of the token. The session does not slide; expired rows are removed by the existing collection task.
- CSRF: the token of the session (random, 32 bytes) is given by `GET /auth/session`; the page sends it as `X-CSRF-Token` on `POST /auth/name` and `/auth/sign-out` (a custom header also forces a CORS preflight that the server never grants). The server also requires `Origin` equal to the origin of `public_url`. `SameSite=Lax` is the third layer. The image upload keeps its `Authorization: Bearer` key (not a cookie, so not exposed to CSRF).
- WebSocket: an owner join reads the session cookie from the upgrade request and requires `Origin` equal to the origin of `public_url` (cross-site WebSocket hijacking).

### D5. Data model (schema version 3)

- `meta (key TEXT PRIMARY KEY, value BLOB)`: `email_salt`, 32 random bytes drawn at the first start of version 3.
- `owners (id INTEGER PRIMARY KEY, email_hash BLOB UNIQUE, name TEXT, created INTEGER)`: `email_hash` = HMAC-SHA256(salt, lowercase trimmed address).
- `identities (provider TEXT, subject TEXT, owner_id INTEGER, PRIMARY KEY (provider, subject))`.
- `sessions` (D4).
- `documents.owner` holds the owner id as decimal text; `''` stays the admin (documents of version 2).

The owner is the whitelist entry, not the provider identity: the same address through Google and Microsoft is one owner with two identities (the owner asked for addresses on the whitelist, so the address is the identity). At start the server hashes every whitelist address with the salt and keeps the map hash → entry in memory; an owner whose hash is not in the map is no longer an owner (every owner join and every session check looks it up), which is how taking an address off the list ends its sessions without touching the database. The salt in the database of the same volume protects against a dictionary shared between servers, not against someone holding both the database and the configuration (who has the addresses anyway, in the whitelist).

### D6. The owner join

Order, on `/board/{name}` with no role or `role=owner`: (1) a valid session (cookie, unexpired row, owner still on the whitelist) and a matching `Origin`, else `sign-in-required`; (2) the document's owner: unknown document, created for this owner if it has fewer than `max_documents_per_owner` documents (else `too-many-documents`); `''` → the admin entry's owner; another owner → `not-owner`. `role=guest` and `role=reader` are unchanged (address trusted until #247). With `trust_address_roles = true` the old behavior holds whatever the session, and the server logs `address-roles-trusted` (warn) at start. The owner's welcome gains `account: {"name": …}`.

The admin entry's owner row is created at its first sign-in; until then documents with `''` have no one to open them as owner (only the admin can).

### D7. Configuration

```toml
public_url = "https://timetounfix.lesensdelia.fr"
session_seconds = 2592000
max_pending_sign_ins = 1000
trust_address_roles = false

[providers.google]
issuer = "https://accounts.google.com"
client_id = "…"
client_secret = "…"

[providers.microsoft]
issuer = "https://login.microsoftonline.com/common/v2.0"
client_id = "…"
client_secret = "…"

[[owners]]
email = "admin@example.test"
admin = true
# quota_bytes = 5000000000
```

`owners` changes from a list of strings (never used) to a list of tables. Checks at start (spec `sync-server`): an address without `@`, duplicate addresses (after normalisation), two admins, a provider without `public_url`, an issuer that is not `https` unless its host is `localhost` or a loopback address (the fake provider). The redirect address given to the providers is `<public_url>/auth/<provider>/callback`. Secrets live only in the configuration file of the data volume; the example files hold placeholders.

### D8. The page

- `src/app/collab/client.ts`: the join errors `sign-in-required`, `not-owner`, `too-many-documents` end the connection without reconnecting and are reported to the page as a terminal state.
- New `src/app/collab/auth.ts`: the only module of the page that talks to the `/auth/` routes (AGENTS.md, Layers: the page reaches a server only through `src/app/collab/`). It reads `GET /auth/session`, sends `POST /auth/name` and `POST /auth/sign-out` with the CSRF token (same origin, `credentials: 'same-origin'`), builds the start address `/auth/<provider>/start?return=<path and query of the page>`, and reads then removes the sign-in marker of the address (`sign-in=refused` or `sign-in=failed`, removed with `history.replaceState`). It takes `fetch` as a parameter so Vitest drives it without a server.
- New `src/app/account/`: screens only, no network call and no `/auth/` address of its own. `SignInScreen` (one button per provider given by `collab/auth.ts`, each a link to the start address it built), the refusal screen (shown when `collab/auth.ts` reports the marker), `OwnerScreen` (another owner's board, too many boards), and `AccountMenu` in the top bar (button "Account: <name>", a menu with the name field and Sign out), shown only to a signed-in owner of an online board. Its actions (store the name, sign out) are callbacks the online page wires to `collab/auth.ts`.
- Language: the screens come before any document, so they follow `navigator.language` (French when it starts with `fr`, else English); the account menu follows the document like the rest of the top bar.
- The display name and Sign out are account actions, never document changes: no patch, no history entry, so no undo step (spec scenario "The name change is not an undo step" guards it).
- Layering: `src/app/account/` imports types only from `src/core-pkg` (none needed) and nothing from `electron/` nor `src/host/`. `src/layering.test.ts` gains a test: no file of `src/` outside `src/app/collab/` names an `/auth/` route, and no file of `src/app/account/` calls `fetch` or opens a `WebSocket`. A blanket "only `collab/` calls `fetch`" is not testable today: `src/host/online.ts` holds the transport and the upload, and the gateway and `export/fonts.ts` fetch assets and fonts.

### D9. The fake provider

A new crate `crates/board-oidc-fake` (dev only, never built for WASM nor shipped): a small `axum` server with a library entry (`start() -> FakeProvider { url, … }`, used by `board-server`'s tests as a dev-dependency) and a binary (`board-oidc-fake --port N`, started by Playwright). It generates an RSA key at start (`rsa` crate, with `opt-level = 3` for its arithmetic in the dev profile so the start stays under a second), serves discovery, JWKS, `/authorize` (an HTML form: e-mail, subject, name, verified, and a fault selector: none, wrong audience, wrong signature, wrong nonce), and `/token`. It serves two issuers, `/google` and `/microsoft/{tenantid}/v2.0`-style, so both provider kinds are exercised. Playwright tests fill the form like a person; `cargo test` posts it. No key is committed (no secret scanner noise), no real provider is ever called.

`layering.rs`: `board-oidc-fake` may use `axum`, `tokio`, `serde`, `serde_json`, `rsa`, `jsonwebtoken`, `base64`, `getrandom`; no crate of the workspace; `board-core`, `board-wasm` and `board-server` (outside dev-dependencies) never depend on it.

### D10. Tests

- `cargo test -p board-server`: `tests/auth.rs` (the flow against the fake, cookies, CSRF, data, logs), `tests/owner.rs` (owner join rules), `tests/config.rs` (fields), the quota test in `tests/media.rs`. `tests/common::config()` keeps its name and sets `trust_address_roles = true`, so every existing test keeps its meaning without being edited; the new tests use `tests/common::config_signed_in(fake, owners)` (`trust_address_roles` false, the fake's two providers, `public_url`, the whitelist) and `sign_in(server, fake, email, provider) -> Cookie`. A test written before the field `trust_address_roles` exists parses TOML text (`Config::parse`) instead of naming the field in a struct literal, so its Red is a refused field at run time, not a compile error.
- Test level: a scenario whose THEN is about the page (a screen shown) is tested only by Playwright; a scenario whose THEN is about the server (a redirect with `sign-in=refused`, a cookie, a join error, a row) only by `cargo test`. The page's reaction to a server answer is covered once per answer (`sign-in-required`, `sign-in=refused`, `not-owner`), not once per cause.
- Playwright: `e2e/owner-auth.spec.ts` starts its fake provider and a dedicated server serving the built page (`startServer` with `web_root` and `public_url = "http://localhost:<port>"`, page opened at `http://localhost:<port>` so that `Secure` cookies are accepted on a loopback address). `e2e/live-sync/board-server.toml`, `e2e/helpers/server.ts` (an option, so a test can leave it out) and `scripts/dev-online.toml` set `trust_address_roles = true`: the existing specs are not changed.
- Unit (Vitest): `collab/auth.ts` (the return path, the sign-in marker read and removed, the session answer, the CSRF header on the two posts) with a fake `fetch`, the screen language choice, the dictionaries' keys, the layering row.
- Two run windows: the server part (tasks 1 to 11) ends on a coherent stop point, committed with the existing e2e suites green (they run with `trust_address_roles = true`); the page part (tasks 12 to 14) and the documentation (15) follow in the second window.

### D11. Choices made without the owner

- `trust_address_roles` as an explicit opt-in for development and the existing tests (rather than signing in every existing test, or disabling auth when no provider is set, which would make a misconfigured production server open).
- The owner is the whitelisted address, so Google and Microsoft sign-ins of one address share documents.
- A board of another owner is refused to a signed-in owner (several owners per document is left to a later change).
- The admin entry inherits the documents made before this change.
- Sign-in screens follow the browser's language; the account menu follows the document.
- Microsoft addresses trusted only with `xms_edov` or for personal accounts (D2).
- Session lifetime 30 days, not sliding; pending sign-ins in memory.
- Provider buttons are text only (no provider logo: trademark guidelines and the rule on pictograms).

## Risks / Trade-offs

- [A Microsoft work account without `xms_edov` cannot sign in] → documented in the deployment notes of the decision record: enable the optional claim in the app registration.
- [`Secure` and `__Host-` cookies over plain HTTP in tests] → Chromium accepts them on `localhost`; the e2e page is opened on `http://localhost:<port>`. If a browser refuses them, the tests fail loudly rather than pass silently.
- [`trust_address_roles = true` left in production] → default false, a `warn` line at every start, and the Docker configuration sets it false explicitly.
- [Provider unreachable] → the start of a sign-in answers 502 and logs `sign-in-failed`; the boards and guests keep working.
- [A stolen session cookie] → HttpOnly limits it to network theft; sign out ends it on the server; taking the address off the whitelist ends every session of that owner.
- [New dependencies grow the image] → pure Rust, `rustls`; measured by the coordinator's Docker build.

## Migration Plan

Schema version 3 is created on top of version 2 at the first start (new tables, the salt); no data is rewritten, `documents.owner = ''` keeps meaning the admin. The configuration's `owners = []` stays valid (an empty list of tables). Rollback: an older server refuses a database whose `user_version` is newer only if it checks it; it does not today, and it ignores the new tables, so a rollback keeps the documents but trusts addresses again. Deployment (by hand, with the owner): register the two OAuth clients, write `public_url`, the providers and the whitelist in `/data/board-server.toml`, keep `trust_address_roles` false.
