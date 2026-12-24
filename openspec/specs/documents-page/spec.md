# documents-page Specification

## Purpose

The documents page is the home of a signed-in owner on the online server (decision 0101): the boards it owns and the boards shared with it, the gestures that create, rename, duplicate, delete, restore and share them, and the trash; every right behind it is checked by the server.

## Requirements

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

The documents page SHALL list under "My boards" the boards whose first owner is the signed-in owner (and, for the admin entry, the boards stored before owner accounts), grouped by folder (requirement "My boards groups the boards by folder"), and under "Shared with me" the boards in whose owner list it holds another place, grouped by their creator's folder. Each board SHALL show its title ("Untitled board" for a board without a title) and the date of its last change, the most recently changed first within its folder; a board in the trash SHALL NOT be listed there. Pressing a board SHALL open it at `/?board=<name>`. The server SHALL list only boards whose owner list holds the caller, and SHALL list the boards stored before this change without a title (the server never stored one).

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

Each board under "My boards" and "Shared with me" SHALL have a Share item in its More menu (spec `documents-page`, "Each board row groups its secondary actions in a More menu"), opening the Share dialog of spec `sharing` for that board, with its pages (the first page ticked for a new link), its links and its owners.

#### Scenario: The server gives the pages of a board to its owners
- **GIVEN** a signed-in owner A with a board "a" of the pages "Today" and "Target"
- **WHEN** A asks the pages of "a" through the server with its session and token
- **THEN** the answer gives the ids and names of "Today" and "Target" in their order

#### Scenario: The Share button of a board opens its Share dialog
- **GIVEN** a signed-in owner A with a board "Plan" of the pages "Today" and "Target", and no link yet
- **WHEN** A chooses Share in the More menu of "Plan" and then presses Copy link
- **THEN** the dialog "Share" shows the checkboxes "Today" ticked and "Target" unticked and the owners section, and the clipboard holds an address with `?board=` and `&guest=`

### Requirement: An online board leads back to the documents page

The account menu of an online board joined by a signed-in owner SHALL hold a "My boards" entry that opens `/documents`.

#### Scenario: My boards leaves the board for the documents page
- **GIVEN** a signed-in owner A on its board "a"
- **WHEN** A opens the account menu and presses My boards
- **THEN** the page shows the documents page with "a" under "My boards"

### Requirement: Managing documents is not an undo step

Creating, renaming, duplicating, deleting, restoring, deleting forever and moving a board, and creating, renaming and deleting a folder, SHALL NOT be undo steps of any board: a rename received by an open board is a remote change, outside its history, and a move or a folder change sends nothing to an open board.

#### Scenario: Undo after a rename undoes the gesture before
- **GIVEN** a signed-in owner A on its board "a" who placed a Post-it, and the title of "a" then set to "Target" from the documents page in another tab
- **WHEN** A presses Cmd/Ctrl+Z on the board, then Cmd/Ctrl+Shift+Z
- **THEN** the undo removes the Post-it and the redo puts it back, and the title stays "Target" throughout

#### Scenario: Undo after a move undoes the gesture before
- **GIVEN** a signed-in owner A on its board "Plan" who placed a Post-it, then, from the documents page in another tab, created the folder "Clients", moved "Plan" into it and renamed "Clients" to "Customers"
- **WHEN** A presses Cmd/Ctrl+Z on the board, then Cmd/Ctrl+Shift+Z
- **THEN** the undo removes the Post-it and the redo puts it back, and the documents page still shows "Plan" in "Customers"

### Requirement: An owner imports a .ttufx file as a new board

The documents page SHALL hold an "Import a board" button that lets a signed-in owner choose a `.ttufx` file. The page SHALL check the file with the codec in the browser, the checks of the desktop Open (spec `document-file`, "Files that are refused"), and show a refused file's message without sending it. The server SHALL check the file again with the same codec: a request without a valid session, its `X-CSRF-Token` and the server's `Origin` SHALL be answered 403 `forbidden`; these checks SHALL be made before the body is read; a body larger than `max_import_bytes` of its configuration (default 104 857 600) 413 `too-large`, without ever holding more than that limit in memory; an archive listing more entries than `max_import_entries` (default 10 000) or unpacking to more than `max_import_unpacked_bytes` (default 268 435 456) 400 `too-large-unpacked`; a file the codec refuses 400 `invalid-file` (400 `too-new` for a newer format); more shapes than `max_shapes_per_document` 400 `too-many-shapes`; an image the image pipeline of the online images (with its SVG sanitizer) refuses or changes 400 `bad-image`; images beyond the caller's quota 400 `quota-exceeded`; a disk below its minimum free space 507 `disk-full`. An accepted file SHALL become, in one step, a new board whose only owner is the caller, holding the file's document unchanged, titled with the file's title, its images stored and counted against the caller; a refused file SHALL store nothing. The page SHALL then list the new board under "My boards".

#### Scenario: The server imports a file as a board of the caller
- **GIVEN** a signed-in owner A and a `.ttufx` titled "Plan" holding two pages, a locked Post-it and an image
- **WHEN** A sends the file to the import route with its session, token and the server's origin
- **THEN** the answer is 200 with a new name of 22 characters, the database holds that board titled "Plan" with A alone in its owner list and the image linked to it, A's usage grew by the size of the image, and A joining it receives the two pages, the locked Post-it and the image

#### Scenario: The import route needs the session, its token and the server's origin
- **GIVEN** a signed-in owner A, and the guest token of a link of a board of A
- **WHEN** a valid `.ttufx` is sent to the import route without a session, with only the guest token, with A's session and without its token, and with A's session, its token and the header `Origin: http://evil.example`
- **THEN** the four answers are 403 `forbidden` and no board is stored

#### Scenario: The server refuses a file the codec refuses
- **GIVEN** a signed-in owner A
- **WHEN** A sends to the import route a file that is not an archive, then a `.ttufx` whose image names an undeclared asset, then a `.ttufx` of a newer format version
- **THEN** the answers are 400 `invalid-file`, 400 `invalid-file` and 400 `too-new`, and A owns no new board

#### Scenario: The server refuses a file beyond its limits
- **GIVEN** a server configured with `max_import_bytes = 20000` and `max_shapes_per_document = 3`, and a signed-in owner A with a quota of 1 000 bytes
- **WHEN** A sends a file of 30 000 bytes, then a `.ttufx` of four Post-its, then a `.ttufx` holding an image of 2 000 bytes
- **THEN** the answers are 413 `too-large`, 400 `too-many-shapes` and 400 `quota-exceeded`, A owns no new board and A's usage is unchanged

#### Scenario: The server refuses an image the pipeline would change
- **GIVEN** a signed-in owner A and a `.ttufx` whose PNG asset carries a `tEXt` chunk (declared with the id of those bytes)
- **WHEN** A sends it to the import route
- **THEN** the answer is 400 `bad-image` and no board and no image are stored

#### Scenario: The server refuses an archive that unpacks beyond its limits
- **GIVEN** a server configured with `max_import_entries = 50` and `max_import_unpacked_bytes = 1000000`, and a signed-in owner A
- **WHEN** A sends an archive of 60 entries, then a `.ttufx` whose `document.json` unpacks to 2 000 000 bytes, then a `.ttufx` whose asset declares 100 bytes but unpacks to 2 000 000 bytes
- **THEN** the three answers are 400 `too-large-unpacked`, A owns no new board and A's usage is unchanged

#### Scenario: Import a board lists the imported board
- **GIVEN** a signed-in owner A on the documents page and a `.ttufx` titled "Plan" holding a Post-it
- **WHEN** A presses Import a board and chooses the file
- **THEN** "My boards" holds "Plan", which opens with the Post-it, joined as owner

#### Scenario: A refused file is explained and not sent
- **GIVEN** a signed-in owner A on the documents page
- **WHEN** A presses Import a board and chooses a file `notes.ttufx` that is not an archive
- **THEN** the page shows "notes.ttufx could not be imported: it is not a valid TimeToUnfix file.", no request reaches the import route, and "My boards" is unchanged

### Requirement: An owner downloads a board as a .ttufx file from the documents page

Each board under "My boards" and "Shared with me" SHALL have a Download item in its More menu that saves the board's current document, with every image it shows, as a `.ttufx` file named after its title (`untitled.ttufx` without a title), built in the browser by the codec. The server SHALL give the document of a board only to an owner of its list, with its session, its `X-CSRF-Token` and, when one is sent, the server's `Origin` (else 403 `forbidden`), and SHALL answer 400 `in-trash` for a board in the trash; the document of an open board is the one its participants hold.

#### Scenario: The server gives the document of a board to its owners
- **GIVEN** owners A and B, a board "a" of A titled "Plan" with B as co-owner, and B joined to "a" and placing a Post-it
- **WHEN** A asks the document of "a" through the server
- **THEN** the answer is 200 with the title "Plan" and a document holding the Post-it

#### Scenario: The document of a board is refused outside its owners
- **GIVEN** owners A and C signed in, a board "a" of A with a guest link and a reader link, and a board "t" of A in the trash
- **WHEN** the document of "a" is asked without a session, with the guest token, with the reader token, with A's session and without its token, and by C with its session and token; then A asks the document of "t"
- **THEN** the first five answers are 403 `forbidden` and the last is 400 `in-trash`

#### Scenario: Download saves the board as a file
- **GIVEN** a signed-in owner A with a board titled "Plan" holding a locked Post-it and an image
- **WHEN** A chooses Download in the More menu of "Plan" on the documents page
- **THEN** the browser receives `Plan.ttufx`, whose `document.json` holds the locked Post-it and whose archive holds the image

### Requirement: A board survives a round trip through the server

A `.ttufx` file saved by the application, imported, then exported by its owner, from the board or from the documents page, SHALL hold a `document.json` and assets byte for byte equal to the imported file's; only the manifest may differ. The exported file SHALL open in the application with its locks.

