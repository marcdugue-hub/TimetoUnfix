## MODIFIED Requirements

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
