# 0111 - Owner sign-in: OpenID Connect with Google and Microsoft, a whitelist, minimal data

**Status**: Proposed (owner's decisions of issue #246, 2026-12-02 and 2026-12-03 evening; change `owner-auth`). Builds on 0101 (two products), 0107 (sync server, D6 "the address is trusted until sign-in") and 0109 (online images, quotas).

## Context

The online server trusted the join address for the roles: anyone who wrote `?role=owner`, or no role, owned the board. Owners are the only accounts of the online mode; nobody else may create one, and the owner of the server is the data controller, so the server keeps the least personal data it can.

## Decision

- **D1. OpenID Connect in the server, through the `openidconnect` crate** (version 4): authorization code flow with PKCE, `state` and `nonce`, scopes `openid email profile`, the secret in the token request body, the ID token checked by the crate (signature against the provider's key set, issuer, audience, expiry, nonce). Google: standard discovery. Microsoft (`common`, multi-tenant): the discovery document read without the crate's issuer equality check, the verifier with `require_issuer_match(false)`, and the server checks that `iss` is the discovery's template with `{tenantid}` replaced by the token's `tid`. The HTTP client is the crate's `reqwest` on rustls, redirects off. The client of a provider is built from its discovery document and key set at each start and callback of a sign-in (no cache: a key rotation of the provider needs no restart; sign-ins are rare). No identity provider container, no e-mail and password, no Apple.
- **D2. Verified addresses only**: Google `email_verified`; Microsoft the optional claim `xms_edov` (a work tenant may set any address on its users), or the personal-account tenant `9188040d-6c67-4c5b-b112-36a304b66dad`.
- **D3. Whitelist** `[[owners]]` in the configuration: `email`, optional `quota_bytes`, one optional `admin`; quotas default to `admin_quota_bytes` (5 GB) for the admin entry and `owner_quota_bytes` (1 GB) for the others. The address, trimmed and in lowercase, is the owner: the same address through Google and Microsoft is one owner with two identities. An address taken off the list loses its sessions at the next restart. A refused sign-in stores nothing and redirects to its return path with `sign-in=refused` (`sign-in=failed` when the provider cannot be reached).
- **D4. Data** (schema version 3 of `board-server.sqlite`): `meta.email_salt` (32 random bytes drawn at the first start), `owners (email_hash = HMAC-SHA256(salt, address), name)`, `identities (provider, subject, owner_id)`, `sessions (token_hash = SHA-256(token), owner_id, csrf, expires)`, `document_owners (document, owner_id, rank)`. No address in clear in the database nor in the logs (events `sign-in`, `sign-in-refused` with a reason, `sign-in-failed`, `sign-out`).
- **D5. Session**: `__Host-ttufx_session`, 32 random bytes, `HttpOnly; Secure; SameSite=Lax; Path=/`, no `Domain` (bound to the host that set it, the full host name of the server; a short name only redirects), `session_seconds` (30 days, not sliding); the sign-in cookie `__Host-ttufx_signin` binds the `state` to its browser (10 minutes); pending sign-ins in memory, capped by `max_pending_sign_ins` (503 beyond).
- **D6. CSRF**: `POST /auth/name` and `/auth/sign-out` need the session's token in `X-CSRF-Token` and the `Origin` of `public_url`, else 403 `forbidden`; an owner join needs the session and the same `Origin` (cross-site WebSocket hijacking).
- **D7. Owner lists**: a signed-in owner who opens an unknown board creates it and is first of its list; an owner of the list joins as owner; any other gets `not-owner`; a board stored before sign-in belongs to the admin entry. No limit on the number of documents (`max_documents_per_owner` removed). The images of a document count against its creator's quota. The list is not editable from the page yet.
- **D8. `trust_address_roles`** (default false): the old trust of the address, for local development and tests only, logged `address-roles-trusted` (warn) at start, refused unless `listen` is a loopback address.
- **D9. Page**: `src/app/collab/auth.ts` is the only module that calls `/auth/`; `src/app/account/` holds the screens (sign-in, refusal, another owner's board, in the browser's language) and the account menu of the top bar (display name, Sign out, in the document's language), with no network call; the display name and Sign out are not undo steps. Guests and readers still join by the address (until #247).
- **D10. Tests**: a fake provider crate `board-oidc-fake` (dev only: library for `cargo test`, binary for Playwright) that the real client talks to; no real provider in any test.

## Deployment notes

1. **Google**: in the Google Cloud console, create an OAuth client of type "Web application"; authorised redirect URI `https://<host>/auth/google/callback`. Write `issuer = "https://accounts.google.com"`, the client id and secret under `[providers.google]`.
2. **Microsoft**: in Microsoft Entra, register an application for "Accounts in any organizational directory and personal Microsoft accounts"; redirect URI (Web) `https://<host>/auth/microsoft/callback`; create a client secret. Under **Token configuration**, **Add optional claim**, token type **ID**, add `email` and `xms_edov`. Without `xms_edov` a work account is refused as unverified (personal accounts are accepted without it). Write `issuer = "https://login.microsoftonline.com/common/v2.0"`, the client id and secret under `[providers.microsoft]`.
3. In `/data/board-server.toml` (the data volume, never the repository): `public_url = "https://<host>"`, the providers, the `[[owners]]` whitelist with one `admin = true`, and `trust_address_roles = false` (the server refuses `true` on `0.0.0.0` anyway).
4. The boards made before this change belong to the admin entry; they open once the admin signs in.

## Consequences

- An older server ignores the new tables but trusts addresses again: roll back only behind a closed network.
- The load tool joins as a guest (`?role=guest`) on a server that signs its owners in.
- Open for the owner: the personal Microsoft tenant is trusted without `xms_edov`; a screen to edit the owner list of a board is a later change.