#### Scenario: The server keeps the document of an imported file unchanged
- **GIVEN** a signed-in owner A and a `.ttufx` encoded by the codec from a document of two pages holding a locked Post-it, an image and the shadows setting off
- **WHEN** A imports it, asks the document of the new board, and the codec encodes that document with the same image
- **THEN** the `document.json` and the image entries of both archives are byte for byte equal

#### Scenario: The codec encodes a given document like a saved session
- **GIVEN** a document of two pages holding a locked Post-it and an image, its title "Plan" and the image's bytes
- **WHEN** the codec encodes them without an editor session, and a session holding the same document is saved
- **THEN** both archives hold byte for byte equal `document.json` and image entries, and the first manifest's title is "Plan"

#### Scenario: Import then export gives the same document and assets
- **GIVEN** a local page whose document of two pages holds a locked Post-it and an image, saved as `plan.ttufx`
- **WHEN** a signed-in owner imports `plan.ttufx` on the documents page, opens the new board, presses Save, and then presses Download on that board on the documents page
- **THEN** both downloaded files hold a `document.json` and an image entry byte for byte equal to those of `plan.ttufx`, and the file opened on a local page shows the Post-it locked

### Requirement: An owner deletes its account from the documents page

The documents page SHALL end with an "Account" section holding the button "Delete my account". The button SHALL open a confirmation dialog titled "Delete your account?" saying "Your account, your folders, your templates and every board you own alone, with its versions and images, will be deleted for good. Boards you share with other owners stay with them. This cannot be undone. You may be asked to sign in again to confirm.", with the buttons Cancel, focused first, and "Delete my account". Cancel SHALL close the dialog and change nothing. Confirming SHALL delete the account (spec `owner-auth`) and then show the sign-in screen with the message "Your account has been deleted."; a refused deletion SHALL show "Your account could not be deleted. Try again." in the dialog. When the server answers `reauth-required`, the page SHALL send the owner to the sign-in of the provider of its session as a re-authentication (spec `owner-auth`) whose return is the documents page; back on the documents page, the page SHALL open the dialog again, and the owner confirms once more; the page SHALL never delete the account without that press. A re-authentication that comes back refused or failed SHALL open the dialog with "Your sign-in could not be confirmed. Your account was not deleted."

#### Scenario: The dialog names the templates
- **GIVEN** a signed-in owner A in a browser in English
- **WHEN** A presses Delete my account
- **THEN** the dialog reads "Your account, your folders, your templates and every board you own alone, with its versions and images, will be deleted for good."

#### Scenario: Cancel keeps the account
- **GIVEN** a signed-in owner A with a board "Plan"
- **WHEN** A presses Delete my account, then Cancel
- **THEN** the dialog closes, "Plan" is still listed under "My boards", and after a reload the documents page still lists it

#### Scenario: Confirming deletes the account
- **GIVEN** a signed-in owner A with a board "Plan" of its own, a board "Shared" it created with B as co-owner, a folder "Clients" and a template "Crews"
- **WHEN** A presses Delete my account, then Delete my account in the dialog
- **THEN** the page shows the sign-in screen with "Your account has been deleted.", the browser holds no session cookie, and after a new sign-in of A the documents page lists no board under "My boards" nor "Shared with me", no folder but its default folder and no template under "Templates"

#### Scenario: Another tab of the deleted owner shows the sign-in screen
- **GIVEN** a signed-in owner A with its board "Plan" open in a second tab
- **WHEN** A deletes its account from the documents page
- **THEN** the second tab shows the sign-in screen in place of the board

#### Scenario: Deleting the account is not an undo step
- **GIVEN** owners A and B, a board "Shared" created by A with B as co-owner, open in a tab of B where B placed a Post-it
- **WHEN** A deletes its account, then B presses Cmd/Ctrl+Z, then Cmd/Ctrl+Shift+Z
- **THEN** the undo removes B's Post-it and the redo puts it back, and B's tab stays on the board throughout

#### Scenario: An old sign-in is confirmed at the provider before the deletion
- **GIVEN** a server configured with `reauth_seconds = 2`, a signed-in owner A with a board "Plan", and 3 seconds passed since its sign-in
- **WHEN** A presses Delete my account, then Delete my account in the dialog, confirms its address at the provider, and presses Delete my account in the dialog shown again
- **THEN** the provider's form is shown after the first confirmation, the documents page comes back with the dialog "Delete your account?" open and "Plan" still listed, and after the second confirmation the page shows the sign-in screen with "Your account has been deleted."

#### Scenario: A re-authentication as another account deletes nothing
- **GIVEN** a server configured with `reauth_seconds = 2`, whitelisted owners A and B, A signed in with a board "Plan", and 3 seconds passed since its sign-in
- **WHEN** A presses Delete my account, then Delete my account in the dialog, and confirms B's address at the provider
- **THEN** the documents page comes back with the dialog open reading "Your sign-in could not be confirmed. Your account was not deleted.", and after Cancel "Plan" is still listed under "My boards" with A's name in the account menu

### Requirement: A board of a deleted co-owner stays in the documents page of the others

When the account that created a board is deleted, the remaining owner of the board placed first after it SHALL become its first owner: the board SHALL move to its "My boards", in its default folder; the other owners keep it under "Shared with me", in that owner's default folder. The board SHALL keep its owners but the deleted account, its links and its contents.

#### Scenario: The next owner finds the board in My boards
- **GIVEN** owners A, B and C, a board "Shared" created by A with B then C added as co-owners
- **WHEN** A deletes its account and B and C open the documents page
- **THEN** B lists "Shared" under "My boards" and C under "Shared with me"

#### Scenario: The board goes to the default folder of the next owner
- **GIVEN** owners A, B and C, a board "s" created by A in a folder "Clients" of A, holding a Post-it, with B then C added as co-owners and a guest link, and a folder "Mine" of B
- **WHEN** A deletes its account, then B and C ask `GET /documents`
- **THEN** B's answer gives "s" under `mine` with the id of B's default folder, C's gives "s" under `shared` in B's default folder, the owner list of "s" is B then C, its guest link still opens it, and B joining it receives the Post-it

### Requirement: An owner runs one import at a time

The server SHALL let each owner account run at most `max_running_imports_per_owner` imports at once (a field of its configuration, default 1; a value of 0 SHALL stop the server at start with an error naming the field). An import runs from the moment its request has passed the session, `X-CSRF-Token` and `Origin` checks until its answer is decided or its client is gone. A `POST /documents/import` of an owner that already runs that many imports SHALL be answered 429 `import-running` after those checks and before its body is read, and SHALL store nothing; the imports of other owners SHALL NOT be held back. The slot of an import SHALL be freed when it ends, whatever the outcome: accepted, refused with any code, failed on the server, or abandoned by a client that goes away before its body is sent. The documents page SHALL show this refusal with the name of the file and the reason "an import is already running; wait for it to finish.".

#### Scenario: A second import of the same owner is refused while the first runs
- **GIVEN** a server with the default configuration, signed-in owners A and B, and an import of A whose body is only half sent
- **WHEN** A sends a second valid `.ttufx` to the import route, declaring a body larger than `max_import_bytes`, then B sends a valid `.ttufx`
- **THEN** A's second answer is 429 `import-running` (not 413) without A owning a new board, and B's answer is 200 with a new board of B

#### Scenario: The number of running imports follows the configuration
- **GIVEN** a server configured with `max_running_imports_per_owner = 2`, a signed-in owner A, and two imports of A whose bodies are only half sent
- **WHEN** A sends a third valid `.ttufx` to the import route
- **THEN** the answer is 429 `import-running` and A owns no new board

#### Scenario: A limit of zero running imports is refused
- **WHEN** the server reads a configuration file with `max_running_imports_per_owner = 0`
- **THEN** it refuses the file with an error naming `max_running_imports_per_owner`

#### Scenario: The import slot is freed when the import succeeds
- **GIVEN** a signed-in owner A, an import of A of a valid `.ttufx` whose body is only half sent, and a second import of A answered 429 `import-running`
- **WHEN** the rest of the first body is sent, then A sends another valid `.ttufx`
- **THEN** the first answer is 200, and the next one is 200 with a second new board of A

#### Scenario: The import slot is freed when the import is refused
- **GIVEN** a signed-in owner A, an import of A of a file that is not an archive whose body is only half sent, and a second import of A answered 429 `import-running`
- **WHEN** the rest of the first body is sent, then A sends a valid `.ttufx`
- **THEN** the first answer is 400 `invalid-file`, and the next one is 200 with a new board of A

#### Scenario: The import slot is freed when the client goes away
- **GIVEN** a signed-in owner A, an import of A whose body is only half sent, and a second import of A answered 429 `import-running`
- **WHEN** the client of the first import closes its connection, then A sends a valid `.ttufx`
- **THEN** within five seconds an import of A is answered 200 with a new board of A

#### Scenario: A refused import while another runs is explained
- **GIVEN** a signed-in owner A on the documents page in English, and an import of A whose body is only half sent
- **WHEN** A presses Import a board and chooses a valid `plan.ttufx`
- **THEN** the page shows "plan.ttufx could not be imported: an import is already running; wait for it to finish." and "My boards" is unchanged

### Requirement: The documents page shows each board as a row

At a desktop width (1280 pixels), each board of My boards and Shared with me SHALL be one compact row on one line: its preview first (requirement "Each board row shows a preview of its first page"), then its title (the link that opens the board), then the date of its last change in the muted text colour, then its More button at the right end of the row, and no other button; the row SHALL be at most 56 pixels high. Each board of the Trash SHALL be one row on one line: its title, the date of its deletion, then Restore and Delete forever grouped at the right end of the row. The texts and the accessible names of the actions SHALL stay as they are; at a narrower width the actions MAY wrap below the title.

#### Scenario: A board row holds its title, its date and its actions on one line
- **GIVEN** a signed-in owner A with a board titled "Plan" and a board titled "Old" in the trash, on a window 1280 pixels wide
- **WHEN** A opens the documents page
- **THEN** the row of "Plan" shows its preview 64 by 40 pixels, "Plan", its date in the colour `#6b6b70`, then More, from left to right, all centred on the same line, the right edge of More at the right end of the row, the row at most 56 pixels high, and holds no other button; and the row of "Old" shows "Old", its date, Restore and Delete forever on one line, Delete forever at the right end of the row, and no preview; More and the actions of the row of "Old" have the background `#ffffff`, and More and Restore a 1px solid border `#8a8a8a`

