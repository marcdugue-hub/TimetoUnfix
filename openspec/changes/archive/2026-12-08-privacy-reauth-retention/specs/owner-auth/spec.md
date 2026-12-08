## ADDED Requirements

### Requirement: A session knows when its owner signed in at the provider

The server SHALL store with each session the provider of the sign-in that opened it and the time its owner last entered its credentials at the provider: the `auth_time` claim of the ID token, checked by the client of the provider like the other claims, when the token carries one, else unknown. On a sign-in that is not a re-authentication the server SHALL NOT take the time of the callback for it. A token whose `auth_time` lies more than 60 seconds in the future SHALL be refused like a token that does not check. `GET /auth/session` SHALL give the provider of the session, and SHALL NOT give the time of its sign-in nor whether it is fresh.

#### Scenario: The session names its provider
- **GIVEN** an owner signed in with Microsoft
- **WHEN** a client asks `GET /auth/session` with its session cookie
- **THEN** the answer gives the provider `microsoft`, and holds no member telling the time of the sign-in nor its freshness

#### Scenario: A token from the future is refused
- **WHEN** the provider confirms a whitelisted address with an `auth_time` 3600 seconds in the future
- **THEN** the callback redirects to the return path with `sign-in=refused`, sets no session cookie, and no session is stored

### Requirement: Deleting an account needs a recent sign-in at the provider

The server SHALL consider a session fresh only when the time its owner last entered its credentials at the provider is known and no older than `reauth_seconds` of its configuration (spec `sync-server`). The server alone SHALL decide it, from what it stored; nothing a request carries (its address, its headers, its body) SHALL make a session fresh. A deletion of an account (requirement "An owner deletes its account") that carries the session, its CSRF token and the server's `Origin` from a session that is not fresh SHALL be answered 403 with the code `reauth-required`, SHALL change nothing, and SHALL be logged as `account-delete-reauth` without address, name nor account id. A request that fails the session, CSRF or `Origin` checks SHALL be answered 403 `forbidden` whatever its freshness. Freshness belongs to one session: a fresh session of the same account in another browser SHALL NOT make another session fresh.

#### Scenario: A deletion long after the sign-in asks for a fresh one
- **GIVEN** a server configured with `reauth_seconds = 1`, and an owner A signed in, its token's `auth_time` the time of the sign-in, with a board "a"
- **WHEN** 2 seconds pass and A asks to delete its account with its session, its CSRF token and the server's `Origin`
- **THEN** the answer is 403 `reauth-required`, A's session still opens "a" as owner, "a" is still stored, and the logs hold an `account-delete-reauth` line and no `account-deleted` line

#### Scenario: A sign-in without `auth_time` is not fresh
- **GIVEN** an owner A signed in with Google, whose token carried no `auth_time`, with a board "a"
- **WHEN** A at once asks to delete its account with its session, its CSRF token and the server's `Origin`
- **THEN** the answer is 403 `reauth-required` and "a" is still stored

#### Scenario: A sign-in whose `auth_time` is old is not fresh
- **GIVEN** a server with `reauth_seconds` left out, and an owner A signed in with a token whose `auth_time` is 3600 seconds old
- **WHEN** A at once asks to delete its account with its session, its CSRF token and the server's `Origin`
- **THEN** the answer is 403 `reauth-required`

#### Scenario: Freshness is not told without the token and the origin
- **GIVEN** a server configured with `reauth_seconds = 1`, an owner A signed in, and 2 seconds passed
- **WHEN** a client asks to delete A's account with A's session and no `X-CSRF-Token`, then with A's session, its token and the header `Origin: http://evil.example`
- **THEN** both answers are 403 `forbidden`, not `reauth-required`

#### Scenario: A request cannot claim freshness
- **GIVEN** an owner A signed in with a token whose `auth_time` is 3600 seconds old
- **WHEN** A asks to delete its account with its session, its CSRF token and the server's `Origin`, at the address `/auth/account?reauth=1`, with a header `X-Reauth: 1` and the body `{"fresh": true}`
- **THEN** the answer is 403 `reauth-required` and A's account is still stored

#### Scenario: A fresh session elsewhere does not make a session fresh
- **GIVEN** an owner A signed in in a first client with a token whose `auth_time` is 3600 seconds old, then in a second client with a token whose `auth_time` is now
- **WHEN** the first client asks to delete A's account with its session, its CSRF token and the server's `Origin`, then the second client does the same
- **THEN** the first answer is 403 `reauth-required` and the second is 204

### Requirement: An owner re-authenticates at its provider

