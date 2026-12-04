# documents-page Specification

## Purpose

The documents page is the home of a signed-in owner on the online server (decision 0101): the boards it owns and the boards shared with it, the gestures that create, rename, duplicate, delete, restore and share them, and the trash; every right behind it is checked by the server.

## ADDED Requirements

### Requirement: Only a signed-in owner reaches the documents page

The documents page SHALL live at the address `/documents` of the online server, and the server SHALL send a request for its bare root `/` (no query) to `/documents`. The page SHALL show the sign-in screen of spec `owner-auth` in place of the list to a browser without a session; its sign-in comes back to `/documents`. Every route of the documents page SHALL answer 403 `forbidden` to a request without a valid session and its `X-CSRF-Token`, and a state-changing route also to a request whose `Origin` is not the server's public address; a guest or a reader of a link has no session and reaches no route of the page.

#### Scenario: The list needs a signed-in owner
- **GIVEN** a server with a signed-in owner A
- **WHEN** a client asks `GET /documents` without a session, then with only the guest token of a link of a board of A, then with A's session and without its `X-CSRF-Token`, then creates a board with A's session, its token and the header `Origin: http://evil.example`
- **THEN** the four answers are 403 `forbidden` and no board is stored

#### Scenario: The routes of a board refuse an owner outside its list
- **GIVEN** owners A and C signed in, a board "a" of A, and a board "t" of A in the trash
- **WHEN** C, with its session, token and the server's origin, renames "a", duplicates it, reads its pages and deletes it, then restores "t" and deletes "t" forever
- **THEN** every answer is 403 `forbidden`, "a" keeps its title and is not in the trash, "t" is still stored in the trash, and C owns no new board

#### Scenario: The routes of a board need the session, its token and the server's origin
- **GIVEN** a signed-in owner A, a board "a" of A, and a board "t" of A in the trash
- **WHEN** A renames "a", duplicates it, deletes it, restores "t" and deletes "t" forever, each once without a session, once without its `X-CSRF-Token` and once with the header `Origin: http://evil.example`
- **THEN** every answer is 403 `forbidden`, "a" keeps its title and is not in the trash, "t" is still stored in the trash, and A owns no new board

#### Scenario: The root of the server opens the documents page
- **WHEN** a browser (a request that accepts HTML) asks `/` of a server whose web page folder is set
- **THEN** the answer redirects to `/documents`; a client that does not accept HTML still receives the page itself (sync-server, "The root gives the page")

#### Scenario: A visitor without a session is asked to sign in
- **WHEN** a visitor without a session opens `/documents`
- **THEN** the page shows the sign-in screen with the buttons "Sign in with Google" and "Sign in with Microsoft" and no list of boards

### Requirement: The documents page warns that the server keeps no backup

The documents page SHALL show at its top, always visible while the list scrolls, the banner "This server has no backup policy. Remember to export your important boards locally."

#### Scenario: The banner is shown
- **GIVEN** a signed-in owner A with 30 boards
- **WHEN** A opens the documents page and scrolls to the end of the list
- **THEN** the banner "This server has no backup policy. Remember to export your important boards locally." is visible

### Requirement: The documents page lists the owner's boards and the boards shared with it

The documents page SHALL list under "My boards" the boards whose first owner is the signed-in owner (and, for the admin entry, the boards stored before owner accounts), and under "Shared with me" the boards in whose owner list it holds another place. Each board SHALL show its title ("Untitled board" for a board without a title) and the date of its last change, the most recently changed first; a board in the trash SHALL NOT be listed there. Pressing a board SHALL open it at `/?board=<name>`. The server SHALL list only boards whose owner list holds the caller, and SHALL list the boards stored before this change without a title (the server never stored one).

#### Scenario: The server lists the boards of the caller only
- **GIVEN** owners A, B and C signed in, a board "a" created by A, a board "b" created by B with A added as co-owner, and a board "c" created by C
- **WHEN** A asks `GET /documents`
- **THEN** the answer gives "a" under `mine` and "b" under `shared`, and does not name "c"