### Requirement: The documents page sets its primary and destructive actions apart

New board SHALL be a primary button (the `--ttufx-button-primary-*` tokens), and Import a board, then New board from template, then New folder secondary buttons (the `--ttufx-button-*` tokens), all four inside the card "My boards", after its heading and before its first folder; no button SHALL stand between the header of the page and that card. New template SHALL be a primary button inside the card "Templates", after its heading. The More button of a board row, of a custom folder and the Restore button of a Trash row SHALL be secondary buttons. Delete SHALL be the last item of the More menu, set apart from the items before it by a separator, and wear the danger colour (`--ttufx-color-danger`) as its text. Delete SHALL also be the last item of the More menu of a template row and of a custom folder, set apart by a separator and in the danger colour. Delete forever, Delete my account, the button Delete my account of its confirmation dialog, the button Delete of the confirmation of a template's deletion and the button Delete of the confirmation of a folder's deletion SHALL wear the danger colour, and no other control of the page SHALL.

#### Scenario: New board and Import a board lead the page
- **GIVEN** a signed-in owner A with a board titled "Plan"
- **WHEN** A opens the documents page
- **THEN** New board has the background `#0b57d0` and the text `#ffffff`, Import a board, New board from template and New folder have the background `#ffffff`, a 1px solid border `#8a8a8a` and the text `#1a1a1a`, New board from template comes right after Import a board and New folder right after New board from template, and the four are inside the card "My boards", below its heading and above the row of "Plan"

#### Scenario: New template leads the Templates card
- **GIVEN** a signed-in owner A with a template titled "Crews"
- **WHEN** A opens the documents page
- **THEN** New template has the background `#0b57d0` and the text `#ffffff` and is inside the card "Templates", below its heading and above the row of "Crews"

#### Scenario: The deletion of a template wears the danger colour
- **GIVEN** a signed-in owner A with a template titled "Crews"
- **WHEN** A opens the More menu of "Crews" and chooses Delete
- **THEN** Delete in the menu had the text `#b3261e` after a separator, and in the confirmation Delete has the text or background `#b3261e` and Cancel the text `#1a1a1a`

#### Scenario: The deletion of a folder wears the danger colour
- **GIVEN** a signed-in owner A with a folder "Clients"
- **WHEN** A opens the More menu of the folder "Clients" and chooses Delete
- **THEN** Delete in the menu had the text `#b3261e` after a separator, Rename the text `#1a1a1a`, and in the confirmation Delete has the text or background `#b3261e` and Cancel the text `#1a1a1a`

#### Scenario: Delete is set apart at the end of a board row
- **GIVEN** a signed-in owner A with a board titled "Plan"
- **WHEN** A opens the documents page and opens the More menu of "Plan"
- **THEN** Delete is the last item of the menu, a separator sits between Move to and Delete and nowhere else, and the items Rename, Duplicate, Share, Versions, Download and Move to follow one another without a separator

#### Scenario: The destructive actions wear the danger colour
- **GIVEN** a signed-in owner A with a board titled "Plan" and a board titled "Old" in the trash
- **WHEN** A opens the documents page and opens the More menu of "Plan", then closes it and presses Delete my account
- **THEN** Delete in the menu has the text `#b3261e`, Delete forever of "Old", Delete my account of the Account section and Delete my account of the dialog have the text or background `#b3261e` and a border `#b3261e`, while More of "Plan", Rename in the menu, Restore of "Old" and Cancel of the dialog have the text `#1a1a1a`

### Requirement: The documents page and its dialogs wear the tokens

The sections My boards, Shared with me, Templates, Trash and Account SHALL be cards with the surface colour, the border colour and the card radius of the tokens, on the alternate background colour of the page (`--ttufx-color-background-alt`, as the sign-in screen). In the Versions dialog, Create a version SHALL be a primary button and each Restore a secondary button; in the dialog of Delete my account and in the confirmation of a template's deletion, Cancel SHALL be a secondary button. The More menu of a template row SHALL wear the tokens of the More menu of a board row. The More menu of a board row SHALL be a surface with the surface colour, the border colour, the control radius and the menu shadow (`--ttufx-shadow-menu`) of the tokens, its items on the text colour and hovered on the hover colour, its separator on the divider colour. Every button of the page and of these two dialogs and every item of the More menu SHALL show, when focused from the keyboard, an outline of the width and colour of the focus ring tokens. The backup banner and its Privacy link SHALL keep their notice colours in the sticky area below the header.

#### Scenario: The board sections are cards on the page background
- **GIVEN** a signed-in owner A with a board titled "Plan"
- **WHEN** A opens the documents page with the default theme
- **THEN** the page has the background `#f4f4f4`, and the sections "My boards", "Templates" and "Account" each have the background `#ffffff`, a 1px solid border `#d0d0d0` and a radius of 8 pixels

#### Scenario: The dialogs of the documents page use the buttons of the page
- **GIVEN** a signed-in owner A with a board titled "Plan" that has a version made by hand
- **WHEN** A opens the Versions dialog of "Plan", closes it, then presses Delete my account
- **THEN** Create a version has the background `#0b57d0` and the text `#ffffff`, Restore of the version has the background `#ffffff` and a 1px solid border `#8a8a8a`, and Cancel of the dialog of Delete my account has the background `#ffffff` and a 1px solid border `#8a8a8a`

#### Scenario: A button of the documents page focused from the keyboard shows the focus ring
- **GIVEN** a signed-in owner A with a board titled "Plan"
- **WHEN** A presses Tab until New board has the focus, then until More of "Plan" has the focus
- **THEN** New board, then More, has an outline of 2px, solid, in the colour `#0b57d0`

#### Scenario: The More menu wears the tokens
- **GIVEN** a signed-in owner A with a board titled "Plan", with the default theme
- **WHEN** A presses More of "Plan"
- **THEN** the menu has the background `#ffffff`, a 1px solid border `#d0d0d0` and a radius of 6 pixels, its separator has the colour `#e0e0e0`, and Rename has the text `#1a1a1a`

#### Scenario: An item of the More menu focused from the keyboard shows the focus ring
- **GIVEN** a signed-in owner A with a board titled "Plan", with the default theme
- **WHEN** A focuses More of "Plan", presses Enter, then Down Arrow
- **THEN** Duplicate has an outline of 2px, solid, in the colour `#0b57d0`

### Requirement: The documents page has a floating themed header

The online Documents page SHALL show a floating header with the title TimeToUnfix, a wide logo at the start and an About button. The header SHALL use the server theme's surface, text and heading tokens, and stay visible with the backup notice while the list scrolls. Without a usable server logo, the header SHALL show a wide neutral placeholder.

#### Scenario: The default header stays visible when scrolling
- **GIVEN** a signed-in owner on the Documents page without a server theme
- **WHEN** the owner scrolls the page
- **THEN** the header with the title and wide neutral placeholder and the backup notice stay visible

#### Scenario: The server logo and CSS style the header
- **GIVEN** a signed-in owner on a server with a linked logo and custom surface and text colours
- **WHEN** the owner opens the Documents page
- **THEN** the header uses those colours and starts with the linked logo, before the product title

### Requirement: About explains the project and its credits

The header's About button SHALL open a dialog in the browser's supported language. It SHALL credit Marc Dugué as creator, link to his website and show the application and unFIX license and attribution entries using the existing credit records. See `unfix/10-sources-et-limites.md` and `unfix/cartes/README.md`.

#### Scenario: The owner reads and closes About
- **GIVEN** a signed-in owner on the Documents page
- **WHEN** the owner opens About and presses Escape after reading it
- **THEN** the dialog shows the creator, website link and both license entries, and closes with focus back on About

#### Scenario: About uses French in a French browser
- **GIVEN** a signed-in owner using a French browser
- **WHEN** the owner opens À propos from the Documents page
- **THEN** the dialog title and creator credit are in French

### Requirement: Each board row groups its secondary actions in a More menu

Each board of "My boards" and "Shared with me" SHALL have one More button, named "More actions for <title>" ("Untitled board" for a board without a title), with `aria-haspopup="menu"` and `aria-expanded` telling whether its menu is open. Pressing it SHALL open a menu below it, right-aligned to it, holding in this order the items Rename, Duplicate, Share, Versions and Download, for a board of "My boards" then Move to, a separator and Delete. Choosing an item SHALL close the menu and run its action as before: Rename opens the title field, Duplicate makes the copy, Share and Versions open their dialogs, Download saves the file, Delete asks for confirmation; Move to opens its dialog (requirement "Move to moves a board to another folder"). A board of "Shared with me" SHALL hold the same items but Move to (every owner has the same rights on the board, spec `sharing`, and only its creator classifies it); the Trash rows SHALL keep their buttons Restore and Delete forever and have no More button. The title SHALL stay the link that opens the board.

#### Scenario: The More menu lists the actions of the row in two groups
- **GIVEN** a signed-in owner A with a board titled "Plan"
- **WHEN** A presses More of "Plan"
- **THEN** a menu named "More actions for Plan" opens with the items Rename, Duplicate, Share, Versions, Download, Move to, a separator and Delete, in this order, and More has `aria-expanded` true

#### Scenario: Choosing an item runs its action and closes the menu
- **GIVEN** a signed-in owner A with a board titled "Plan"
- **WHEN** A opens the More menu of "Plan" and chooses Rename, types "Target" and confirms
- **THEN** the menu is closed and the list shows "Target" in place of "Plan"

#### Scenario: A board shared with the owner offers the same menu
- **GIVEN** owners A and B signed in, and a board of B titled "Target" with A added as co-owner
- **WHEN** A opens the More menu of "Target" under "Shared with me"
- **THEN** the menu holds Rename, Duplicate, Share, Versions, Download, a separator and Delete, as under "My boards" without Move to

