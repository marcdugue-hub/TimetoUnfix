## ADDED Requirements

### Requirement: Sharing a board neither copies nor moves it

Adding a co-owner, or removing an owner other than the first of the list, SHALL keep the board one board in the folder of its creator (spec `documents-page`, "A board belongs to one folder of its creator"): no copy is made, and the co-owner lists it under "Shared with me" in its creator's folder. A guest or reader link opened by a signed-in owner SHALL NOT add the board to that owner's documents page.

#### Scenario: Adding a co-owner keeps the board in the creator's folder
- **GIVEN** owners A and B signed in, and a board "s" of A in A's folder "Clients"
- **WHEN** A adds the address of B to "s", then A and B ask `GET /documents`
- **THEN** the database holds one board "s", A's answer gives "s" under `mine` in "Clients", and B's gives "s" under `shared` in "Clients" and no new board under `mine`

#### Scenario: A link does not list the board for a signed-in owner
- **GIVEN** owners A and B signed in, a board "Plan" of A with a guest link and a reader link
- **WHEN** B, in its signed-in browser, opens the guest link of "Plan", gives a name and joins, then opens the reader link, then opens the documents page
- **THEN** B's documents page lists "Plan" neither under "My boards" nor under "Shared with me"

## MODIFIED Requirements

### Requirement: An owner removes an owner

A signed-in owner of a document SHALL remove any owner of its list, the creator and itself included. The server SHALL refuse with the status 400 and the code `last-owner` the removal of the only owner, and with the status 404 and the code `no-owner` the removal of an account that is not in the list. Only a signed-in owner of the document, with its CSRF token and the server's `Origin`, SHALL remove an owner; any other request SHALL get the status 403 and the code `forbidden`, changing nothing. Two removals at the same time SHALL never leave a document without an owner. When the removed owner is the first of the list, the remaining owner placed first SHALL become the first owner of the document, in the same transaction, and the document SHALL go to that owner's default folder (spec `documents-page`, "A board belongs to one folder of its creator"); the account its images count against SHALL stay as before. A removed owner SHALL lose every right on the document at once: its connections to the document SHALL receive the error `not-owner` and be closed, its upload key SHALL be refused, its requests on the links and the owners of the document SHALL get `forbidden`, and its later joins SHALL get `not-owner`.

#### Scenario: A co-owner removes the creator
- **GIVEN** two whitelisted owners A and B, both signed in, a board "a" created by A, and B added to "a"
- **WHEN** B removes A from "a", then A reads the links of "a", then A joins "a"
- **THEN** the answer lists B alone, A's read gets the status 403 and the code `forbidden`, and A receives the error `not-owner` and is closed

#### Scenario: Removing the creator gives the board to the next owner
- **GIVEN** owners A, B and C signed in, a board "a" created by A in a folder "Clients" of A, with B then C added as co-owners
- **WHEN** B removes A from "a", then B and C ask `GET /documents`
- **THEN** the owner list of "a" is B then C, B's answer gives "a" under `mine` with the id of B's default folder, and C's gives "a" under `shared` in B's default folder

#### Scenario: A removed owner is closed
- **GIVEN** two whitelisted owners A and B, both signed in and joined to the board "a" created by A, B added to "a"
- **WHEN** A removes B from "a", then an image is uploaded to "a" with the upload key of B's welcome
- **THEN** B receives the error `not-owner` and its connection is closed, the upload gets the status 403 and the code `forbidden`, and A stays connected

#### Scenario: Only an owner of the board removes its owners
- **GIVEN** three whitelisted owners A, B and C, all signed in, a board "a" created by A, and B added to "a"
- **WHEN** C removes B from "a", then A removes B without `X-CSRF-Token`, then with `Origin: http://evil.example`
- **THEN** the three answers have the status 403 and the code `forbidden`, and the owner list of "a" holds A and B

#### Scenario: Two owners who remove each other at once leave one owner
- **GIVEN** two whitelisted owners A and B, both signed in, a board "a" created by A, and B added to "a"
- **WHEN** A removes B and B removes A at the same time
- **THEN** exactly one answer has the status 200, the other has the status 403 with the code `forbidden` or 400 with the code `last-owner`, and the owner list of "a" holds exactly one owner

#### Scenario: The last owner cannot be removed
- **GIVEN** an owner A signed in and its board "a"
- **WHEN** A removes itself from "a"
- **THEN** it receives the status 400 and the code `last-owner`, and A still joins "a" as owner

#### Scenario: An account outside the list cannot be removed
- **GIVEN** an owner A signed in and its board "a"
- **WHEN** A removes from "a" an account id that is not in its list
- **THEN** it receives the status 404 and the code `no-owner`, and the owner list of "a" holds A alone
