# Proposal

## Why

The online server (decisions 0101, 0107) still trusts the join address for the roles: anyone who writes `?role=owner`, or no role at all, owns the board. Decision 0107 (D6) says the server must not be exposed to the public before owner sign-in replaces that trust. Issue #246 (epic #230) asks that owners, the only accounts of the online mode, sign in, and that nobody else can create an account. The owner is the data controller, so the server keeps the least personal data it can.

## What Changes

- **Sign-in with OpenID Connect, Google and Microsoft**, done by the server itself through the `openidconnect` Rust crate (discovery, authorization code flow with PKCE, `state` and `nonce`, ID token signature against the provider's JWKS, issuer, audience and expiry checked by the crate), not a hand-written flow. For the Microsoft multi-tenant endpoint only the crate's issuer match is turned off, and the server checks the issuer against the token's `tid` claim itself. No identity provider container, no e-mail and password, no Apple.
- **Whitelist in the configuration file**: `[[owners]]` entries, each an e-mail address with an optional storage quota and one optional `admin` flag (defaults: the admin quota, 5 GB, for the admin entry; the owner quota, 1 GB, for the others). A sign-in whose verified e-mail is not on the list is refused with a clear page, and no account is made.
- **Minimal personal data**: the database stores, per owner, a salted hash of the e-mail (to match the whitelist) and a display name (from the provider, editable), and per sign-in identity the provider and the provider's opaque subject id. No e-mail address in clear in the database nor in the logs.
- **Session**: a random token in a `__Host-` cookie, `HttpOnly`, `Secure`, `SameSite=Lax`, `Path=/`, host-only (so bound to `timetounfix.lesensdelia.fr` in production), stored hashed on the server with a lifetime from the configuration; **sign out** ends it on the server and clears the cookie. **CSRF protection** on every state-changing endpoint (sign out, display name): a per-session token in a header and an `Origin` check; the owner join of a WebSocket checks its `Origin` too.
- **A document has a list of owners**: a signed-in owner who opens an unknown board creates it and is the first owner of its list; a signed-in owner who is not in the list of a board is refused (`not-owner`); a board made before sign-in existed belongs to the admin entry. This change stores the list and reads it; the screen to add or remove a co-owner is out of scope (a later change). Guests and readers still join by the address (trusted until guest links, #247).
- **No limit on the number of documents per owner**: the unused field `max_documents_per_owner` is removed from the configuration (a file that still holds it is refused like any unknown field); the storage quota is the only per-owner limit.
- **`trust_address_roles`** (default `false`): the old trust of the address, kept only for local development and the tests, logged as a warning at start; the server refuses to start with it when its listening address is not a loopback address.
- **Page**: a sign-in screen (Sign in with Google, Sign in with Microsoft) when an owner join needs it, a refusal screen, a "board of another owner" screen, and an account menu in the top bar (display name field, Sign out). The display name and sign out are not document changes and are not undo steps.
- **Quotas**: an image counts against the quota of the whitelist entry of the document's creator, the first owner of its list, whoever uploads it (no longer always the admin account); co-owners do not share the count.
- **Microsoft work accounts**: a Microsoft address is trusted only with the optional claim `xms_edov` (or for a personal Microsoft account); the deployment notes tell how to add that optional claim to the ID token in the Entra app registration.
- **Tests**: a fake OIDC provider (new dev-only crate) serving discovery, JWKS, authorize and token, so the real `openidconnect` client talks to it, started by the test setup in `cargo test` and in Playwright; no real provider in any test.
- New texts in English and French.
- Unchanged: the desktop app and local `.ttufx` files, the patch format, the upload key of guests and owners, guest and reader roles by address.

## Capabilities

### New Capabilities

- `owner-auth`: owner sign-in with Google and Microsoft, the whitelist, the stored personal data, the session cookie, CSRF, sign out, the display name, the owner role tied to a signed-in owner of the document, and the screens of the page.

### Modified Capabilities

- `sync-server`: the configuration file gains the whitelist entries, the providers, the public address, the session lifetime, the pending sign-in cap and `trust_address_roles` (refused on a non-loopback address), and loses `max_documents_per_owner`; image quotas follow the creator of each document.
- `i18n`: the sign-in, refusal and account texts in both languages.

## Impact

- Code: `crates/board-server` (routes `/auth/...`, `signin.rs` around the `openidconnect` client, `session.rs`, `whitelist.rs`, store schema version 3 with the tables `owners`, `identities`, `sessions`, `meta`, `document_owners`; the owner join; `max_documents_per_owner` removed from `config.rs`), a new dev-only crate `crates/board-oidc-fake` (library for `cargo test`, binary for Playwright), `src/app/collab/` (join refusals; new `auth.ts`, the only module that calls the `/auth/` routes), new `src/app/account/` (screens and account menu, no network call), `src/i18n/` (fr, en), `e2e/owner-auth.spec.ts`, `e2e/helpers/server.ts` and `e2e/live-sync/board-server.toml` (`trust_address_roles = true` for the existing tests), `scripts/dev-online.toml`.
- Dependencies of `board-server` only: `openidconnect` (with its `reqwest` and `rustls-tls` features, pure Rust), `sha2`/`hmac`, `base64`; never `board-core` nor `board-wasm`. `crates/board-core/tests/layering.rs` updated with the new rows and the new crate.
- Wire: the welcome of an owner gains `account` (display name); new join error codes `sign-in-required`, `not-owner`. Older pages ignore unknown fields.
- Configuration: `owners = []` (a list of strings, unused until now) becomes a list of tables; `max_documents_per_owner` disappears; the example and Docker configuration files are updated.
- Deployment: the operator registers the server at Google and Microsoft (redirect address `https://<host>/auth/<provider>/callback`; for Microsoft, the optional ID token claim `xms_edov`) and writes the client ids and secrets in the configuration file in the data volume, never in the repository.
- Decision record: next free number (`owner-auth`).