#### Scenario: The title still opens the board and the Trash keeps its buttons
- **GIVEN** a signed-in owner A with a board titled "Plan" and a board titled "Old" in the trash
- **WHEN** A looks at the row of "Old", then presses "Plan"
- **THEN** the row of "Old" holds the buttons Restore and Delete forever and no More button, and the page shows the board "Plan", joined as owner

#### Scenario: Delete keeps its confirmation
- **GIVEN** a signed-in owner A with a board titled "Plan"
- **WHEN** A chooses Delete in the More menu of "Plan" and cancels the confirmation, then chooses Delete again and confirms
- **THEN** "Plan" stays in "My boards" after the cancellation, the focus is on More of "Plan", and "Plan" is then listed in the Trash

### Requirement: The More menu is operated from the keyboard

Enter, Space or Down Arrow on the More button SHALL open its menu with the focus on its first item. In the open menu, Down Arrow and Up Arrow SHALL move the focus to the next or previous item, wrapping at the ends, Home and End to the first and last, and Enter or Space SHALL choose the focused item. Escape SHALL close the menu, give the focus back to its More button and do nothing else. A press outside the menu SHALL close it without running an action, and opening the menu of another row SHALL close the first: at most one menu is open.

#### Scenario: The menu opens from the keyboard and the arrows move in it
- **GIVEN** a signed-in owner A with a board titled "Plan"
- **WHEN** A focuses More of "Plan", presses Enter, then Down Arrow twice, then End, then Down Arrow
- **THEN** the focus is on Rename after Enter, on Share after the two arrows, on Delete after End, and on Rename again after the last arrow

#### Scenario: Escape closes the menu and gives the focus back
- **GIVEN** a signed-in owner A with a board titled "Plan", the More menu of "Plan" open
- **WHEN** A presses Escape
- **THEN** the menu is closed, the focus is on More of "Plan", and no dialog is open and nothing changed

#### Scenario: A press outside closes the menu
- **GIVEN** a signed-in owner A with the boards "Plan" and "Target", the More menu of "Plan" open
- **WHEN** A presses the search field
- **THEN** the menu is closed and no action ran

#### Scenario: Only one menu is open
- **GIVEN** a signed-in owner A with the boards "Plan" and "Target", the More menu of "Plan" open
- **WHEN** A presses More of "Target"
- **THEN** the menu of "Plan" is closed and the menu of "Target" is open

#### Scenario: Enter chooses the focused item
- **GIVEN** a signed-in owner A with a board titled "Plan"
- **WHEN** A opens the More menu of "Plan" from the keyboard, moves to Download and presses Enter
- **THEN** the menu is closed and the browser receives `Plan.ttufx`

### Requirement: A Versions dialog returns the focus to its More button

When the Versions dialog opened from the More menu of a board row closes, by its close button or by Escape, the focus SHALL return to the More button of that row.

#### Scenario: The focus returns to More when the Versions dialog closes
- **GIVEN** a signed-in owner A with a board titled "Plan"
- **WHEN** A chooses Versions in the More menu of "Plan", then presses Escape
- **THEN** the Versions dialog is closed and the focus is on More of "Plan"

### Requirement: The More menu is written in the language of the browser

The text of the More button and its accessible name SHALL follow the language of the browser like the rest of the page: "More" and "More actions for <title>" in English, "Plus" and "Plus d'actions pour <title>" in French. The items keep the words of the actions Rename, Duplicate, Share, Versions, Download, Move to and Delete in each language ("Déplacer vers" for Move to in French).

#### Scenario: The menu speaks French in a French browser
- **GIVEN** a signed-in owner A with a board titled "Plan" in a browser in French
- **WHEN** A presses More of "Plan"
- **THEN** the button reads "Plus" and is named "Plus d'actions pour Plan", and the menu holds Renommer, Dupliquer, Partager, Versions, Télécharger, Déplacer vers, a separator and Supprimer

### Requirement: The actions of a board row are named as before

The actions Rename, Duplicate, Share, Versions, Download and Delete SHALL keep their texts, their accessible names and their results; each is an item (`role="menuitem"`) of the More menu of its row, as is Move to on a row of "My boards". In this spec and in the specs `sharing` and `document-versions`, "presses X on a board" for X one of these seven means opening the More menu of the row of that board and choosing X.

#### Scenario: The six actions are menu items with their names
- **GIVEN** a signed-in owner A with a board titled "Plan"
- **WHEN** A opens the More menu of "Plan"
- **THEN** the row of "Plan" holds seven menu items named Rename, Duplicate, Share, Versions, Download, Move to and Delete, and no button with one of these names

### Requirement: The documents page lists the owner's personal templates

The documents page SHALL hold a card "Templates", after "Shared with me" and before "Trash", listing the owner's personal templates (spec `personal-templates`), the most recently changed first, each as a row: its title ("Untitled template" without one) as the link that opens it in the template editor (`/?template=<id>`), the date of its last change, and its More button. Without a template the card SHALL read "No templates yet.". The templates of the server catalogue SHALL NOT be listed there.

#### Scenario: The Templates card lists the personal templates
- **GIVEN** a signed-in owner A with the templates "Crews" and "Flow", "Flow" changed last, and a template without a title
- **WHEN** A opens the documents page
- **THEN** the card "Templates", between "Shared with me" and "Trash", lists "Untitled template", "Flow" and "Crews" in the order of their last change, each with the date of today and a More button

#### Scenario: Pressing a template opens it in the template editor
- **GIVEN** a signed-in owner A with a template "Crews" holding a Post-it
- **WHEN** A presses "Crews" in the card "Templates"
- **THEN** the address is `/?template=<id>` and the template editor shows the Post-it and "Crews"

#### Scenario: The Templates card holds no catalogue template
- **GIVEN** a server whose catalogue holds `team-start`, and a signed-in owner A without a template
- **WHEN** A opens the documents page
- **THEN** the card "Templates" reads "No templates yet." and names no template of the catalogue

### Requirement: New template creates and opens a personal template

New template SHALL ask the server to create an empty personal template and open it in the template editor. A refusal SHALL be shown in the card with its reason and open nothing.

#### Scenario: New template opens an empty template and lists it
- **GIVEN** a signed-in owner A without a template on the documents page
- **WHEN** A presses New template, then goes back with My boards of the account menu
- **THEN** the template editor showed an empty board titled "Untitled template", and the card "Templates" lists "Untitled template"

#### Scenario: A template beyond the cap is explained
- **GIVEN** a server configured with `max_personal_templates = 1`, and a signed-in owner A with one template, on the documents page
- **WHEN** A presses New template
- **THEN** the card shows "The template could not be created: you have reached the number of templates this server allows." and lists one template

### Requirement: Each template row groups its actions in a More menu

Each template row SHALL have a More button named "More actions for <title>", operated as the More menu of a board row (spec `documents-page`, "The More menu is operated from the keyboard"), holding Rename, Duplicate, a separator and Delete. Rename SHALL open a title field on the row (Enter confirms, Escape cancels); Duplicate SHALL make "Copy of <title>"; Delete SHALL ask for confirmation.

#### Scenario: The More menu of a template lists its actions
- **GIVEN** a signed-in owner A with a template "Crews"
- **WHEN** A presses More of "Crews"
- **THEN** a menu named "More actions for Crews" opens with Rename, Duplicate, a separator and Delete, in this order

#### Scenario: The owner renames a template
- **GIVEN** a signed-in owner A with a template "Crews"
- **WHEN** A chooses Rename in the More menu of "Crews", types "Teams" and presses Enter
- **THEN** the card lists "Teams" in place of "Crews", and the template editor of it shows "Teams"

#### Scenario: The owner duplicates a template
- **GIVEN** a signed-in owner A with a template "Crews" holding a Post-it
- **WHEN** A chooses Duplicate in the More menu of "Crews"
- **THEN** the card lists "Copy of Crews" and "Crews", and "Copy of Crews" opens with the Post-it

#### Scenario: The template More menu works from the keyboard
- **GIVEN** a signed-in owner A with a template "Crews"
- **WHEN** A focuses More of "Crews", presses Enter, then End, then Escape
- **THEN** the focus was on Rename after Enter and on Delete after End, and after Escape the menu is closed with the focus on More of "Crews"

### Requirement: Deleting a template asks for confirmation and is final

Delete of a template row SHALL open a dialog "Delete this template?" reading "“<title>” will be deleted for good. This cannot be undone.", with Cancel, focused first, and Delete. Cancel SHALL close it and change nothing, with the focus back on More of the row; Delete SHALL remove the template for good: it leaves the card and goes to no Trash.

#### Scenario: Cancel keeps the template
- **GIVEN** a signed-in owner A with a template "Crews"
- **WHEN** A chooses Delete in the More menu of "Crews" and presses Cancel
- **THEN** the dialog closes, "Crews" is still listed, and the focus is on More of "Crews"

#### Scenario: Confirming deletes the template for good
- **GIVEN** a signed-in owner A with a template "Crews"
- **WHEN** A chooses Delete in the More menu of "Crews", presses Delete in the dialog, and reloads the page
- **THEN** "Crews" is listed neither in "Templates" nor in "Trash"

### Requirement: The Templates card speaks the language of the browser

The texts of the card "Templates", its menu and its dialog SHALL follow the language of the browser: in French "Modèles", "Nouveau modèle", "Modèle sans titre", "Aucun modèle pour l'instant.", "Renommer", "Dupliquer", "Supprimer", "Copie de <title>", and the dialog "Supprimer ce modèle ?" reading "« <title> » sera supprimé définitivement. Cette action est irréversible."

#### Scenario: The Templates card speaks French
- **GIVEN** a signed-in owner A in a browser in French, with a template "Crews"
- **WHEN** A opens the documents page, opens the More menu of "Crews" and chooses Supprimer
- **THEN** the card is titled "Modèles" with the button "Nouveau modèle", the menu held Renommer, Dupliquer and Supprimer, and the dialog is titled "Supprimer ce modèle ?" and reads "« Crews » sera supprimé définitivement. Cette action est irréversible."

