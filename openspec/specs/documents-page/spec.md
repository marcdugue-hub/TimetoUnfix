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

Creating, renaming, duplicating, deleting, restoring and deleting forever a board SHALL NOT be undo steps of any board: a rename received by an open board is a remote change, outside its history.

#### Scenario: Undo after a rename undoes the gesture before
- **GIVEN** a signed-in owner A on its board "a" who placed a Post-it, and the title of "a" then set to "Target" from the documents page in another tab
- **WHEN** A presses Cmd/Ctrl+Z on the board, then Cmd/Ctrl+Shift+Z
- **THEN** the undo removes the Post-it and the redo puts it back, and the title stays "Target" throughout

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

The documents page SHALL end with an "Account" section holding the button "Delete my account". The button SHALL open a confirmation dialog titled "Delete your account?" saying "Your account, your templates and every board you own alone, with its versions and images, will be deleted for good. Boards you share with other owners stay with them. This cannot be undone. You may be asked to sign in again to confirm.", with the buttons Cancel, focused first, and "Delete my account". Cancel SHALL close the dialog and change nothing. Confirming SHALL delete the account (spec `owner-auth`) and then show the sign-in screen with the message "Your account has been deleted."; a refused deletion SHALL show "Your account could not be deleted. Try again." in the dialog. When the server answers `reauth-required`, the page SHALL send the owner to the sign-in of the provider of its session as a re-authentication (spec `owner-auth`) whose return is the documents page; back on the documents page, the page SHALL open the dialog again, and the owner confirms once more; the page SHALL never delete the account without that press. A re-authentication that comes back refused or failed SHALL open the dialog with "Your sign-in could not be confirmed. Your account was not deleted."

#### Scenario: The dialog names the templates
- **GIVEN** a signed-in owner A in a browser in English
- **WHEN** A presses Delete my account
- **THEN** the dialog reads "Your account, your templates and every board you own alone, with its versions and images, will be deleted for good."

#### Scenario: Cancel keeps the account
- **GIVEN** a signed-in owner A with a board "Plan"
- **WHEN** A presses Delete my account, then Cancel
- **THEN** the dialog closes, "Plan" is still listed under "My boards", and after a reload the documents page still lists it

#### Scenario: Confirming deletes the account
- **GIVEN** a signed-in owner A with a board "Plan" of its own, a board "Shared" it created with B as co-owner, and a template "Crews"
- **WHEN** A presses Delete my account, then Delete my account in the dialog
- **THEN** the page shows the sign-in screen with "Your account has been deleted.", the browser holds no session cookie, and after a new sign-in of A the documents page lists no board under "My boards" nor "Shared with me" and no template under "Templates"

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

When the account that created a board is deleted, the remaining owner of the board placed first after it SHALL become its first owner: the board SHALL move to its "My boards"; the other owners keep it under "Shared with me".

#### Scenario: The next owner finds the board in My boards
- **GIVEN** owners A, B and C, a board "Shared" created by A with B then C added as co-owners
- **WHEN** A deletes its account and B and C open the documents page
- **THEN** B lists "Shared" under "My boards" and C under "Shared with me"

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

At a desktop width (1280 pixels), each board of My boards and Shared with me SHALL be one row on one line: its title first (the link that opens the board), then the date of its last change in the muted text colour, then its More button at the right end of the row, and no other button. Each board of the Trash SHALL be one row on one line: its title, the date of its deletion, then Restore and Delete forever grouped at the right end of the row. The texts and the accessible names of the actions SHALL stay as they are; at a narrower width the actions MAY wrap below the title.

#### Scenario: A board row holds its title, its date and its actions on one line
- **GIVEN** a signed-in owner A with a board titled "Plan" and a board titled "Old" in the trash, on a window 1280 pixels wide
- **WHEN** A opens the documents page
- **THEN** the row of "Plan" shows "Plan", its date in the colour `#6b6b70`, then More, from left to right, all centred on the same line, the right edge of More at the right end of the row, and holds no other button; and the row of "Old" shows "Old", its date, Restore and Delete forever on one line, Delete forever at the right end of the row; More and the actions of the row of "Old" have the background `#ffffff`, and More and Restore a 1px solid border `#8a8a8a`

### Requirement: The documents page sets its primary and destructive actions apart

New board SHALL be a primary button (the `--ttufx-button-primary-*` tokens), and Import a board and then New board from template secondary buttons (the `--ttufx-button-*` tokens), all three inside the card "My boards", after its heading and before its first board; no button SHALL stand between the header of the page and that card. New template SHALL be a primary button inside the card "Templates", after its heading. The More button of a board row and the Restore button of a Trash row SHALL be secondary buttons. Delete SHALL be the last item of the More menu, set apart from the items before it by a separator, and wear the danger colour (`--ttufx-color-danger`) as its text. Delete SHALL also be the last item of the More menu of a template row, set apart by a separator and in the danger colour. Delete forever, Delete my account, the button Delete my account of its confirmation dialog and the button Delete of the confirmation of a template's deletion SHALL wear the danger colour, and no other control of the page SHALL.

