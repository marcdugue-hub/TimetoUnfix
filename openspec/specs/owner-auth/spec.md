# owner-auth Specification

## Purpose

Owners, the only accounts of the online mode (decision 0101), sign in with Google or Microsoft through OpenID Connect done by the server; only the addresses of the server's whitelist become owners, the server keeps the least personal data it can, and the owner role of a board needs a signed-in owner of that board.

## Requirements

### Requirement: An owner join needs a signed-in owner

The server SHALL give the owner role on a board only to a join that carries a valid session of a whitelisted owner and an `Origin` equal to the server's public address. A join without such a session and without a link (spec `sharing`) SHALL get the error `sign-in-required` and be closed. Without `trust_address_roles`, the server SHALL ignore the `role` and `pages` of a join address: guests and readers join only by a link.

#### Scenario: A join without a session is refused
- **GIVEN** a server with a sign-in provider and `trust_address_roles` left out
- **WHEN** a client joins "a" without a session cookie
- **THEN** it receives the error `sign-in-required`, the connection is closed, and no document "a" is stored

#### Scenario: A join with a session from another origin is refused
- **GIVEN** an owner signed in on the server
- **WHEN** a client joins "a" with the owner's session cookie and the header `Origin: http://evil.example`
- **THEN** it receives the error `sign-in-required` and the connection is closed

#### Scenario: A role in the address is ignored without trust
- **GIVEN** an owner signed in and joined to "a", and a server with `trust_address_roles` left out
- **WHEN** a client without a session joins "a" with `role=guest`, then another with `role=reader`
- **THEN** both receive the error `sign-in-required` and are closed

#### Scenario: A server that trusts addresses gives the owner role without a session
- **GIVEN** a server configured with `trust_address_roles = true`
- **WHEN** a client joins "a" without a session cookie
- **THEN** its welcome gives it the role owner, and the logs of the start hold a line of level `warn` and event `address-roles-trusted`

#### Scenario: A guest still joins by the address
- **GIVEN** a server configured with `trust_address_roles = true`, and an owner joined to "a"
- **WHEN** a client without a session joins "a" with `role=guest`
- **THEN** its welcome gives it the role guest

### Requirement: A board has a list of owners

A board SHALL have a list of owners. A signed-in owner who joins a board that does not exist SHALL create it and be the first owner of its list, with no limit on the number of boards an owner creates. A signed-in owner in the list of a board SHALL join it as owner, and a signed-in owner who is not in the list SHALL be refused with the error `not-owner`. A board stored before owner accounts existed SHALL belong to the admin entry of the whitelist. Its owners edit the list from the Share dialog (spec `sharing`). An account added to a list before its first sign-in SHALL take the provider's name at that sign-in.

#### Scenario: A new board belongs to the owner who opens it
- **GIVEN** two whitelisted owners A and B, both signed in
- **WHEN** A joins the unknown board "a", leaves, and joins it again
- **THEN** both welcomes give A the role owner

#### Scenario: The creator is the first owner of the list
- **GIVEN** a whitelisted owner A, signed in
- **WHEN** A joins the unknown board "a"
- **THEN** the database holds the owner list of "a" with A alone, in first place

#### Scenario: The board of another owner is refused
- **GIVEN** two whitelisted owners A and B, both signed in, and a board "a" created by A
- **WHEN** B joins "a" as owner
- **THEN** B receives the error `not-owner` and the connection is closed

#### Scenario: An owner in the list of a board joins it as owner
- **GIVEN** two whitelisted owners A and B, both signed in, a board "a" created by A, and B added to the owner list of "a" in the database
- **WHEN** B joins "a" as owner
- **THEN** its welcome gives it the role owner

#### Scenario: The admin owns the boards made before sign-in
- **GIVEN** a data directory holding a board "old" stored by a server without owner accounts, and a whitelist whose admin entry is A
- **WHEN** A signs in and joins "old"
- **THEN** its welcome gives it the role owner and holds the shapes of "old"

#### Scenario: An owner added before its first sign-in takes the provider's name
- **GIVEN** an owner A signed in, its board "a", and the whitelisted address of B added to "a" before B ever signed in
- **WHEN** B signs in for the first time with the name "Bea Example"
- **THEN** the session of B's browser gives the name "Bea Example", and A's list of the owners of "a" shows B with that name

### Requirement: Owners sign in with Google or Microsoft