### Requirement: New board from template creates a board from a template

New board from template SHALL open a dialog "New board from template" listing "Server templates" and "My templates" as the Templates menu does (spec `page-template-use`), with a Close button; Escape and Close SHALL close it and change nothing. Choosing an entry SHALL create a new board of the caller from a board file made of that template (spec `document-file`, "A board file made from a template holds the template's page alone") with an empty title, through the import of a board, and open it joined as owner with an empty history. The template SHALL NOT change. A refusal SHALL be shown in the dialog as "The board could not be created from the template: <reason>." and create nothing.

#### Scenario: A server template makes a new board
- **GIVEN** a server whose catalogue holds `team-start` titled "Team start", one page "Teams" holding a frame "Intro" around a Post-it and a Base outside it, and a signed-in owner A on the documents page
- **WHEN** A presses New board from template and chooses "Team start"
- **THEN** the page shows a board joined as owner whose only page is "Teams" with the Post-it and the Base and no frame, the Presentation panel lists no slide, the documents page of A then lists one more board "Untitled board" under "My boards", and `/catalogue` gives the version it gave before

#### Scenario: A personal template makes a new board
- **GIVEN** a signed-in owner A with a personal template "Crews" whose page holds a Post-it and a PNG image, on the documents page
- **WHEN** A presses New board from template and chooses "Crews"
- **THEN** the page shows a board joined as owner whose only page is "Crews" with the Post-it and the image drawn, and `/templates/<id>` gives the bytes it gave before

#### Scenario: A board made from a template starts with an empty history
- **GIVEN** a signed-in owner A who made a new board from the server template "Team start"
- **WHEN** A presses Cmd/Ctrl+Z on the board
- **THEN** the board still holds the Post-it and the Base of the template

#### Scenario: Close leaves the documents page as it was
- **GIVEN** a signed-in owner A on the documents page with one board
- **WHEN** A presses New board from template, then Escape, then New board from template and Close
- **THEN** the dialog is closed each time, the focus is on New board from template, and "My boards" lists one board

### Requirement: A server template is copied to the owner's templates

Each entry of "Server templates" in the dialog New board from template SHALL have a button "Copy to my templates" that stores the catalogue file of that template, unchanged, through the import of a personal template (so every check of that import applies and the copy takes the title of the file), then shows "“<title>” was copied to your templates." and lists it in the card "Templates". The catalogue SHALL NOT change. A refusal SHALL show "The template could not be copied: <reason>." and store nothing.

#### Scenario: A server template is copied to my templates
- **GIVEN** a server whose catalogue holds `team-start` titled "Team start", one page holding a Base and a Post-it, and a signed-in owner A without a personal template
- **WHEN** A presses New board from template, then Copy to my templates on the row of "Team start", then closes the dialog
- **THEN** the dialog showed "“Team start” was copied to your templates.", the card "Templates" lists "Team start", which opens in the template editor with the Base and the Post-it, and `/catalogue` gives the version it gave before

#### Scenario: A copy beyond the template cap is explained
- **GIVEN** a server configured with `max_personal_templates = 1` whose catalogue holds `team-start`, and a signed-in owner A with one template
- **WHEN** A presses New board from template, then Copy to my templates on the row of "Team start"
- **THEN** the dialog shows "The template could not be copied: you have reached the number of templates this server allows." and the card "Templates" lists one template

### Requirement: The New board from template dialog speaks the language of the browser and wears the theme

The button, the dialog, its sections and messages SHALL follow the language of the browser: in French "Nouveau tableau depuis un modèle", "Modèles du serveur", "Mes modèles", "Aucun modèle", "Copier dans mes modèles", "Fermer", "« <title> » a été copié dans vos modèles.", "Le tableau n'a pas pu être créé depuis le modèle : <raison>." and "Le modèle n'a pas pu être copié : <raison>.". The dialog SHALL wear the tokens of the other dialogs of the page (spec `server-theme`).

#### Scenario: The dialog speaks French
- **GIVEN** a signed-in owner A in a browser in French, without a personal template, on a server whose catalogue holds `team-start`
- **WHEN** A presses "Nouveau tableau depuis un modèle"
- **THEN** the dialog is titled "Nouveau tableau depuis un modèle" with the headings "Modèles du serveur" and "Mes modèles", "Mes modèles" reads "Aucun modèle", the row of the server template has "Copier dans mes modèles", and the dialog has a button "Fermer"

#### Scenario: The dialog wears the theme of its server
- **GIVEN** a server whose theme `theme.css` sets `--ttufx-color-surface: #102030`, and a signed-in owner A on the documents page
- **WHEN** A presses New board from template
- **THEN** the dialog has the background `#102030`

### Requirement: A board belongs to one folder of its creator

Each owner SHALL have folders one level deep, each with an id of 22 characters drawn by the server and a name; folders with the same name SHALL stay distinct. Each board SHALL belong to exactly one folder of its creator: the first owner of its list (the admin for a board stored before owner accounts). The list of a board SHALL always have a first owner: when it leaves the list, by its removal (spec `sharing`, "An owner removes an owner") or its account's deletion, the remaining owner placed first SHALL take its place and the board SHALL go to that owner's default folder. `GET /documents` SHALL give the caller's folders and, for each listed board outside the trash, its folder.

#### Scenario: The listing gives the folders and the folder of each board
- **GIVEN** owners A and B signed in, A's default folder, a folder "Clients" of A holding A's board "a", A's board "b" in A's default folder, and a board "c" of A in "Clients" with B added as co-owner
- **WHEN** A, then B, asks `GET /documents`
- **THEN** A's answer gives its two folders, each with its id, its name and whether it is the default folder, "a" and "c" under `mine` with the id of "Clients" and "b" with the id of the default folder; B's answer gives "c" under `shared` with the id and the name "Clients" of its folder and the display name of A, and names no folder of A under B's own folders

#### Scenario: Two folders with the same name stay two folders
- **GIVEN** a signed-in owner A with two folders both named "Clients", the board "a" in the first and "b" in the second
- **WHEN** A asks `GET /documents`
- **THEN** the answer gives two folders named "Clients" with different ids, "a" with the id of the first and "b" with the id of the second

### Requirement: Each owner has a default folder that cannot be deleted

Each owner SHALL have exactly one default folder. A sign-in whose provider gives the `given_name` claim SHALL name it with that claim, trimmed and cut to `max_title_chars` characters (a blank claim is no claim); a default folder never named SHALL be shown with the label "Default folder". The server SHALL refuse its rename and its deletion with 400 `default-folder`, and the page SHALL offer neither.

#### Scenario: The default folder takes the given name of the sign-in
- **GIVEN** a whitelisted address that never signed in
- **WHEN** it signs in with the name "Ada Lovelace" and the given name "Ada", and asks `GET /documents`
- **THEN** the answer gives one folder, the default folder, named "Ada"

#### Scenario: A default folder without a given name shows the label Default folder
- **GIVEN** an owner A who signed in without a given name and holds a board "Plan"
- **WHEN** A opens the documents page
- **THEN** "My boards" shows the folder "Default folder" holding "Plan"

#### Scenario: A later sign-in names a default folder still without a name
- **GIVEN** an owner A who signed in once without a given name, and signed out
- **WHEN** A signs in again with the given name "Ada", signs out, then signs in without a given name
- **THEN** `GET /documents` gives its default folder named "Ada" after each of the two sign-ins

#### Scenario: The default folder is neither renamed nor deleted
- **GIVEN** a signed-in owner A with a board "a" in its default folder "Ada"
- **WHEN** A renames its default folder "Workshops", then deletes it, through the server with its session, token and the server's origin
- **THEN** both answers are 400 `default-folder`, the folder is still listed as "Ada" and "a" is still in it

### Requirement: New, imported and duplicated boards start in the caller's default folder

A board created by New board, by joining an unknown board, by an import (New board from template included) or by a duplicate SHALL start in the default folder of the caller, whatever the folder of the board it was duplicated from.

#### Scenario: Every new board of the caller starts in its default folder
- **GIVEN** a signed-in owner A with a folder "Clients" holding its board "a", and an owner B with a board "b" in a folder "Kept" of B, with A added as co-owner
- **WHEN** A creates a board through the server, joins the unknown board "fresh", imports a `.ttufx`, duplicates "a" and duplicates "b"
- **THEN** `GET /documents` of A gives the five new boards under `mine` with the id of A's default folder, and "a" still in "Clients"

#### Scenario: New board lists the board in the default folder
- **GIVEN** a signed-in owner A with a default folder named "Ada" and a folder "Clients", on the documents page
- **WHEN** A presses New board, then goes back with My boards of the account menu
- **THEN** the folder "Ada" holds "Untitled board" and the folder "Clients" holds no board

### Requirement: Existing boards are in their creator's default folder after the migration

A server started on a database of a schema before folders SHALL give every existing owner a default folder without a name and keep every board, placing each in the default folder of its creator, with its links, title, date and contents unchanged. A board whose list has no first owner (its creator removed before this change) SHALL get as first owner the remaining owner placed first, in the same migration.

#### Scenario: The boards of an older database land in the default folders
- **GIVEN** a data directory whose database is at schema version 9, holding a board "a" of A, a board "s" created by A with B as co-owner, a board "r" created by A with B then C as co-owners from whose list A was removed, a board "t" of A in the trash, and a board "old" stored before owner accounts, with A the admin entry of the whitelist
- **WHEN** the server starts on it and A, then B, asks `GET /documents`
- **THEN** A's answer gives "a", "s" and "old" under `mine` with the id of A's default folder and "t" in the trash, B's answer gives "s" under `shared` in A's default folder and "r" under `mine` in B's default folder, and the titles, dates and the order of the owner lists are those of the older database

### Requirement: An owner creates, renames and deletes its folders

The server SHALL create a folder of the caller with a name of 1 to `max_title_chars` characters once trimmed (else 400 `bad-folder-name`, a body that is not the expected JSON included) and answer its id; rename a custom folder of the caller with the same check; and delete a custom folder of the caller. Folder names SHALL NOT be unique.