A sign-in started with `reauth=1` (`GET /auth/{provider}/start?reauth=1&return=<path>`) SHALL be a re-authentication of the session of the browser: without a stored session of a whitelisted owner it SHALL redirect to the return path with `sign-in=refused` and never to the provider; else it SHALL bind the sign-in in progress, in the server's memory, to that session and its account, and ask the provider for a fresh sign-in, with `max_age` set to `reauth_seconds` for both providers and `prompt=login` for Microsoft. Its callback SHALL run every check of a sign-in (requirements "The sign-in checks the answer of the provider" and "Only the addresses of the whitelist become owners"), and SHALL then require that the browser carries the session cookie of the bound session, that the bound session is still stored and unexpired, that the confirmed address is the address of the bound account, and that the time of the re-authentication is no older than `reauth_seconds`: the token's `auth_time` when present, else, for both providers, the time the server recorded when that re-authentication started (never a time the request carries). A re-authentication that passes SHALL make the bound session fresh from that time, SHALL open no other session, set no session cookie, create or change no owner nor identity, and keep the CSRF token of the session, SHALL be logged as `reauth` with the provider and no address, and SHALL redirect to the return path. Any other outcome SHALL leave every session as it was and redirect to the return path with `sign-in=refused` (`sign-in=failed` when the provider cannot be reached). The `state` of a sign-in SHALL be used once: a callback opened again SHALL be refused.

#### Scenario: A re-authentication asks the provider for a fresh sign-in
- **GIVEN** an owner A signed in, and a server with `reauth_seconds` left out
- **WHEN** A's client starts `/auth/microsoft/start?reauth=1&return=/documents`, then `/auth/google/start?reauth=1&return=/documents`, then `/auth/google/start?return=/documents`, with A's session cookie
- **THEN** the first redirect to the provider holds `max_age=300` and `prompt=login`, the second `max_age=300` and no `prompt`, and the third neither `max_age` nor `prompt`

#### Scenario: A re-authentication without a session goes nowhere
- **WHEN** a client without a session cookie starts `/auth/google/start?reauth=1&return=/documents`
- **THEN** the answer redirects to `/documents?sign-in=refused`, not to the provider, and sets no sign-in cookie

#### Scenario: A re-authentication makes the session fresh
- **GIVEN** a server configured with `reauth_seconds = 2`, an owner A signed in with Google with a board "a", 3 seconds passed, and A's deletion answered 403 `reauth-required`
- **WHEN** A's client starts a re-authentication with Google with the return path `/documents?account=delete` and the provider confirms A's address with an `auth_time` of now
- **THEN** the callback redirects to `/documents?account=delete` without setting a session cookie, the database holds as many sessions as before, the logs hold a `reauth` line and no line holds A's address, and A's deletion with the same session cookie and CSRF token is answered 204

#### Scenario: A re-authentication without `auth_time` counts from its start
- **GIVEN** a server configured with `reauth_seconds = 2`, an owner A signed in with Google and an owner B signed in with Microsoft, both with tokens without `auth_time`
- **WHEN** A re-authenticates with Google and B with Microsoft, each confirmed at once by the provider without `auth_time`
- **THEN** both callbacks redirect to the return path without `sign-in=refused`, and the deletions of A and of B are both answered 204

#### Scenario: A re-authentication without `auth_time` that comes back late is refused
- **GIVEN** a server configured with `reauth_seconds = 1`, and an owner A signed in with Google with a token without `auth_time`
- **WHEN** A's client starts a re-authentication with Google, 2 seconds pass, and the provider confirms A's address without `auth_time`
- **THEN** the callback redirects to the return path with `sign-in=refused`, and A's deletion is answered 403 `reauth-required`

#### Scenario: A re-authentication whose `auth_time` is old is refused
- **GIVEN** an owner A signed in with a token whose `auth_time` is 3600 seconds old
- **WHEN** A re-authenticates and the provider, ignoring `max_age`, confirms A's address with an `auth_time` 3600 seconds old
- **THEN** the callback redirects to the return path with `sign-in=refused`, and A's deletion is answered 403 `reauth-required`

#### Scenario: A re-authentication as another account is refused
- **GIVEN** whitelisted addresses A and B, B never signed in, and A signed in with a token whose `auth_time` is 3600 seconds old
- **WHEN** A's client re-authenticates and the provider confirms B's address
- **THEN** the callback redirects to the return path with `sign-in=refused` and sets no session cookie, the database holds no owner row of B and as many sessions as before, and A's deletion is answered 403 `reauth-required`

#### Scenario: A re-authentication callback with another session is refused
- **GIVEN** owners A and B, both signed in with tokens whose `auth_time` is 3600 seconds old
- **WHEN** A's client starts a re-authentication, and its callback, confirmed for A's address, is requested with the sign-in cookie of that start and B's session cookie in place of A's
- **THEN** the callback redirects to the return path with `sign-in=refused`, and the deletions of A and of B are both answered 403 `reauth-required`

#### Scenario: A replayed re-authentication callback is refused
- **GIVEN** a server configured with `reauth_seconds = 2`, and an owner A who re-authenticated with success, then waited 3 seconds
- **WHEN** A's client requests the same callback address again, with the same cookies
- **THEN** the callback redirects with `sign-in=refused`, and A's deletion is answered 403 `reauth-required`

