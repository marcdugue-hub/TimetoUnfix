# Spec Delta

## ADDED Requirements

### Requirement: An owner adds a co-owner by e-mail

A signed-in owner of a document SHALL add an owner by its e-mail address. The server SHALL hash the address with its salt (spec `owner-auth`) and SHALL refuse, with the status 400 and the code `not-whitelisted` and without any change, an address whose hash is not on the whitelist; otherwise it SHALL append that account to the owner list of the document (once: adding an owner already listed changes nothing), creating the account without a name when the address never signed in. A document stored before owner accounts SHALL keep the admin as its first owner. The address SHALL be stored neither in clear nor in a log line. Only a signed-in owner of the document, with its CSRF token and the server's `Origin`, SHALL read or change the list; any other request SHALL get the status 403 and the code `forbidden`, changing nothing.

#### Scenario: An owner adds a whitelisted address
- **GIVEN** two whitelisted owners A and B, A signed in and its board "a", B never signed in
- **WHEN** A adds the address of B to "a", then B signs in and joins "a"
- **THEN** the answer has the status 200 and lists A then an owner without a name, and B's welcome gives it the role owner

#### Scenario: An address outside the whitelist is refused
- **GIVEN** an owner A signed in and its board "a"
- **WHEN** A adds an address that is not on the whitelist to "a"
- **THEN** it receives the status 400 and the code `not-whitelisted`, and the owner list of "a" holds A alone

#### Scenario: Adding an owner twice keeps one entry
- **GIVEN** an owner A signed in, its board "a", and the whitelisted address of B
- **WHEN** A adds the address of B to "a" twice, the second time in capitals and with spaces around it
- **THEN** both answers have the status 200 and the owner list of "a" holds A and B, once each

#### Scenario: The address of a co-owner is neither stored nor logged
- **GIVEN** an owner A signed in, its board "a", and the whitelisted address of B
- **WHEN** A adds the address of B to "a", then an address that is not on the whitelist, and the server stops
- **THEN** no file of the data directory holds either address, and the logs hold the event `owner-added` and no line holding either address

#### Scenario: Only an owner of the board changes its owners
- **GIVEN** two whitelisted owners A and B, both signed in, and a board "a" created by A
- **WHEN** B adds its own address to "a", then A adds the address of B without `X-CSRF-Token`, then with `Origin: http://evil.example`
- **THEN** the three answers have the status 403 and the code `forbidden`, and the owner list of "a" holds A alone

#### Scenario: A board made before sign-in keeps the admin
- **GIVEN** a data directory holding a board "old" stored by a server without owner accounts, a whitelist whose admin entry is A, and the whitelisted address of B
- **WHEN** A signs in and adds the address of B to "old"
- **THEN** the owner list of "old" holds A first and B second, and both join "old" as owner

### Requirement: An owner removes an owner

A signed-in owner of a document SHALL remove any owner of its list, the creator and itself included. The server SHALL refuse with the status 400 and the code `last-owner` the removal of the only owner, and with the status 404 and the code `no-owner` the removal of an account that is not in the list. Only a signed-in owner of the document, with its CSRF token and the server's `Origin`, SHALL remove an owner; any other request SHALL get the status 403 and the code `forbidden`, changing nothing. Two removals at the same time SHALL never leave a document without an owner. A removed owner SHALL lose every right on the document at once: its connections to the document SHALL receive the error `not-owner` and be closed, its upload key SHALL be refused, its requests on the links and the owners of the document SHALL get `forbidden`, and its later joins SHALL get `not-owner`.

#### Scenario: A co-owner removes the creator
- **GIVEN** two whitelisted owners A and B, both signed in, a board "a" created by A, and B added to "a"
- **WHEN** B removes A from "a", then A reads the links of "a", then A joins "a"
- **THEN** the answer lists B alone, A's read gets the status 403 and the code `forbidden`, and A receives the error `not-owner` and is closed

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

### Requirement: Every owner has the same rights