The page SHALL show a sign-in screen in place of the board when the server answers `sign-in-required`, with one button per configured provider (Google, Microsoft) and no other way in. A button SHALL start the authorization code flow of OpenID Connect at the provider; a successful sign-in SHALL bring the owner back to the address of the board it opened, signed in, as owner.

#### Scenario: An owner without a session sees the sign-in screen
- **GIVEN** a server with the providers Google and Microsoft
- **WHEN** a visitor without a session opens the address of the board "a" without a role
- **THEN** the page shows the sign-in screen with the buttons "Sign in with Google" and "Sign in with Microsoft", and shows no board

#### Scenario: Signing in with Google brings the owner back to the board
- **GIVEN** a whitelisted address, and the sign-in screen of the board "a"
- **WHEN** the visitor presses "Sign in with Google" and the provider confirms that address
- **THEN** the page shows the board "a" at its address, the visitor is its owner, and a Post-it it places reaches a second owner tab

#### Scenario: Signing in with Microsoft brings the owner back to the board
- **GIVEN** a whitelisted address, and the sign-in screen of the board "a"
- **WHEN** the visitor presses "Sign in with Microsoft" and the provider confirms that address
- **THEN** the page shows the board "a" at its address and the visitor is its owner

#### Scenario: A sign-in through either provider opens the owner role
- **GIVEN** a server with the providers Google and Microsoft and two whitelisted addresses
- **WHEN** the first signs in with Google starting with the return path `/?board=a`, and the second with Microsoft starting with `/?board=b`
- **THEN** each callback redirects to its return path with a session cookie, and a join of its board with that cookie and the server's `Origin` gives it the role owner

#### Scenario: The same address through both providers is one owner
- **GIVEN** a whitelisted address that signed in with Google and created the board "a"
- **WHEN** it signs in with Microsoft under the same address, in a client without its Google session
- **THEN** it joins "a" as owner, and the database holds one owner with two identities

### Requirement: Only the addresses of the whitelist become owners

The server SHALL accept a sign-in only when the ID token carries an e-mail address the provider states as verified (Google: `email_verified`; Microsoft: the optional claim `xms_edov` for a work account, or a personal Microsoft account) and that address, trimmed and compared without case, is an entry of the whitelist. Any other sign-in SHALL be refused: no account, no identity, no session is stored, the callback SHALL redirect to the return path with the marker `sign-in=refused`, and the page SHALL show a clear refusal screen that offers to try another account.

#### Scenario: An address outside the whitelist gets no account
- **WHEN** a sign-in with Google, started with the return path `/?board=a`, confirms an address that is not on the whitelist
- **THEN** the callback redirects to `/?board=a&sign-in=refused`, sets no session cookie, and the database holds no owner nor identity

#### Scenario: An address outside the whitelist is refused with a clear page
- **GIVEN** the sign-in screen of the board "a"
- **WHEN** the visitor signs in with Google under an address that is not on the whitelist
- **THEN** the page shows the refusal screen saying that this account is not an owner of this server and the two sign-in buttons, and the browser holds no session cookie

#### Scenario: An unverified address is refused
- **GIVEN** a whitelisted address
- **WHEN** the provider confirms it with `email_verified` false
- **THEN** the callback redirects to the return path with `sign-in=refused`, sets no session cookie, and the database holds no owner

#### Scenario: A Microsoft work address without `xms_edov` is refused
- **GIVEN** a whitelisted address
- **WHEN** the Microsoft provider confirms it for a work tenant without the claim `xms_edov`
- **THEN** the callback redirects to the return path with `sign-in=refused`, sets no session cookie, and the database holds no owner

#### Scenario: The whitelist ignores case and spaces
- **GIVEN** a whitelist entry `Owner@Example.test`
- **WHEN** the provider confirms ` owner@example.TEST `
- **THEN** the callback sets a session cookie, and a join with it gives the role owner

#### Scenario: An address taken off the whitelist loses its sessions
- **GIVEN** a signed-in owner
- **WHEN** the server is restarted on the same data directory with a whitelist that no longer holds its address, and a client joins the owner's board with its session cookie
- **THEN** it receives the error `sign-in-required`, and a new sign-in of that address redirects with `sign-in=refused`

### Requirement: The sign-in checks the answer of the provider