#### Scenario: The server creates, renames and deletes a folder of the caller
- **GIVEN** a signed-in owner A
- **WHEN** A creates the folder "  Clients  " through the server with its session, token and the server's origin, renames it "Customers", then deletes it
- **THEN** the creation answers 200 with an id of 22 characters and `GET /documents` then gives a folder "Clients"; the rename answers 204 and the folder is then "Customers"; the deletion answers 204 and the folder is then no longer listed

#### Scenario: A blank or too long folder name is refused
- **GIVEN** a server configured with `max_title_chars = 10`, and a signed-in owner A with a folder "Clients"
- **WHEN** A creates a folder named "   ", then one named "Workshops 2027", then renames "Clients" to ""
- **THEN** the three answers are 400 `bad-folder-name`, A has no new folder and "Clients" keeps its name

### Requirement: The folders of an owner are capped by the configuration

The configuration file SHALL hold `max_folders_per_owner` (default 100), counting the default folder; a value of 0 SHALL stop the server at start with an error naming the field. A creation beyond the cap SHALL be answered 400 `too-many-folders` and store nothing.

#### Scenario: The folder cap takes its default
- **WHEN** the server reads an empty configuration file
- **THEN** `max_folders_per_owner` is 100

#### Scenario: A folder cap of zero is refused
- **WHEN** the server reads a configuration file with `max_folders_per_owner = 0`
- **THEN** it refuses the file with an error naming `max_folders_per_owner`

#### Scenario: A folder beyond the cap is refused
- **GIVEN** a server configured with `max_folders_per_owner = 2`, and a signed-in owner A with its default folder and a folder "Clients"
- **WHEN** A creates the folder "More"
- **THEN** the answer is 400 `too-many-folders` and A has two folders

### Requirement: Only the creator manages its folders and moves its boards

Every folder route and the move of a board SHALL answer 403 `forbidden` to a request without a valid session and its `X-CSRF-Token`, or whose `Origin` is not the server's public address, before reading its body or looking anything up. A folder of another owner SHALL be answered exactly as an unknown folder, 404 `not-found` (as a personal template of another owner, `/templates`). Only the creator of a board SHALL move it (else 403 `forbidden`, as the other board routes), and only into one of its own folders; a board in the trash SHALL be answered 400 `in-trash`.

#### Scenario: The folder routes need the session, its token and the server's origin
- **GIVEN** a signed-in owner A with a folder "Clients" and a board "a" in its default folder, and the guest token of a link of "a"
- **WHEN** a client creates a folder, renames "Clients", deletes "Clients" and moves "a" into "Clients", each once without a session, once without a session and with a body that is not JSON, once with only the guest token, once with A's session and without its `X-CSRF-Token` and once with the header `Origin: http://evil.example`
- **THEN** every answer is 403 `forbidden`, A has its two folders with their names, and "a" is in the default folder

#### Scenario: Another owner's folder is not reached
- **GIVEN** owners A and C signed in, a folder "Clients" of A holding A's board "a", and a board "c" of C
- **WHEN** C renames "Clients", deletes "Clients", moves "c" into "Clients", then renames, deletes and moves "c" into a folder id that does not exist
- **THEN** every answer is 404 `not-found`, the answers for "Clients" and for the unknown id are the same, "Clients" keeps its name and still holds "a", and "c" is in C's default folder

#### Scenario: A co-owner does not move the creator's board
- **GIVEN** owners A and B signed in, a board "s" created by A in A's default folder with B added as co-owner, and a folder "Mine" of B
- **WHEN** B moves "s" into "Mine", then into A's default folder
- **THEN** both answers are 403 `forbidden` and "s" is still in A's default folder

#### Scenario: A board in the trash is not moved
- **GIVEN** a signed-in owner A with a folder "Clients" and a board "t" in the trash
- **WHEN** A moves "t" into "Clients"
- **THEN** the answer is 400 `in-trash` and "t", once restored, is in A's default folder

#### Scenario: The logs of folders hold no folder name
- **GIVEN** a signed-in owner A with a board "a"
- **WHEN** A creates the folder "Secret clients", renames it "Hidden clients", moves "a" into it and deletes it
- **THEN** the logs hold the events `folder-created`, `folder-renamed`, `board-moved` and `folder-deleted`, and no line holds "Secret clients", "Hidden clients", A's name nor A's id

### Requirement: Moving a board changes only its folder

The server SHALL move a board of the caller into a folder of the caller; the board SHALL keep its title, its date of last change, its contents, its owners, its links and its versions, and its open participants SHALL stay connected without receiving any change.

#### Scenario: The server moves a board of the caller
- **GIVEN** owners A and B, a board "s" of A titled "Plan" holding a Post-it, with B as co-owner, a guest link and a version, B joined to "s", and a folder "Clients" of A
- **WHEN** A moves "s" into "Clients" through the server with its session, token and the server's origin
- **THEN** the answer is 204, `GET /documents` of A gives "s" in "Clients" with its title and date unchanged, B stays connected and receives no change, and the owners, the guest link and the version of "s" are unchanged

### Requirement: My boards groups the boards by folder

The card "My boards" SHALL show each folder of the owner as a group, the default folder first and the others by name (ignoring case and accents), each headed by its name and holding its boards as rows, the most recently changed first; a folder without a board SHALL read "No boards in this folder.". While the search field is not blank, a folder SHALL show only its matching boards and a folder without one SHALL be hidden.

#### Scenario: My boards shows the folders in order
- **GIVEN** a signed-in owner A with a default folder "Ada" holding "Plan", a folder "Zebra" holding "Old" and "Fresh", "Fresh" changed last, and an empty folder "clients"
- **WHEN** A opens the documents page
- **THEN** "My boards" shows the folders "Ada", "clients" and "Zebra" in this order, "Ada" holding "Plan", "clients" reading "No boards in this folder." and "Zebra" holding "Fresh" then "Old"

#### Scenario: Search hides the folders without a matching board
- **GIVEN** a signed-in owner A with a default folder "Ada" holding "Plan" and "Target", and a folder "Clients" holding "Planning crew"
- **WHEN** A types "plan" in the search field, then empties it
- **THEN** "Ada" lists "Plan" alone and "Clients" lists "Planning crew" while the field holds "plan"; once it is empty, "Ada" lists "Plan" and "Target" again

#### Scenario: A board row in a folder keeps its actions
- **GIVEN** a signed-in owner A with a board "Plan" in a folder "Clients"
- **WHEN** A chooses Rename in the More menu of "Plan", types "Target" and confirms, then presses "Target"
- **THEN** the folder "Clients" lists "Target", and the page shows the board "Target", joined as owner

### Requirement: New folder creates a folder from the documents page

The card "My boards" SHALL hold a secondary button "New folder" after New board from template. It SHALL open a dialog "New folder" with a field "Folder name", focused, and the buttons Cancel and Create, Create disabled while the field is blank. Create or Enter SHALL create the folder and show it in "My boards"; Cancel or Escape SHALL close the dialog and change nothing; a refusal SHALL be shown in the dialog as "The folder could not be created: <reason>.".

#### Scenario: New folder adds a folder
- **GIVEN** a signed-in owner A on the documents page with a default folder "Ada"
- **WHEN** A presses New folder, types "Clients" and presses Create
- **THEN** the dialog is closed and "My boards" shows the folders "Ada" and "Clients", "Clients" reading "No boards in this folder.", also after a reload

#### Scenario: Cancel creates no folder
- **GIVEN** a signed-in owner A on the documents page with only its default folder
- **WHEN** A presses New folder, types "Clients", presses Escape, then presses New folder again and Cancel
- **THEN** the dialog is closed each time, the focus is on New folder, and "My boards" shows one folder

#### Scenario: A folder beyond the cap is explained
- **GIVEN** a server configured with `max_folders_per_owner = 1`, and a signed-in owner A on the documents page
- **WHEN** A presses New folder, types "Clients" and presses Create
- **THEN** the dialog shows "The folder could not be created: you have reached the number of folders this server allows." and "My boards" shows one folder

### Requirement: Each folder has a More menu

Each custom folder of "My boards" SHALL have a More button named "More actions for folder <name>", operated as the More menu of a board row (requirement "The More menu is operated from the keyboard"), holding Rename, a separator and Delete; the default folder SHALL have no More button. Rename SHALL open the dialog of New folder titled "Rename folder", its field "Folder name" holding the name and focused, with the buttons Cancel and Rename: Rename or Enter renames, Cancel or Escape changes nothing, Rename is disabled while the field is blank, and the focus goes back to the More button of the folder.

#### Scenario: The menus of the folders list their actions
- **GIVEN** a signed-in owner A with a default folder "Ada" and a folder "Clients"
- **WHEN** A presses More of the folder "Clients"
- **THEN** the menu, named "More actions for folder Clients", holds Rename, a separator and Delete in this order, and the folder "Ada" has no More button

#### Scenario: The owner renames a folder
- **GIVEN** a signed-in owner A with a folder "Clients" holding "Plan"
- **WHEN** A chooses Rename in the menu of "Clients", sees the dialog "Rename folder" with "Clients" in its field, types "Customers" in place of it and presses Enter
- **THEN** the dialog is closed, the focus is on the More button of "Customers", and "My boards" shows the folder "Customers" holding "Plan", also after a reload

#### Scenario: Escape cancels a folder rename
- **GIVEN** a signed-in owner A with a folder "Clients"
- **WHEN** A chooses Rename in the menu of "Clients", types "Customers" and presses Escape
- **THEN** the dialog is closed and "My boards" shows the folder "Clients"

### Requirement: Deleting a folder returns its boards to the default folder

Delete of a folder SHALL open a dialog "Delete this folder?" reading "“<name>” will be deleted. Its boards move to “<default folder name>”.", with Cancel, focused first, and Delete. Cancel SHALL close it and change nothing, with the focus back on the More button of the folder. Delete SHALL delete the folder and the server SHALL put every board of it, in the trash or not, in the same creator's default folder, in one step.