#### Scenario: New board and Import a board lead the page
- **GIVEN** a signed-in owner A with a board titled "Plan"
- **WHEN** A opens the documents page
- **THEN** New board has the background `#0b57d0` and the text `#ffffff`, Import a board and New board from template have the background `#ffffff`, a 1px solid border `#8a8a8a` and the text `#1a1a1a`, New board from template comes right after Import a board, and the three are inside the card "My boards", below its heading and above the row of "Plan"

#### Scenario: New template leads the Templates card
- **GIVEN** a signed-in owner A with a template titled "Crews"
- **WHEN** A opens the documents page
- **THEN** New template has the background `#0b57d0` and the text `#ffffff` and is inside the card "Templates", below its heading and above the row of "Crews"

#### Scenario: The deletion of a template wears the danger colour
- **GIVEN** a signed-in owner A with a template titled "Crews"
- **WHEN** A opens the More menu of "Crews" and chooses Delete
- **THEN** Delete in the menu had the text `#b3261e` after a separator, and in the confirmation Delete has the text or background `#b3261e` and Cancel the text `#1a1a1a`

#### Scenario: Delete is set apart at the end of a board row
- **GIVEN** a signed-in owner A with a board titled "Plan"
- **WHEN** A opens the documents page and opens the More menu of "Plan"
- **THEN** Delete is the last item of the menu, a separator sits between Download and Delete and nowhere else, and the items Rename, Duplicate, Share, Versions and Download follow one another without a separator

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

Each board of "My boards" and "Shared with me" SHALL have one More button, named "More actions for <title>" ("Untitled board" for a board without a title), with `aria-haspopup="menu"` and `aria-expanded` telling whether its menu is open. Pressing it SHALL open a menu below it, right-aligned to it, holding in this order the items Rename, Duplicate, Share, Versions and Download, a separator and Delete. Choosing an item SHALL close the menu and run its action as before: Rename opens the title field, Duplicate makes the copy, Share and Versions open their dialogs, Download saves the file, Delete asks for confirmation. A board of "Shared with me" SHALL hold the same items (every owner has the same rights, spec `sharing`); the Trash rows SHALL keep their buttons Restore and Delete forever and have no More button. The title SHALL stay the link that opens the board.

#### Scenario: The More menu lists the actions of the row in two groups
- **GIVEN** a signed-in owner A with a board titled "Plan"
- **WHEN** A presses More of "Plan"
- **THEN** a menu named "More actions for Plan" opens with the items Rename, Duplicate, Share, Versions, Download, a separator and Delete, in this order, and More has `aria-expanded` true

#### Scenario: Choosing an item runs its action and closes the menu
- **GIVEN** a signed-in owner A with a board titled "Plan"
- **WHEN** A opens the More menu of "Plan" and chooses Rename, types "Target" and confirms
- **THEN** the menu is closed and the list shows "Target" in place of "Plan"

#### Scenario: A board shared with the owner offers the same menu
- **GIVEN** owners A and B signed in, and a board of B titled "Target" with A added as co-owner
- **WHEN** A opens the More menu of "Target" under "Shared with me"
- **THEN** the menu holds Rename, Duplicate, Share, Versions, Download, a separator and Delete, as under "My boards"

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

The text of the More button and its accessible name SHALL follow the language of the browser like the rest of the page: "More" and "More actions for <title>" in English, "Plus" and "Plus d'actions pour <title>" in French. The items keep the words of the actions Rename, Duplicate, Share, Versions, Download and Delete in each language.

#### Scenario: The menu speaks French in a French browser
- **GIVEN** a signed-in owner A with a board titled "Plan" in a browser in French
- **WHEN** A presses More of "Plan"
- **THEN** the button reads "Plus" and is named "Plus d'actions pour Plan", and the menu holds Renommer, Dupliquer, Partager, Versions, Télécharger, a separator and Supprimer

### Requirement: The actions of a board row are named as before

The actions Rename, Duplicate, Share, Versions, Download and Delete SHALL keep their texts, their accessible names and their results; each is an item (`role="menuitem"`) of the More menu of its row. In this spec and in the specs `sharing` and `document-versions`, "presses X on a board" for X one of these six means opening the More menu of the row of that board and choosing X.

#### Scenario: The six actions are menu items with their names
- **GIVEN** a signed-in owner A with a board titled "Plan"
- **WHEN** A opens the More menu of "Plan"
- **THEN** the row of "Plan" holds six menu items named Rename, Duplicate, Share, Versions, Download and Delete, and no button with one of these names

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