The server SHALL refuse a sign-in callback whose `state` is unknown, expired or not the one of the browser's sign-in cookie, and an ID token whose signature, issuer, audience, expiry or `nonce` does not check. For the Microsoft multi-tenant provider the issuer SHALL be the provider's issuer template with the tenant of the token's `tid` claim. A refused callback SHALL store no session and SHALL redirect with the marker `sign-in=refused` (to the return path of the sign-in when it is known, else to `/`); the server SHALL redirect only to an address of its own origin.

#### Scenario: A callback with an unknown state is refused
- **WHEN** a client requests the Google callback with a `code` and a `state` the server never gave
- **THEN** no session cookie is set and the answer redirects to `/?sign-in=refused`

#### Scenario: A callback in another browser is refused
- **GIVEN** a sign-in started in one browser
- **WHEN** the callback of that sign-in is opened in a second browser that did not start it
- **THEN** the second browser holds no session cookie

#### Scenario: A token for another client is refused
- **WHEN** the provider answers with an ID token whose audience is another client id
- **THEN** the callback redirects to the return path with `sign-in=refused`, sets no session cookie, and no session is stored

#### Scenario: A token with a wrong signature is refused
- **WHEN** the provider answers with an ID token signed by a key it does not publish
- **THEN** the callback redirects to the return path with `sign-in=refused`, sets no session cookie, and no session is stored

#### Scenario: A Microsoft token whose issuer is not its tenant is refused
- **WHEN** the Microsoft provider answers with an ID token whose `tid` claim names one tenant and whose issuer names another
- **THEN** the callback redirects to the return path with `sign-in=refused`, sets no session cookie, and no session is stored

#### Scenario: A token with another nonce is refused
- **WHEN** the provider answers with an ID token whose `nonce` is not the one of the sign-in
- **THEN** the callback redirects to the return path with `sign-in=refused`, sets no session cookie, and no session is stored

#### Scenario: A return address of another origin is not followed
- **WHEN** a sign-in is started with the return address `https://evil.example/` and succeeds
- **THEN** the callback redirects to the root of the server, not to `https://evil.example/`

#### Scenario: A return address that leaves the site is ignored
- **WHEN** a sign-in is started with a return address that holds a control character (tab, line feed, carriage return), a backslash anywhere, starts with `//`, names a scheme (`https:`), or holds a percent-encoded form of one of those (such as `/%09/evil.example` or `/%2F/evil.example`), and the sign-in succeeds or is refused
- **THEN** the callback redirects to `/` (with `sign-in=refused` when refused), never to an address that leaves the server's origin

### Requirement: The server keeps the least personal data

The database SHALL hold, per owner, a hash of its e-mail address salted with a secret of the server drawn at the first start, its display name, and its folders with their names, the default folder named from the provider's `given_name` claim (read within the `profile` scope already asked, no new scope) when the sign-in gives one (spec `documents-page`, "Each owner has a default folder that cannot be deleted"); per identity, the provider and the provider's subject id. The given name SHALL be kept only as that folder's name, and no log line SHALL hold it nor a folder name. It SHALL hold no e-mail address in clear, and no log line SHALL hold an e-mail address.

#### Scenario: The database holds no e-mail address
- **GIVEN** an owner who signed in with Google
- **WHEN** the files of the data directory are read
- **THEN** none holds its e-mail address, in any case, and the database holds one owner row with a hash and a display name and one identity row with `google` and the subject id

#### Scenario: The hash is salted per server
- **GIVEN** two servers with their own data directories
- **WHEN** the same address signs in on both
- **THEN** the two stored hashes are different

#### Scenario: The logs hold no e-mail address
- **WHEN** a whitelisted address signs in, an address outside the whitelist is refused, and the owner signs out
- **THEN** the logs hold the events `sign-in`, `sign-in-refused` and `sign-out`, and no line holds either address

#### Scenario: The given name is kept only as the default folder's name
- **GIVEN** a whitelisted address that never signed in
- **WHEN** it signs in with the name "Ada Lovelace" and the given name "Augusta", and the server stops
- **THEN** the database holds "Augusta" only as the name of the owner's default folder, the owner row holds the display name "Ada Lovelace", and no log line holds "Augusta"

### Requirement: The session lives in a protected cookie

A successful sign-in SHALL set one session cookie named with the `__Host-` prefix, `HttpOnly`, `Secure`, `SameSite=Lax`, `Path=/`, without `Domain`, holding a random token; the server SHALL store only a hash of the token, and SHALL end the session after the session lifetime of its configuration.