#### Scenario: A board stored before the title column is listed
- **GIVEN** a data directory whose database is at schema version 4 and holds a board "a" of the admin (its title was never stored: the document JSON leaves out the title, which lives in the manifest of a file)
- **WHEN** the server starts on it and the admin asks `GET /documents`
- **THEN** the answer gives "a" under `mine` with the title "" (shown "Untitled board")

#### Scenario: The owner sees its boards and the boards shared with it
- **GIVEN** owners A and B signed in, a board of A titled "Plan", and a board of B titled "Target" with A added as co-owner
- **WHEN** A opens the documents page
- **THEN** "My boards" holds "Plan" with the date of today and "Shared with me" holds "Target"

#### Scenario: A board without a title is named Untitled board
- **GIVEN** a signed-in owner A who joined the unknown board "fresh"
- **WHEN** A opens the documents page
- **THEN** "My boards" holds "Untitled board"

#### Scenario: Pressing a board opens it
- **GIVEN** a signed-in owner A with a board titled "Plan" holding a Post-it
- **WHEN** A presses "Plan" on the documents page
- **THEN** the page shows the board with the Post-it, joined as owner

### Requirement: An owner creates a board from the documents page

New board SHALL ask the server to create a board: the server SHALL draw a new name, store an empty document whose only owner is the caller, and answer its name; the page SHALL then open it.

#### Scenario: The server creates a board of the caller
- **GIVEN** a signed-in owner A
- **WHEN** A creates a board through the server with its session, token and the server's origin
- **THEN** the answer is 200 with a new name of 22 characters, the database holds that board with an empty title and A alone in its owner list, and A joining it is accepted as owner with an empty document

#### Scenario: New board opens an empty board of the owner
- **GIVEN** a signed-in owner A on the documents page
- **WHEN** A presses New board
- **THEN** the page shows an empty board joined as owner, and the documents page of A then lists one more board under "My boards"

### Requirement: An owner renames a board from the documents page

Rename SHALL set the title of the document, the same title as the Properties dialog shows. The server SHALL accept a title of 1 to `max_title_chars` characters once trimmed (else 400 `bad-title`), store it, and, when the board is open, send it to its participants as a change of the document's properties.

#### Scenario: The owner renames a board
- **GIVEN** a signed-in owner A with a board titled "Plan"
- **WHEN** A presses Rename on "Plan", types "Target" and confirms
- **THEN** the list shows "Target" in place of "Plan", and the board opened then has the title "Target" in its Properties

#### Scenario: A rename reaches the participants of an open board
- **GIVEN** owners A and B, a board "a" of A with B as co-owner, and B joined to "a"
- **WHEN** A sets the title of "a" to "Target" through the server
- **THEN** B receives a change of the document's properties with the title "Target"

#### Scenario: A rename of a board nobody has open is stored
- **GIVEN** a signed-in owner A with a board "a" that no participant has open
- **WHEN** A sets the title of "a" to "Target" through the server, then joins "a"
- **THEN** the answer is 200, `GET /documents` gives "a" titled "Target", and the document A receives on joining has the title "Target"

#### Scenario: A blank title is refused
- **GIVEN** a signed-in owner A with a board "a"
- **WHEN** A sets the title of "a" to "   "
- **THEN** the answer is 400 `bad-title` and the title of "a" does not change

#### Scenario: A rename of a board never written is stored
- **GIVEN** a signed-in owner A with a board "a" joined once and never written, that no participant has open
- **WHEN** A sets the title of "a" to "Target" through the server
- **THEN** the answer is 200 and `GET /documents` gives "a" titled "Target"

### Requirement: An owner duplicates a board

Duplicate SHALL make a new board holding the pages, shapes and settings of the board, titled "Copy of <title>", whose only owner is the caller; the links and the other owners SHALL NOT be copied. The images of the copy SHALL count against the caller's quota, and a copy that would exceed it SHALL be refused with 400 `quota-exceeded`, storing nothing.