Every owner of a document's list SHALL have the rights of its creator: join it as owner, read, set and regenerate its links, add and remove its owners. The images of a document SHALL count against the storage quota of its creator, whoever uploads them, also after the creator is removed from the list.

#### Scenario: A co-owner manages the links
- **GIVEN** two whitelisted owners A and B, both signed in, a board "a" created by A, and B added to "a"
- **WHEN** B sets the guest link of "a" to share its first page, then regenerates it
- **THEN** both answers have the status 200, and A reads the new token of the guest link

#### Scenario: A co-owner's image counts against the creator
- **GIVEN** a whitelisted owner A with a quota of 1 KB and a whitelisted owner B with a quota of 10 MB, both signed in, a board "a" created by A, and B added to "a"
- **WHEN** B uploads a 5 KB image to "a"
- **THEN** the upload is refused with `quota-exceeded`

#### Scenario: A removed creator still carries the board's images
- **GIVEN** an admin entry C and a whitelisted owner B with a quota of 10 MB each, a whitelisted owner A with a quota of 8 KB, A and B signed in, a board "a" created by A holding a 5 KB image uploaded by A, B added to "a", and A removed by B before the board's first snapshot
- **WHEN** B uploads another 5 KB image to "a"
- **THEN** the upload is refused with `quota-exceeded`

### Requirement: The Share dialog lists the owners

The Share dialog of a signed-in owner SHALL hold a section "Owners" that lists the owners of the board in the order of the list, each by its display name, "(you)" after the owner looking at it, "Not signed in yet" for an owner that never signed in, with one Remove button each, disabled while the list holds one owner; Remove SHALL ask "Remove this owner from the board?" before removing. The section SHALL have a field "Owner's e-mail address" and an Add button, disabled while the field is blank: Add SHALL add the address, empty the field and show the new list, or show "This address is not on the list of owners of this server." and keep the list.

#### Scenario: The owner sees the owners of its board
- **GIVEN** a whitelisted owner named "Ada", signed in on its board "a"
- **WHEN** it opens the Share dialog
- **THEN** the section "Owners" lists "Ada (you)" alone, and its Remove button is disabled

#### Scenario: An owner adds a co-owner from the Share dialog
- **GIVEN** two whitelisted owners A, signed in on its board "a", and B, who never signed in
- **WHEN** A types the address of B in the field "Owner's e-mail address" and presses Add, then B signs in another browser and opens "a"
- **THEN** A's list holds A then "Not signed in yet", the field is empty, and B's page shows the board "a"

#### Scenario: An address outside the whitelist is explained
- **GIVEN** a signed-in owner on its board with the Share dialog open
- **WHEN** it types an address that is not on the whitelist and presses Add
- **THEN** the dialog shows "This address is not on the list of owners of this server.", and the list holds the owner alone

#### Scenario: An owner removes a co-owner from the Share dialog
- **GIVEN** two whitelisted owners A and B, both signed in, each with a page on the board "a" created by A, B added to "a"
- **WHEN** A opens the Share dialog, presses Remove on B and confirms
- **THEN** A's list holds A alone, and B's page shows the screen saying that the board belongs to another owner

#### Scenario: An owner who removes itself leaves the board
- **GIVEN** two whitelisted owners A and B, both signed in, a board "a" created by A, B added to "a", and B's page on "a"
- **WHEN** B opens the Share dialog, presses Remove on itself and confirms
- **THEN** B's page shows the screen saying that the board belongs to another owner, and A still opens "a" as owner

### Requirement: Managing owners is not an undo step

Adding and removing an owner SHALL change nothing in the document and SHALL NOT be undo steps.

#### Scenario: Undo after adding an owner undoes the gesture before
- **GIVEN** a signed-in owner on its board who placed a Post-it, then added a whitelisted address in the Share dialog and closed the dialog
- **WHEN** it presses Cmd/Ctrl+Z, then Cmd/Ctrl+Shift+Z
- **THEN** the undo removes the Post-it and the redo puts it back, and the owner list holds both owners throughout