#### Scenario: The session cookie is HttpOnly, Secure and Lax
- **WHEN** an owner signs in
- **THEN** the callback sets a cookie whose name starts with `__Host-` with the attributes `HttpOnly`, `Secure`, `SameSite=Lax` and `Path=/` and no `Domain`

#### Scenario: The database does not hold the token
- **GIVEN** a signed-in owner
- **WHEN** the database is read
- **THEN** no row holds the value of its session cookie

#### Scenario: A session ends after its lifetime
- **GIVEN** a server with a session lifetime of 1 second, and a signed-in owner
- **WHEN** 2 seconds pass and a client joins the owner's board with its session cookie
- **THEN** it receives the error `sign-in-required`

### Requirement: State-changing requests are protected against cross-site requests

The server SHALL refuse, with the status 403 and the code `forbidden` and without any change, a sign out or a change of display name that does not carry the CSRF token of its session in the header `X-CSRF-Token`, or whose `Origin` is not the server's public address.

#### Scenario: A sign out without the token is refused
- **GIVEN** a signed-in owner
- **WHEN** a client sends the sign out with the owner's cookie and no `X-CSRF-Token`
- **THEN** it receives the status 403 and the code `forbidden`, and the session still opens the owner's board

#### Scenario: A change of name from another origin is refused
- **GIVEN** a signed-in owner
- **WHEN** a client sends a change of display name with the owner's cookie, its CSRF token and `Origin: http://evil.example`
- **THEN** it receives the status 403 and the code `forbidden`, and the display name does not change

### Requirement: An owner signs out

The account menu, opened from the owner's own avatar in the top bar (see "The account menu opens from the owner's own avatar"), SHALL offer Sign out to a signed-in owner of an online board. Signing out SHALL end the session on the server, clear the cookie and show the sign-in screen; the token of an ended session SHALL never open a board again.

#### Scenario: Signing out shows the sign-in screen
- **GIVEN** a signed-in owner on its board "a"
- **WHEN** it opens the account menu from its own avatar and presses Sign out
- **THEN** the page shows the sign-in screen, and opening "a" again shows the sign-in screen

#### Scenario: The cookie of an ended session no longer works
- **GIVEN** an owner who kept the value of its session cookie and signed out
- **WHEN** a client joins its board with that cookie
- **THEN** it receives the error `sign-in-required`

### Requirement: An owner has a display name it can change

The display name of an owner SHALL be taken from the provider's `name` claim at its first sign-in (`Owner` when the claim is missing), and SHALL be kept at later sign-ins. The account menu SHALL show it in a field: a new name, trimmed, of 1 to 80 characters, SHALL be stored when the owner confirms it; an empty name SHALL be refused and the previous one kept. Changing the name SHALL NOT be an undo step of the board.

#### Scenario: The display name comes from the provider
- **WHEN** an address signs in for the first time with the name "Ada Lovelace"
- **THEN** the own avatar of the top bar is the button "Account: Ada Lovelace"

#### Scenario: The owner changes the display name
- **GIVEN** a signed-in owner on its board
- **WHEN** it opens the account menu from its own avatar, writes "Ada" in the name field and presses Enter
- **THEN** the own avatar is the button "Account: Ada", also after the page is reloaded

#### Scenario: A later sign-in keeps the changed name
- **GIVEN** an owner who changed its name to "Ada" and signed out
- **WHEN** it signs in again and the provider gives the name "Ada Lovelace"
- **THEN** the own avatar is the button "Account: Ada"

#### Scenario: An empty name is refused
- **GIVEN** a signed-in owner named "Ada"
- **WHEN** it empties the name field and presses Enter
- **THEN** the name stays "Ada"

#### Scenario: The name change is not an undo step
- **GIVEN** a signed-in owner who placed a Post-it, then changed its name to "Ada"
- **WHEN** it presses Cmd/Ctrl+Z, then Cmd/Ctrl+Shift+Z
- **THEN** the undo removes the Post-it and the redo puts it back, and the name stays "Ada" throughout

### Requirement: The page explains a board of another owner

When the server answers `not-owner`, the page SHALL show a screen saying so in place of the board, with the account menu to sign out, and SHALL NOT reconnect by itself.

#### Scenario: The board of another owner is explained
- **GIVEN** two whitelisted owners A and B, and a board "a" created by A
- **WHEN** B, signed in, opens the address of "a"
- **THEN** the page shows the screen saying that the board belongs to another owner, and no new connection is opened during 3 seconds