#### Scenario: Duplicate makes a copy of the owner's own
- **GIVEN** owners A and B signed in, a board of B titled "Target" holding a Post-it, with A added as co-owner and a guest link
- **WHEN** A presses Duplicate on "Target" under "Shared with me"
- **THEN** "My boards" of A holds "Copy of Target", which opens with the Post-it

#### Scenario: The server duplicates a board for the caller only
- **GIVEN** owners A and B signed in, a board "b" of B holding a Post-it and an image, with A added as co-owner and a guest link
- **WHEN** A duplicates "b" through the server with the title "Copy of Target"
- **THEN** the answer is 200 with a new name; the database holds that board titled "Copy of Target" with A alone in its owner list, no link and the image of "b"; A joining it receives the Post-it and the image; and "b" keeps its owners, its link and its title

#### Scenario: A duplicate beyond the quota is refused
- **GIVEN** owners A and B signed in, A's quota of 1 000 bytes, a board of B holding an image of 2 000 bytes with A added as co-owner
- **WHEN** A duplicates that board
- **THEN** the answer is 400 `quota-exceeded` and A owns no new board

### Requirement: Deleting a board puts it in the trash

Delete SHALL ask for confirmation, then move the board to the trash. Any owner of the board SHALL be allowed to delete it. A board in the trash SHALL NOT be joined: an owner gets the error `in-trash`, a participant of a link gets `link-invalid`; the participants of the board when it is deleted SHALL receive the same errors and be closed. The page SHALL show, for `in-trash`, the screen "This board is in the trash. Restore it from My boards." and SHALL NOT reconnect.

#### Scenario: Delete moves a board to the trash
- **GIVEN** a signed-in owner A with a board titled "Plan"
- **WHEN** A presses Delete on "Plan" and confirms
- **THEN** "Plan" leaves "My boards" and is listed in the Trash

#### Scenario: A co-owner deletes a board
- **GIVEN** owners A and B, a board "a" created by A with B added as co-owner
- **WHEN** B deletes "a" through the server
- **THEN** the answer is 204 and "a" is in the trash of A and of B

#### Scenario: A board in the trash closes and refuses its participants
- **GIVEN** a board "a" of an owner A with B as co-owner, B joined to "a" as owner, and a guest joined with its guest link
- **WHEN** A deletes "a", then B and the guest join "a" again
- **THEN** B receives `in-trash` and the guest `link-invalid`, both are closed, and both joins again get the same errors

#### Scenario: The page explains a board in the trash
- **GIVEN** a signed-in owner A whose board "a" is in the trash
- **WHEN** A opens `/?board=a`
- **THEN** the page shows "This board is in the trash. Restore it from My boards." in place of the board, and no new connection is opened during 3 seconds

### Requirement: The trash keeps a board for a configured time

The documents page SHALL list under "Trash" the deleted boards of the owner, each with Restore and Delete forever. Restore SHALL put the board back where it was, with its owners and links. Delete forever SHALL ask for confirmation, then remove the board, its owner list and its links for good; the server SHALL refuse it with 400 `not-in-trash` for a board that is not in the trash. The server SHALL remove for good every board that stayed in the trash longer than `trash_seconds` of its configuration (default 30 days), checked at each collection of unused images.

#### Scenario: Restore brings a board back
- **GIVEN** a signed-in owner A whose board "Plan" is in the trash
- **WHEN** A presses Restore on "Plan"
- **THEN** "Plan" is listed again under "My boards" and opens as before

#### Scenario: Delete forever removes a board
- **GIVEN** a signed-in owner A whose board "Plan" is in the trash
- **WHEN** A presses Delete forever on "Plan" and confirms
- **THEN** "Plan" is listed nowhere on the documents page