#### Scenario: Deleting a folder moves its boards to the default folder
- **GIVEN** a signed-in owner A with a default folder "Ada" holding "Plan", and a folder "Clients" holding "Target" and "Crew", and a board "Old" of "Clients" in the trash
- **WHEN** A chooses Delete in the menu of "Clients", presses Delete in the dialog, then restores "Old"
- **THEN** the dialog read "“Clients” will be deleted. Its boards move to “Ada”.", "Clients" is no longer shown, and "Ada" holds "Plan", "Target", "Crew" and "Old"

#### Scenario: Cancel keeps the folder
- **GIVEN** a signed-in owner A with a folder "Clients" holding "Target"
- **WHEN** A chooses Delete in the menu of "Clients" and presses Cancel
- **THEN** the dialog closes, "Clients" still holds "Target", and the focus is on the More button of "Clients"

#### Scenario: The server returns the boards of a deleted folder to the default folder
- **GIVEN** owners A and B, a folder "Clients" of A holding A's board "a" and A's board "s" with B as co-owner, and A's board "t" of "Clients" in the trash
- **WHEN** A deletes "Clients" through the server
- **THEN** the answer is 204, `GET /documents` of A gives "a", "s" and, once restored, "t" in A's default folder, and B's gives "s" in A's default folder

### Requirement: Move to moves a board to another folder

The More menu of a board under "My boards" SHALL hold the item "Move to" after Download. It SHALL open a dialog titled "Move <title> to" listing the creator's folders in the order of "My boards" as radio buttons, the board's folder checked and focused, with the buttons Cancel and Move. Move, or Enter in the list, SHALL move the board into the checked folder, close the dialog and put the focus on the More button of the moved row; Move with the board's own folder checked, Cancel and Escape SHALL close the dialog, change nothing and put the focus on the More button of the row.

#### Scenario: Move to lists the folders of the creator
- **GIVEN** a signed-in owner A with a default folder "Ada" holding "Plan" and a folder "Clients"
- **WHEN** A opens the More menu of "Plan" and chooses Move to
- **THEN** a dialog titled "Move Plan to" lists "Ada", checked and focused, then "Clients", unchecked

#### Scenario: Choosing a folder moves the board
- **GIVEN** a signed-in owner A with a default folder "Ada" holding "Plan" and a folder "Clients"
- **WHEN** A opens the More menu of "Plan", chooses Move to, checks "Clients" and presses Move
- **THEN** the dialog is closed, "Clients" holds "Plan", "Ada" reads "No boards in this folder.", the focus is on More of "Plan", and after a reload "Clients" still holds "Plan"

#### Scenario: Cancel and the current folder change nothing
- **GIVEN** a signed-in owner A with a default folder "Ada" holding "Plan" and a folder "Clients"
- **WHEN** A opens Move to of "Plan", checks "Clients" and presses Escape, then opens Move to again and presses Move with "Ada" checked
- **THEN** the dialog is closed each time with the focus on More of "Plan", and "Ada" still holds "Plan"

### Requirement: The Move to dialog is operated from the keyboard

The folders of the Move to dialog SHALL be one radio group: Down Arrow and Up Arrow SHALL check the next or previous folder, wrapping at the ends, and Enter SHALL move the board.

#### Scenario: The dialog opens and moves from the keyboard
- **GIVEN** a signed-in owner A with a default folder "Ada" holding "Plan" and the folders "Clients" and "Zebra"
- **WHEN** A focuses More of "Plan", presses Enter, presses Up Arrow until Move to has the focus, presses Enter, then Down Arrow twice, then Enter
- **THEN** the focus was on "Ada" when the dialog opened and "Plan" is then in "Zebra"

### Requirement: Shared with me groups the boards by their creator's folder

The card "Shared with me" SHALL stay apart from "My boards" and group its boards by the folder they belong to, each group headed by the folder name ("Default folder" for a default folder without a name) followed by the creator's display name, the groups ordered by folder name then creator name; groups of different folders SHALL stay apart even with the same name. A co-owner SHALL read this classification only: no folder menu, no New folder and no Move to.

#### Scenario: A co-owner sees a board under its creator's folder
- **GIVEN** owners A named "Ada Lovelace" and B, a folder "Clients" of A holding the board "Target" with B added as co-owner
- **WHEN** B opens the documents page
- **THEN** "Shared with me" shows a group headed "Clients" and "Ada Lovelace" holding "Target", with no folder menu, and "My boards" of B does not show "Clients"

#### Scenario: Several co-owners see the creator's folder
- **GIVEN** owners A, B and C, a board "Target" of A in A's folder "Clients" with B then C added as co-owners
- **WHEN** A moves "Target" to its default folder "Ada", and B and C then open the documents page
- **THEN** B and C both show "Target" in a group headed "Ada" under "Shared with me"

#### Scenario: Folders of two creators with the same name stay apart
- **GIVEN** owners A named "Ada" and C named "Cleo", each with a folder "Clients" holding a board, "Alpha" of A and "Gamma" of C, both shared with B
- **WHEN** B opens the documents page
- **THEN** "Shared with me" shows two groups headed "Clients", one with "Ada" holding "Alpha" and one with "Cleo" holding "Gamma"

#### Scenario: A shared board has no Move to
- **GIVEN** owners A and B signed in, and a board of A titled "Target" with B added as co-owner
- **WHEN** B opens the More menu of "Target" under "Shared with me"
- **THEN** the menu holds Rename, Duplicate, Share, Versions, Download, a separator and Delete, and no Move to

### Requirement: The trash keeps the folder of a board

The Trash SHALL list the deleted boards of the owner as one flat list, without folders. A restored board SHALL come back to its folder, or to its creator's default folder when that folder was deleted meanwhile; Delete forever SHALL remove the board from its folder for good.

#### Scenario: Restore brings a board back to its folder
- **GIVEN** a signed-in owner A with a folder "Clients" holding "Plan"
- **WHEN** A deletes "Plan", checks the Trash, then restores "Plan"
- **THEN** the Trash showed "Plan" with no folder heading, and "Clients" then holds "Plan"

#### Scenario: The server forgets the folder of a board deleted for good
- **GIVEN** a signed-in owner A with a folder "Clients" holding the boards "a" and "b", both put in the trash, and a server configured with `trash_seconds = 1` and `media_gc_seconds = 1`
- **WHEN** A deletes "a" forever through the server, and 3 seconds pass
- **THEN** the database holds no row naming "a" nor "b" among the placements of boards in folders, and "Clients" is still listed

### Requirement: The folders speak the language of the browser and wear the theme

The texts of the folders, their menus and dialogs and Move to SHALL follow the language of the browser: in French "Nouveau dossier", "Renommer le dossier", "Nom du dossier", "Créer", "Annuler", "Dossier par défaut", "Aucun tableau dans ce dossier.", "Plus d'actions pour le dossier <name>", "Déplacer vers", "Déplacer <title> vers", "Déplacer", "Supprimer ce dossier ?" reading "« <name> » sera supprimé. Ses tableaux iront dans « <default folder name> ».", and "Le dossier n'a pas pu être créé : <raison>.". The folder headings SHALL use the heading token colour, and the menus and dialogs the tokens of the More menu and dialogs of the page (spec `server-theme`).

#### Scenario: The folders speak French
- **GIVEN** a signed-in owner A in a browser in French, without a given name, with a folder "Clients" holding "Plan"
- **WHEN** A opens the documents page, opens the More menu of "Plan" and chooses "Déplacer vers", presses Escape, then chooses Supprimer in the menu of "Clients"
- **THEN** the page shows the folder "Dossier par défaut" reading "Aucun tableau dans ce dossier." and the button "Nouveau dossier", the dialog of Déplacer vers was titled "Déplacer Plan vers" with the button "Déplacer", and the dialog is titled "Supprimer ce dossier ?" and reads "« Clients » sera supprimé. Ses tableaux iront dans « Dossier par défaut »."

#### Scenario: The folder dialog and menu wear the theme of their server
- **GIVEN** a server whose theme `theme.css` sets `--ttufx-color-surface: #102030`, and a signed-in owner A with a folder "Clients"
- **WHEN** A presses New folder, presses Cancel, then presses More of the folder "Clients"
- **THEN** the dialog "New folder" had the background `#102030` and the menu of "Clients" has the background `#102030`

### Requirement: Each board row shows a preview of its first page

Each board row of "My boards" and "Shared with me" SHALL show, before its title, a preview of the board's first page in the saved order of its pages: a picture of 64 by 40 CSS pixels holding every shape of that page, fitted whole and centred, on the page's background colour (spec `pages`, "Each page has a background color"), drawn as the PNG export of that page draws it (spec `export`) without the grid. A board whose first page holds no shape, or for which the server holds no preview, SHALL show in its place a neutral placeholder of the same size, on the alternate background colour of the tokens, with no picture. Pressing the preview SHALL open the board as its title does; the preview SHALL be hidden from assistive technology and out of the Tab order, so that the row keeps its accessible names. The Trash SHALL show no preview. An existing board MAY show the placeholder until a signed-in owner has opened or edited it (requirement "An owner's editor sends the preview of the first page").

#### Scenario: A board row shows its first page
- **GIVEN** a signed-in owner A with a board "Plan" whose first page has the background `#ffe2df` and holds a Post-it, and whose second page has the background `#d6edfe`
- **WHEN** A opens "Plan", waits until its preview is sent, then opens the documents page
- **THEN** the row of "Plan" shows a picture 64 by 40 pixels before the title, whose corner pixels are `#ffe2df` and which holds pixels of the Post-it, and no pixel `#d6edfe`

#### Scenario: A blank first page shows the placeholder
- **GIVEN** a signed-in owner A with a board "Empty" whose first page holds no shape and whose second page holds a Post-it
- **WHEN** A opens "Empty", waits 3 seconds, then opens the documents page
- **THEN** the row of "Empty" shows the placeholder and no picture