## MODIFIED Requirements

### Requirement: An owner deletes its account

The server SHALL delete the account of the signed-in owner on `DELETE /auth/account` carrying its session cookie, the CSRF token of that session in `X-CSRF-Token` and the server's `Origin`; any other request (no session, a guest or reader link token instead of a session, no or a wrong token, no or another `Origin`) SHALL be refused with 403 `forbidden` and change nothing. A request that passes these checks from a session that is not fresh (requirement "Deleting an account needs a recent sign-in at the provider") SHALL be refused with 403 `reauth-required` and change nothing. The deletion SHALL end every session of the account; remove for good every board whose owner list holds only this account, in the trash or not (for the admin entry of the whitelist also the boards stored before owner accounts), as a board deleted forever is removed (spec `documents-page`): with its owner list, its links and its versions, its images then collected once no other board or version names them (spec `sync-server`, "Unused images are collected"), and never written back by a change of its room not yet written; take the account out of the owner list of every other board, the remaining owner placed first becoming the board's first owner and the account its images count against; and delete the owner and its identities. Once it answers, no row of the database SHALL name the account's id (owners, identities, sessions, owner lists, the stored owner of a board), so that a later account given the same id inherits nothing. The removal of the account from the boards it shares and the deletion of its rows SHALL happen in one transaction; a failure SHALL leave the account able to sign in and delete again. It SHALL answer 204 and clear the session cookie. The connections of the account SHALL be closed with the error `sign-in-required`, and the participants of a link of a removed board with `link-invalid`. The logs SHALL hold the event `account-deleted` with the counts of boards removed and left, and no e-mail address, name nor account id.

#### Scenario: A deletion without the token or from another origin is refused
- **GIVEN** a signed-in owner A with a board "a"
- **WHEN** a client asks to delete A's account without a session, then with only the token of the guest link of "a" in the address, then with A's session and no `X-CSRF-Token`, then with A's session and a wrong token, then with A's session, its token and no `Origin`, then with A's session, its token and the header `Origin: http://evil.example`
- **THEN** the six answers are 403 `forbidden`, A's session still opens "a" as owner, and "a" is still stored

#### Scenario: A board owned alone is removed with its versions and links
- **GIVEN** a server with `snapshot_seconds = 1`, a signed-in owner A joined to its board "a" holding a version and a guest link, and a board "t" in the trash
- **WHEN** A places a Post-it on "a", deletes its account at once, and 3 seconds pass
- **THEN** the answer is 204 and clears the session cookie, and the database holds no row of "a" nor of "t" in the documents, the owner lists, the links and the versions

#### Scenario: The account leaves no row
- **GIVEN** an owner A who signed in with Google and with Microsoft, in two clients
- **WHEN** A deletes its account from the first client
- **THEN** no row of the owners, identities, sessions, owner lists nor stored owners of boards names A's id, and a join of A's board with the session cookie of the second client receives `sign-in-required`

#### Scenario: A board the account created and left names it no more
- **GIVEN** owners A and B, a board "r" created by A with B as co-owner and an image, from whose list A was removed
- **WHEN** A deletes its account
- **THEN** B is first in the owner list of "r", the stored owner of "r" is B, and the image of "r" counts against B

#### Scenario: A co-owned board stays with the other owners
- **GIVEN** owners A and B, a board "s" created by A with B as co-owner and a Post-it on it
- **WHEN** A deletes its account
- **THEN** the owner list of "s" holds B alone, in first place, B joins "s" as owner and receives the Post-it, and the images of "s" count against B

#### Scenario: The connections of the account are closed
- **GIVEN** owner A joined to its board "a" with a guest of its link, and A and B joined to the board "s" created by A with B as co-owner
- **WHEN** A deletes its account
- **THEN** A's two connections receive `sign-in-required` and are closed, the guest of "a" receives `link-invalid` and is closed, and a Post-it B places on "s" afterwards is accepted

#### Scenario: The images of the removed boards are collected
- **GIVEN** a server with `media_gc_seconds = 1` and `media_grace_seconds = 1`, an owner A whose board "a" names the images X and Y, and an owner B whose board "b" names Y
- **WHEN** A deletes its account and 4 seconds pass
- **THEN** X is answered 404 and Y is still answered 200

#### Scenario: The admin's boards made before sign-in go with its account
- **GIVEN** a data directory holding a board "old" stored by a server without owner accounts, and a whitelist whose admin entry is A
- **WHEN** A signs in and deletes its account
- **THEN** the database holds no row of "old"

#### Scenario: The logs of a deletion hold no address nor name
- **GIVEN** an owner A named "Ada Example" with a board "a" and a board "s" shared with B
- **WHEN** A deletes its account
- **THEN** the logs hold an `account-deleted` line with 1 board removed and 1 left, and no line written by the deletion holds A's address, "Ada Example" nor A's id