### Requirement: An owner deletes its account

The server SHALL delete the account of the signed-in owner on `DELETE /auth/account` carrying its session cookie, the CSRF token of that session in `X-CSRF-Token` and the server's `Origin`; any other request (no session, a guest or reader link token instead of a session, no or a wrong token, no or another `Origin`) SHALL be refused with 403 `forbidden` and change nothing. A request that passes these checks from a session that is not fresh (requirement "Deleting an account needs a recent sign-in at the provider") SHALL be refused with 403 `reauth-required` and change nothing. The deletion SHALL end every session of the account; remove for good every board whose owner list holds only this account, in the trash or not (for the admin entry of the whitelist also the boards stored before owner accounts), as a board deleted forever is removed (spec `documents-page`): with its owner list, its links and its versions, its images then collected once no other board or version names them (spec `sync-server`, "Unused images are collected"), and never written back by a change of its room not yet written; take the account out of the owner list of every other board, the remaining owner placed first becoming the board's first owner and the account its images count against; put every board it leaves to other owners in the default folder of its new first owner; and delete the owner, its identities and its folders. Once it answers, no row of the database SHALL name the account's id (owners, identities, sessions, owner lists, the stored owner of a board, folders) nor one of its folders, so that a later account given the same id inherits nothing. The removal of the account from the boards it shares, the new folders of those boards and the deletion of its rows SHALL happen in one transaction; a failure SHALL leave the account able to sign in and delete again. It SHALL answer 204 and clear the session cookie. The connections of the account SHALL be closed with the error `sign-in-required`, and the participants of a link of a removed board with `link-invalid`. The logs SHALL hold the event `account-deleted` with the counts of boards removed and left, and no e-mail address, name nor account id.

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

#### Scenario: The folders of a deleted account are erased
- **GIVEN** owners A and B, a folder "Clients" of A holding A's board "a" and A's board "s" with B as co-owner
- **WHEN** A deletes its account
- **THEN** the database holds no folder of A and no board placed in a folder of A, "a" is removed, and "s" is in the default folder of B

### Requirement: The deletion of an account is final

A deleted account SHALL NOT come back: a later sign-in of the same address SHALL be checked against the whitelist as any first sign-in and, when allowed, SHALL create a new account, with the provider's name and no board.

#### Scenario: A deleted owner signs in to a new empty account
- **GIVEN** an owner A, named "Ada" after a change of name, who owned the board "a", and deleted its account
- **WHEN** A signs in again and the provider gives the name "Ada Lovelace"
- **THEN** its session gives the name "Ada Lovelace", its list of boards is empty, and joining "a" creates an empty board of A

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

### Requirement: The account menu opens from the owner's own avatar

On an online board, the top bar SHALL hold no account button besides the list of participants: the signed-in owner's own avatar (see `presence`) SHALL open the account menu (display name field, My boards, Sign out, and no Share entry) on a press, Enter or Space. Escape, a second press or a press outside SHALL close it; Escape SHALL put the focus back on the avatar. The screen of a board of another owner keeps its account button.

#### Scenario: A press on the own avatar opens the account menu
- **GIVEN** a signed-in owner named "Ada" on its online board in English
- **WHEN** it presses its own avatar "AD" in the list of participants
- **THEN** the account menu opens with the field "Display name" holding "Ada", the link "My boards" and the button "Sign out", and the avatar carries `aria-expanded="true"`

#### Scenario: The top bar has no separate account button
- **GIVEN** a signed-in owner named "Ada" on its online board
- **WHEN** the board has joined
- **THEN** exactly one button of the page is named "Account: Ada", it is inside the own avatar of the list of participants, and no button of the top bar shows the text "Ada"

#### Scenario: The keyboard opens and Escape closes the account menu
- **GIVEN** a signed-in owner on its online board, the focus on its own avatar
- **WHEN** it presses Enter, then Escape, then Space
- **THEN** the menu opens with the focus in the name field, then closes with the focus back on the own avatar, then opens again

#### Scenario: Escape from a menu entry closes the account menu
- **GIVEN** a signed-in owner with the account menu open from its own avatar
- **WHEN** it moves the focus with Tab to "My boards", presses Escape, opens the menu again, moves the focus to "Sign out" and presses Escape
- **THEN** each time the menu closes and the focus is back on the own avatar