#### Scenario: A board not yet opened shows the placeholder
- **GIVEN** a signed-in owner A who imported a `.ttufx` file holding a Post-it as the board "Imported", without opening it
- **WHEN** A opens the documents page
- **THEN** the row of "Imported" shows the placeholder, and the page asked the server for no preview and no board contents

#### Scenario: The preview opens the board and stays out of the way
- **GIVEN** a signed-in owner A with a board "Plan" holding a Post-it, opened once
- **WHEN** A opens the documents page, presses Tab from the search field until the title "Plan" has the focus, then presses the preview of "Plan"
- **THEN** no part of the preview had the focus on the way, the accessibility tree of the row holds no image, and the page shows the board "Plan", joined as owner

### Requirement: An owner's editor sends the preview of the first page

The board page of a signed-in owner joined as owner SHALL compute the preview of the board's first page in saved order with the drawing of the export, and send it to the server with the board revision it shows (the last sequence number received from the server, with no change of its own waiting for the server): once after it joins, and again each time the first page or the order of the pages has changed and stayed unchanged for 2 seconds, whoever made the change. A first page with no shape SHALL be sent as a blank preview. Making and sending a preview SHALL NOT record a history step, end a text edit, interrupt a gesture, or change the page on display, its camera or its selection; drawing the first page while another page is on display SHALL send nothing to the room (no selection, no page followed under the facilitation, no patch), so that the other participants see no page switch, keep the locks they see and, when the owner leads, are not moved. A guest or a reader SHALL send no preview.

#### Scenario: Reordering the pages replaces the preview
- **GIVEN** a signed-in owner A with a board "Plan" whose first page "One" has the background `#ffe2df` and holds a Post-it, and whose second page "Two" has the background `#d6edfe` and holds a Post-it, opened once
- **WHEN** A opens "Plan", moves "Two" up in the page list, waits 3 seconds, then opens the documents page
- **THEN** the corner pixels of the preview of "Plan" are `#d6edfe`

#### Scenario: An edit of the first page replaces a stale preview
- **GIVEN** a signed-in owner A with a board "Plan" whose first page has the background `#ffe2df` and holds a Post-it, opened once
- **WHEN** A opens "Plan", sets the background of the first page to `#d6edfe`, waits 3 seconds, then opens the documents page
- **THEN** the corner pixels of the preview of "Plan" are `#d6edfe`, also after a reload of the documents page

#### Scenario: Emptying the first page brings back the placeholder
- **GIVEN** a signed-in owner A with a board "Plan" whose first page holds one Post-it, opened once, its row showing a picture
- **WHEN** A opens "Plan", selects the Post-it, deletes it, waits 3 seconds, then opens the documents page
- **THEN** the row of "Plan" shows the placeholder

#### Scenario: Making a preview changes nothing on the board
- **GIVEN** a signed-in owner A on the second page of a board "Plan" holding a Post-it on each page, with a fresh history, and a guest G joined by a guest link of both pages
- **WHEN** G moves the Post-it of the first page, and 3 seconds pass
- **THEN** A's page sent a new preview, A still shows the second page with the same camera and selection, and Undo of A changes nothing

#### Scenario: A preview drawn in the background shows nothing to the participants
- **GIVEN** a signed-in owner A with a board "Plan" whose pages "One", "Two" and "Three" each hold a Post-it, A on "Three" with its Post-it selected and leading, and a guest G joined by a guest link of every page, following A on "Three"
- **WHEN** A moves "Two" up in the page list, and A's page sends a new preview
- **THEN** A's page sent no `select` and no `goto` message from the move until the answer of the preview, G still shows "Three" with A's lock badge on its Post-it, and A still shows "Three" with its Post-it selected

#### Scenario: A guest sends no preview
- **GIVEN** a board "Plan" of a signed-in owner A, never opened by A, and a guest G joined by a guest link
- **WHEN** G adds a Post-it on the first page, and 3 seconds pass
- **THEN** G's page made no request to the thumbnail route, and the listing of A gives no preview for "Plan"

### Requirement: The server keeps one preview per board, by revision

The server SHALL keep at most one preview per board, a PNG or blank, with the board revision it was computed for. `PUT /board/<name>/thumbnail?rev=<n>` with a PNG body SHALL store it, and with an empty body a blank preview; a revision lower than the stored preview's or higher than the board's current revision SHALL be refused with 409 `stale` and change nothing; storing a preview SHALL NOT change the board revision, number a patch or reach a room; a body that is not a PNG or is longer than `max_thumbnail_bytes` SHALL be refused with 400 `bad-thumbnail`. `GET /documents` SHALL give for each board of `mine` and `shared` a member `thumbnail`: the revision of its stored PNG preview, or `null` when it has none or a blank one, and no other part of the preview or of the board's contents. `GET /board/<name>/thumbnail?rev=<n>` SHALL answer the PNG (`Content-Type: image/png`, `X-Content-Type-Options: nosniff`, cached privately) when `n` is the revision of the stored PNG preview, else 404 `not-found`. Restoring a version of a board nobody has open SHALL remove its preview; Delete forever, the trash purge and an account deletion that removes the board SHALL remove it with the board. A duplicate and an import SHALL start without a preview.

#### Scenario: The listing gives the revision of a preview and no board contents
- **GIVEN** a signed-in owner A with boards "a" and "b", "a" at revision 2
- **WHEN** A sends a PNG preview of "a" for revision 2, then asks `GET /documents`
- **THEN** the answer is 204, then the listing gives "a" with `thumbnail` 2 and "b" with `thumbnail` null, and holds no shape, page or picture bytes

#### Scenario: An older or a future revision is refused
- **GIVEN** a signed-in owner A with a board "a" at revision 3 whose stored preview was computed for revision 3
- **WHEN** A sends a preview of "a" for revision 2, then one for revision 9, then one for revision 3 again, then one for revision 4
- **THEN** the answers are 409 `stale`, 409 `stale`, 204 and 409 `stale` (storing did not move the board's revision), and `GET /board/a/thumbnail?rev=3` answers the PNG of the third request

#### Scenario: A preview is served for its revision only
- **GIVEN** a signed-in owner A with a board "a" at revision 3 whose stored preview was computed for revision 1, then replaced by a preview for revision 3
- **WHEN** A asks `GET /board/a/thumbnail?rev=1`, then `?rev=3`
- **THEN** the first answer is 404 `not-found` and the second the PNG for revision 3, of type `image/png` with `X-Content-Type-Options: nosniff`

#### Scenario: A blank preview takes the place of a picture
- **GIVEN** a signed-in owner A with a board "a" at revision 2 whose stored preview is a PNG for revision 1
- **WHEN** A sends an empty body for revision 2, then asks `GET /documents`
- **THEN** the answer is 204, the listing gives "a" with `thumbnail` null, and `GET /board/a/thumbnail?rev=1` answers 404 `not-found`

#### Scenario: A preview that is not a small PNG is refused
- **GIVEN** a server configured with `max_thumbnail_bytes = 1024`, and a signed-in owner A with a board "a"
- **WHEN** A sends a JPEG body as a preview of "a", then a PNG of 2048 bytes
- **THEN** both answers are 400 `bad-thumbnail` and the listing gives "a" with `thumbnail` null

#### Scenario: A restore and Delete forever remove the preview
- **GIVEN** a signed-in owner A with a board "a" holding a version and a board "b", and a signed-in owner B with a board "c" owned alone, all three with a stored preview, nobody joined
- **WHEN** A restores the version of "a", deletes "b" and deletes "b" forever, and B deletes its account
- **THEN** the listing of A gives "a" with `thumbnail` null, and the database holds no preview naming "b" or "c"

#### Scenario: A server restarted keeps its previews
- **GIVEN** a signed-in owner A with a board "a" whose stored preview is a PNG for revision 0
- **WHEN** the server stops and starts again on the same data directory
- **THEN** `GET /board/a/thumbnail?rev=0` with A's new session answers the same PNG, and the database's schema version is 11

### Requirement: Only an owner of a board reads and writes its preview

Both preview routes SHALL answer 403 `forbidden` to a request without a valid session and its `X-CSRF-Token`, `PUT` also to a request whose `Origin` is not the server's public address, and both to a signed-in owner outside the board's owner list, before the body is read; a guest or a reader of a link reaches neither. A preview SHALL never be sent to a room nor written in a log line.

#### Scenario: The preview routes need the session, its token and the server's origin
- **GIVEN** a signed-in owner A with a board "a" whose stored preview was computed for revision 0
- **WHEN** a client reads `GET /board/a/thumbnail?rev=0` without a session, then with A's session without its `X-CSRF-Token`, then with only the guest token of a link of "a"; and sends a preview of "a" with A's session, its token and the header `Origin: http://evil.example`
- **THEN** the four answers are 403 `forbidden` and the stored preview is unchanged

#### Scenario: A co-owner reads the preview
- **GIVEN** owners A and B signed in, and a board "a" of A whose stored preview is a PNG for revision 0, with B added as co-owner
- **WHEN** B, with its session and token, reads `GET /board/a/thumbnail?rev=0`, then A removes B from the owners and B reads it again
- **THEN** the first answer is the PNG and the second 403 `forbidden`

#### Scenario: An owner outside the list neither reads nor writes a preview
- **GIVEN** owners A and C signed in, and a board "a" of A whose stored preview was computed for revision 0
- **WHEN** C, with its session, token and the server's origin, reads that preview, then sends a preview of "a" for revision 0
- **THEN** both answers are 403 `forbidden`, the stored preview is unchanged, and no log line holds the bytes of a preview

### Requirement: The size of a preview is capped by the configuration

The TOML configuration SHALL hold `max_thumbnail_bytes`, the longest body of a preview, 262144 by default; the server SHALL refuse to start with 0, naming the field.

#### Scenario: The preview cap takes its default
- **WHEN** the server reads a configuration without `max_thumbnail_bytes`
- **THEN** its value is 262144

#### Scenario: A preview cap of zero is refused
- **WHEN** the server binary starts with `max_thumbnail_bytes = 0`
- **THEN** it exits with an error naming `max_thumbnail_bytes`