#### Scenario: The server restores a board
- **GIVEN** a board "a" of an owner A with B as co-owner and a guest link, put in the trash by A
- **WHEN** A restores "a" through the server, then B and the guest join "a"
- **THEN** the answer is 204, `GET /documents` gives "a" under `mine` of A and no longer in the trash, B joins as owner and the guest joins with its link

#### Scenario: A board outside the trash is not restored
- **GIVEN** a signed-in owner A with a board "a" not in the trash
- **WHEN** A restores "a" through the server
- **THEN** the answer is 400 `not-in-trash`

#### Scenario: The server deletes forever a board in the trash
- **GIVEN** a board "a" of an owner A with B as co-owner, a guest link and an image, B joined to "a" and placing a Post-it just before A puts "a" in the trash
- **WHEN** A deletes "a" forever through the server, and 3 seconds pass with `media_gc_seconds = 1`
- **THEN** the answer is 204, and the database holds no row of "a" in `documents`, `document_owners`, `links` or `document_media`

#### Scenario: A board outside the trash is not deleted forever
- **GIVEN** a signed-in owner A with a board "a" not in the trash
- **WHEN** A asks to delete "a" forever through the server
- **THEN** the answer is 400 `not-in-trash` and "a" is still stored

#### Scenario: A board restored before its removal is kept
- **GIVEN** a board "a" of A checked in the trash by a Delete forever or by the purge of the trash
- **WHEN** "a" is restored before the server removes it
- **THEN** the removal removes nothing and "a" is still stored with its owners

#### Scenario: The server empties the trash after its time
- **GIVEN** a server configured with `trash_seconds = 1` and `media_gc_seconds = 1`, and a board "a" of A put in the trash
- **WHEN** 3 seconds pass
- **THEN** the database holds no document "a"

### Requirement: The owner searches its boards by title

The documents page SHALL hold a search field; while it is not blank, every section SHALL list only the boards whose title holds its words, ignoring case and accents.

#### Scenario: Search keeps the matching boards
- **GIVEN** a signed-in owner A with the boards "Plan", "Target" and "Planning crew"
- **WHEN** A types "plan" in the search field
- **THEN** "My boards" lists "Plan" and "Planning crew" and not "Target"

### Requirement: Each board of the documents page has a Share button

Each board under "My boards" and "Shared with me" SHALL have a Share button opening the Share dialog of spec `sharing` for that board, with its pages (the first page ticked for a new link), its links and its owners.

#### Scenario: The server gives the pages of a board to its owners
- **GIVEN** a signed-in owner A with a board "a" of the pages "Today" and "Target"
- **WHEN** A asks the pages of "a" through the server with its session and token
- **THEN** the answer gives the ids and names of "Today" and "Target" in their order

#### Scenario: The Share button of a board opens its Share dialog
- **GIVEN** a signed-in owner A with a board "Plan" of the pages "Today" and "Target", and no link yet
- **WHEN** A presses Share on "Plan" and then Copy link
- **THEN** the dialog "Share" shows the checkboxes "Today" ticked and "Target" unticked and the owners section, and the clipboard holds an address with `?board=` and `&guest=`

### Requirement: An online board leads back to the documents page

The account menu of an online board joined by a signed-in owner SHALL hold a "My boards" entry that opens `/documents`.

#### Scenario: My boards leaves the board for the documents page
- **GIVEN** a signed-in owner A on its board "a"
- **WHEN** A opens the account menu and presses My boards
- **THEN** the page shows the documents page with "a" under "My boards"

### Requirement: Managing documents is not an undo step

Creating, renaming, duplicating, deleting, restoring and deleting forever a board SHALL NOT be undo steps of any board: a rename received by an open board is a remote change, outside its history.

#### Scenario: Undo after a rename undoes the gesture before
- **GIVEN** a signed-in owner A on its board "a" who placed a Post-it, and the title of "a" then set to "Target" from the documents page in another tab
- **WHEN** A presses Cmd/Ctrl+Z on the board, then Cmd/Ctrl+Shift+Z
- **THEN** the undo removes the Post-it and the redo puts it back, and the title stays "Target" throughout