#### Scenario: Shift+Tab from the name field returns to the avatar
- **GIVEN** a signed-in owner with the account menu open from its own avatar, the focus in the name field
- **WHEN** it presses Shift+Tab
- **THEN** the focus is on the own avatar

#### Scenario: A press outside closes the account menu
- **GIVEN** a signed-in owner with the account menu open
- **WHEN** it presses the empty board
- **THEN** the menu is closed

#### Scenario: The account menu holds no Share entry
- **GIVEN** a signed-in owner with the account menu open
- **WHEN** it reads the menu
- **THEN** the menu holds no control named "Share"

#### Scenario: The screen of another owner's board keeps its account button
- **GIVEN** a signed-in owner "Ada" who opens the board of another owner
- **WHEN** the page shows the screen that explains it
- **THEN** the screen shows the button "Account: Ada", which opens the account menu with Sign out

### Requirement: The provider buttons follow the provider's guidelines

On the sign-in screen, each provider button SHALL be a white button holding the provider's mark followed by its label, as the provider's sign-in button guidelines ask: for Google a background `#FFFFFF`, a 1px border `#747775`, a text `#1F1F1F` in Roboto Medium and Google's current gradient "G"; for Microsoft a background `#FFFFFF`, a 1px border `#8C8C8C`, a text `#5E5E5E` in Selawik Semibold (Microsoft's open, metric-compatible stand-in of Segoe UI, which cannot be redistributed) and the four-square Microsoft mark. The mark SHALL be decorative (hidden from assistive technology), so that the accessible name stays the label "Sign in with Google" or "Sign in with Microsoft" in the language of the page. These colours SHALL NOT change with the theme of the server, while the card, its title, its message and the page around it keep the tokens of the theme. The labels, the order of the buttons, their addresses and their keyboard behaviour SHALL stay as they are, and a provider button focused from the keyboard SHALL show the focus ring of the tokens.

#### Scenario: The Google button follows Google's guidelines
- **GIVEN** a server with the providers Google and Microsoft and no theme
- **WHEN** a visitor without a session opens the address of a board
- **THEN** the link "Sign in with Google" has the background `#FFFFFF`, a 1px solid border `#747775` and the text colour `#1F1F1F`, and holds the Google mark, hidden from assistive technology, to the left of its label

#### Scenario: The Microsoft button follows Microsoft's guidelines
- **GIVEN** the same server
- **WHEN** a visitor without a session opens the address of a board
- **THEN** the link "Sign in with Microsoft" has the background `#FFFFFF`, a 1px solid border `#8C8C8C` and the text colour `#5E5E5E`, and holds the Microsoft mark, hidden from assistive technology, to the left of its label

#### Scenario: A theme leaves the provider buttons as their guidelines ask
- **GIVEN** a server whose theme `theme.css` sets `--ttufx-color-surface: #102030`, `--ttufx-color-text: #ffffff`, `--ttufx-button-background: #ff0000` and `--ttufx-button-text: #00ff00`
- **WHEN** a visitor without a session opens the address of a board
- **THEN** the card of the sign-in screen has the background `#102030` and its title the colour `#ffffff`, while the Google and Microsoft buttons keep the background, border and text colours of their guidelines

#### Scenario: A provider button focused from the keyboard shows the focus ring
- **GIVEN** a server with the providers Google and Microsoft and no theme
- **WHEN** a visitor without a session opens the address of a board and presses Tab until "Sign in with Google" has the focus, then Tab again
- **THEN** the Google button, then the Microsoft button, has the focus with an outline of 2px in the colour `#0b57d0`, and Enter on the focused button starts the sign-in at that provider

### Requirement: The account menu wears the tokens

In the account menu of a signed-in owner, the name field SHALL wear the field tokens (`--ttufx-field-background`, `--ttufx-field-text`, `--ttufx-field-border`, `--ttufx-field-radius`), the link My boards SHALL be in the link colour (`--ttufx-color-link`), and My boards and Sign out SHALL show, when focused from the keyboard, an outline of the width and colour of the focus ring tokens. The texts, the place of the menu, the order of its controls, their accessible names and their behaviour SHALL stay as they are.

#### Scenario: The name field and My boards of the account menu use the tokens
- **GIVEN** a signed-in owner A on an online board, with the default theme
- **WHEN** A opens the account menu
- **THEN** the name field has the background `#ffffff`, the text `#1a1a1a`, a 1px solid border `#8a8a8a` and a radius of 6 pixels, and My boards has the colour `#0b57d0`

#### Scenario: Sign out focused from the keyboard shows the focus ring
- **GIVEN** a signed-in owner A on an online board, with the default theme
- **WHEN** A opens the account menu and presses Tab from the name field until Sign out has the focus
- **THEN** My boards, then Sign out, has an outline of 2px, solid, in the colour `#0b57d0`

### Requirement: The provider marks are the providers' official files

The mark of each provider button SHALL be the provider's official file, unmodified, kept in `assets/brands/` with its source, date read, SHA-256 and terms of use: for Google the icon of the light square "Show text=No" button of Google's sign-in asset pack, for Microsoft `ms-symbollockup_mssymbol_19.svg` of Microsoft's sign-in branding guidelines. The page SHALL draw these files and no other drawing of either mark.

#### Scenario: The brand files are the providers' files unmodified
- **WHEN** the files `assets/brands/google-g.svg` and `assets/brands/microsoft.svg` are read
- **THEN** their SHA-256 are `6587b180203a99da15c0a041018e15c94ffd9556c4b9855bdc69806081a93791` and `929f48f88c8ca7f3f5d294be47ec4caf51acc28ac25340c19a903125d7ecd84a`, the values written in `assets/brands/README.md`; the Google file holds the colours of the gradient "G" (`#3186FF`, `#FF4641`) and none of the old four-colour "G" (`#EA4335`, `#4285F4`, `#FBBC05`, `#34A853`); the Microsoft file holds `#f25022`, `#7fba00`, `#00a4ef` and `#ffb900`

#### Scenario: The Google button draws Google's official file
- **GIVEN** a server with the providers Google and Microsoft and no theme
- **WHEN** a visitor without a session opens the address of a board
- **THEN** the Google mark of the link "Sign in with Google" is an image, hidden from assistive technology, whose bytes are those of `assets/brands/google-g.svg`, and it shows 20 by 20 pixels

#### Scenario: The Microsoft button draws Microsoft's official file
- **GIVEN** the same server
- **WHEN** a visitor without a session opens the address of a board
- **THEN** the Microsoft mark of the link "Sign in with Microsoft" is an image, hidden from assistive technology, whose bytes are those of `assets/brands/microsoft.svg`, and it shows 21 by 21 pixels

### Requirement: The provider buttons render in a bundled font

The label of the Google button SHALL render in Roboto of weight 500 and the label of the Microsoft button in Selawik of weight 600, each loaded as a woff2 file from the origin of the page. The page SHALL load no font from another origin, and its content security policy SHALL keep `font-src 'self' data:`. The licence notices that the build ships (`THIRD_PARTY_NOTICES`) SHALL carry the licence of both fonts, as the SIL Open Font License asks.

#### Scenario: The Google button renders in the bundled Roboto
- **GIVEN** a server with the providers Google and Microsoft and no theme
- **WHEN** a visitor without a session opens the address of a board
- **THEN** a Roboto font file is fetched from the origin of the page and answers `200` with the type `font/woff2`, the font set of the page holds a loaded face of the family "Roboto" and weight 500, `document.fonts.check('500 14px Roboto')` is true, and the font family of the link "Sign in with Google" starts with Roboto

#### Scenario: The Microsoft button renders in the bundled Selawik
- **GIVEN** the same server
- **WHEN** a visitor without a session opens the address of a board
- **THEN** a Selawik font file is fetched from the origin of the page and answers `200` with the type `font/woff2`, the font set of the page holds a loaded face of the family "Selawik" and weight 600, `document.fonts.check('600 15px Selawik')` is true, and the font family of the link "Sign in with Microsoft" starts with Selawik

#### Scenario: The sign-in screen loads no font from another origin
- **GIVEN** the same server
- **WHEN** a visitor without a session opens the address of a board and the sign-in screen has finished loading its fonts
- **THEN** every font request of the page went to the origin of the page, and the response of the page carries a content security policy with `font-src 'self' data:`

#### Scenario: The licence notices carry both fonts
- **GIVEN** the same server
- **WHEN** a visitor reads `THIRD_PARTY_NOTICES` from the origin of the page
- **THEN** it holds a block for Roboto with the copyright line of the Roboto Project Authors and a block for Selawik with the copyright line of Microsoft, each followed by the SIL Open Font License, Version 1.1
