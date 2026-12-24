# sharing Specification

## Purpose

An owner shares an online document with workshop participants through a guest link (edit) or a reader link (view only), each on pages chosen one by one; participants join without an account, and the server enforces what each link may see and change.

## Requirements

### Requirement: A document has one guest link and one reader link

The server SHALL keep, per document, at most one guest link and one reader link, each with a token of 32 random bytes in base64url and a non-empty list of shared pages of that document. Only a signed-in owner of the document SHALL read or set them; a request without such a session, without its CSRF token, or with an `Origin` other than the server's public address (a change also without any `Origin`) SHALL get the status 403 and the code `forbidden`, changing nothing. A join's token SHALL be compared in constant time with the tokens of its board only, and no log line SHALL hold a token.

#### Scenario: An owner creates a guest link
- **GIVEN** an owner A signed in, and a board "a" created by A holding the pages "Today" and "Target"
- **WHEN** A sets the guest link of "a" to share "Today"
- **THEN** it receives the status 200, a token of 43 base64url characters and the pages ["Today"], and reading the links of "a" gives that token for the guest link and no reader link

#### Scenario: Changing the pages keeps the token
- **GIVEN** an owner A and the guest link of its board "a" sharing "Today"
- **WHEN** A sets the guest link of "a" to share "Today" and "Target"
- **THEN** the guest link keeps its token and shares both pages

#### Scenario: The guest link and the reader link have different tokens
- **GIVEN** an owner A and its board "a"
- **WHEN** A sets the guest link and the reader link of "a"
- **THEN** the two tokens differ

#### Scenario: A link survives a restart of the server
- **GIVEN** an owner A and the guest link of its board "a" sharing "Today"
- **WHEN** the server stops and starts again on the same data directory, and a client joins "a" with the token of that link and a name
- **THEN** its welcome gives it the role guest and the page "Today"

#### Scenario: The owner's page reads the links without an Origin header
- **GIVEN** an owner A signed in, and the guest link of its board "a"
- **WHEN** A reads the links of "a" with its cookie and its `X-CSRF-Token` and no `Origin` header, as a browser does for a same-origin GET
- **THEN** it receives the status 200, the guest link with its token, and the header `Cache-Control: no-store`

#### Scenario: Another owner cannot read the links
- **GIVEN** two whitelisted owners A and B, both signed in, and the guest link of a board "a" created by A
- **WHEN** B reads the links of "a"
- **THEN** it receives the status 403 and the code `forbidden`, and no token

#### Scenario: A visitor without a session cannot set a link
- **WHEN** a client without a session sets the guest link of a board "a"
- **THEN** it receives the status 403 and the code `forbidden`, and "a" has no link

#### Scenario: A link change without the CSRF token is refused
- **GIVEN** an owner A signed in, and its board "a"
- **WHEN** a client sets the guest link of "a" with A's cookie and no `X-CSRF-Token`, then with the token and `Origin: http://evil.example`
- **THEN** both answers have the status 403 and the code `forbidden`, and "a" has no link

#### Scenario: A link shares pages of its document only
- **GIVEN** an owner A and its board "a"
- **WHEN** A sets the guest link of "a" with a page id that "a" does not hold, then with no page
- **THEN** both answers have the status 400 and the code `bad-pages`, and "a" has no link

### Requirement: An owner regenerates a link

A signed-in owner of a document SHALL regenerate its guest or reader link: the server draws a new token and keeps the shared pages. From then the old token SHALL open nothing, and every participant joined with it SHALL receive the error `link-revoked` and be closed.

#### Scenario: The old token stops working
- **GIVEN** an owner A and the guest link of its board "a"
- **WHEN** A regenerates the guest link, then a client joins "a" with the old token and another with the new one
- **THEN** the first receives the error `link-invalid` and is closed, the second's welcome gives it the role guest, and the link shares the same pages as before

#### Scenario: A guest of the old link is closed
- **GIVEN** an owner A on its board "a", and a guest joined with the guest link of "a"
- **WHEN** A regenerates the guest link
- **THEN** the guest receives the error `link-revoked` and its connection is closed, and the owner stays connected

### Requirement: A link opens its role on its pages

A join to a board with `link=<token>` SHALL get, without a session, the role of that board's link (guest or reader) and its shared pages. An unknown token, or one of another board, SHALL get the error `link-invalid` and be closed. A guest join SHALL carry `name`, trimmed, of 1 to 80 characters, else `bad-name`; the welcome repeats it. The name is not stored nor logged.

#### Scenario: A guest link opens the guest role
- **GIVEN** an owner A and the guest link of its board "a" sharing "Today"
- **WHEN** a client without a session joins "a" with the token of that link and the name "Ada"
- **THEN** its welcome gives it the role guest, the name "Ada" and an upload key

#### Scenario: A reader link opens the reader role
- **GIVEN** an owner A and the reader link of its board "a"
- **WHEN** a client without a session joins "a" with the token of that link and no name
- **THEN** its welcome gives it the role reader and no upload key

#### Scenario: An unknown token is refused
- **WHEN** a client joins the board "a" with an invented token
- **THEN** it receives the error `link-invalid`, the connection is closed, and no document "a" is stored

#### Scenario: The token of another board is refused
- **GIVEN** an owner A, its boards "a" and "b", and the guest link of "a"
- **WHEN** a client joins "b" with the token of the guest link of "a"
- **THEN** it receives the error `link-invalid` and the connection is closed

#### Scenario: A guest join without a name is refused
- **GIVEN** the guest link of a board "a"
- **WHEN** a client joins "a" with its token and no name, then with the name "   "
- **THEN** both receive the error `bad-name` and are closed

#### Scenario: The guest name is neither stored nor logged
- **GIVEN** the guest link of a board "a"
- **WHEN** a guest joins "a" with the name "Zebulon Quartz", creates a Post-it and leaves, and the server stops
- **THEN** no file of the data directory and no line of the logs holds "Zebulon Quartz"

#### Scenario: No log line holds a token
- **GIVEN** an owner A and the guest link of its board "a"
- **WHEN** a guest joins "a" with the token and a name, a client joins "a" with an invented token, and A regenerates the guest link
- **THEN** no line of the logs holds the old token, the new token or the invented one

### Requirement: A participant of a link receives only its pages

The server SHALL send a guest or a reader a view of the document holding only the shared pages: their names, shapes, groups and backgrounds, the slides of their frames and the assets their shapes name. In every patch it relays to them, it SHALL remove the operations on other pages, keep the sequence number, and count page positions among the shared pages; a page created again with the id of a shared page (an owner's undo of its deletion) SHALL be sent to them. The board sent back after a refusal SHALL be that view too.

#### Scenario: The welcome holds the shared pages only
- **GIVEN** an owner A on its board "a" of three pages "Today", "Target" and "Detail", each holding a Post-it and a frame in the presentation, and the guest link of "a" sharing "Target"
- **WHEN** a guest joins "a" with that link
- **THEN** its welcome holds one page named "Target" with its Post-it and its frame, a presentation holding that frame only, and the text of the welcome holds neither "Today" nor "Detail" nor the ids of their shapes

#### Scenario: A reader receives the shared pages only
- **GIVEN** an owner A on its board "a" of the pages "Today" and "Target", and the reader link of "a" sharing "Today"
- **WHEN** a reader joins "a" with that link
- **THEN** its welcome holds the page "Today" only

#### Scenario: A change on another page is not relayed
- **GIVEN** an owner A and a guest on "a", the guest link sharing "Today" only
- **WHEN** A puts a Post-it holding the text "secret plan" on "Target", then renames "Target" to "Hidden"
- **THEN** the guest receives two patches with the next two sequence numbers and no operation, and no message it receives holds "secret plan" or "Hidden"

#### Scenario: A move of a shared page counts the shared pages only
- **GIVEN** an owner A and a guest on "a" of the pages "Today", "Target" and "Detail", the guest link sharing "Today" and "Detail"
- **WHEN** A moves "Detail" to the first place
- **THEN** the guest receives a page move of "Detail" to the place 0 of its two pages

#### Scenario: A shared page deleted then restored comes back to the guest
- **GIVEN** an owner A and a guest on "a" of the pages "Today" and "Target", the guest link sharing both
- **WHEN** A deletes the page "Target", then undoes it (a patch that creates the page "Target" again with its id)
- **THEN** the guest receives the deletion of "Target", then its creation, and its document holds "Today" and "Target"

#### Scenario: A page shared later comes to the joined guest
- **GIVEN** an owner A and a guest on "a" of the pages "Today" and "Target", the guest link sharing "Today"
- **WHEN** A sets the guest link to share "Today" and "Target"
- **THEN** the guest receives a new welcome holding both pages, and the owner receives nothing

#### Scenario: A page no longer shared leaves the joined guest
- **GIVEN** an owner A and a guest on "a" of the pages "Today" and "Target", the guest link sharing both
- **WHEN** A sets the guest link to share "Today" only
- **THEN** the guest receives a new welcome holding "Today" only, and a later Post-it put by the guest on "Target" is refused with `forbidden`

#### Scenario: A link left without a page closes its participants
- **GIVEN** an owner A and a guest on "a" of the pages "Today" and "Target", the guest link sharing "Target" only
- **WHEN** A deletes the page "Target"
- **THEN** the guest receives the error `no-shared-page` and is closed, and a later join with the link gets `no-shared-page`

### Requirement: A guest changes the slides of its own frames only

The server SHALL accept a guest's change of the presentation sequence only when it adds the frames that the same patch creates on a shared page, or removes the frames that it deletes, keeping the order of the other slides; any other change of the sequence SHALL be refused with `forbidden`. The server SHALL keep the slides of the pages the guest does not see. A guest's put of a shape whose id a page other than its target page already holds SHALL be refused with `forbidden`, and a guest's delete SHALL never remove the slide of a frame that a page not shared with the guest still holds.

#### Scenario: A guest's frame brings its slide
- **GIVEN** an owner A and a guest on "a" of the pages "Today" and "Target", each holding a frame in the presentation, the guest link sharing "Target"
- **WHEN** the guest sends the patch that creates a frame on "Target" and adds its slide
- **THEN** the patch is numbered, and A's presentation holds the frame of "Today", the frame of "Target" and the new frame, in that order

#### Scenario: A guest's deleted frame takes its slide away
- **GIVEN** an owner A and a guest on "a", a frame of "Today" and a frame of "Target" in the presentation, the guest link sharing "Target"
- **WHEN** the guest sends the patch that deletes the frame of "Target" and removes its slide
- **THEN** the patch is numbered, and A's presentation holds the frame of "Today" only

#### Scenario: A guest's reorder of the slides is refused
- **GIVEN** an owner A and a guest on "a", two frames of a shared page in the presentation
- **WHEN** the guest sends a patch that swaps their slides
- **THEN** the guest receives the error `forbidden` then its view, and the order of the presentation does not change

#### Scenario: A guest cannot reuse the id of a shape of another page
- **GIVEN** an owner A and a guest on "a", a frame of "Today" and a frame of "Target" in the presentation, the guest link sharing "Target"
- **WHEN** the guest sends the patch that creates on "Target" a frame with the id of the frame of "Today" and adds its slide, then the patch that deletes that id on "Target" and removes its slide
- **THEN** the first patch is refused with `forbidden`, and "Today" still holds its frame and A's presentation still holds the frame of "Today" then the frame of "Target"

### Requirement: The Share button opens the Share dialog

The top bar of an online board joined by a signed-in owner SHALL show a Share button, an icon button of the Display group immediately after the Presentation button (see `icon-toolbar`, "The top bar is split into a File group and a Display group"), and none in the File group. The phone bar shows no Share button. When the dialog closes, by its close button or by Escape, the focus SHALL return to the Share button. It SHALL open a dialog named "Share" with the choice of the link, Guest (can edit) or Reader (view only), one checkbox per page of the document, a Copy link button and a New link button. A page of a guest or a reader, and a local document, SHALL show no Share button.

#### Scenario: The owner opens the Share dialog
- **GIVEN** a signed-in owner on its board "a" of the pages "Today" and "Target", showing "Target", and no link yet
- **WHEN** it presses the Share button
- **THEN** the dialog "Share" opens with Guest chosen, the checkboxes "Today" unticked and "Target" ticked, and the buttons Copy link and New link

#### Scenario: A guest sees no Share button
- **GIVEN** a signed-in owner on its board "a", and a guest who joined "a" with its link
- **WHEN** the guest page shows the board
- **THEN** it has no Share button

#### Scenario: A local document has no Share button
- **WHEN** the page is opened without an online address
- **THEN** it has no Share button

#### Scenario: The Share button sits in the Display group after Presentation
- **GIVEN** a signed-in owner on its online board in English
- **WHEN** the board has joined
- **THEN** the button named "Share" is in the Display group, immediately right of the Presentation button, it shows no visible text, and the File group holds no button named "Share"

#### Scenario: The focus returns to the Share button when the dialog closes
- **GIVEN** a signed-in owner on its online board, the Share dialog opened from the Share button
- **WHEN** it presses Escape
- **THEN** the dialog "Share" is closed and the focus is on the Share button of the Display group

### Requirement: Copy link puts the link on the clipboard

Copy link SHALL create the link of the chosen kind with the ticked pages when it does not exist yet, put on the clipboard the address `<origin of the page>/?board=<name>&guest=<token>` (`&reader=<token>` for the reader link) and show "Link copied". Ticking or unticking a page SHALL set the shared pages of an existing link at once. Copy link SHALL be disabled while no page is ticked, which can only happen before the link exists: the checkbox of the last page an existing link shares SHALL be disabled, so a link always shares a page.

#### Scenario: Copy link puts the guest link on the clipboard
- **GIVEN** a signed-in owner on its board "a" with the Share dialog open, Guest chosen
- **WHEN** it presses Copy link
- **THEN** the clipboard holds the address of the page's origin with `?board=a&guest=` and a token of 43 characters, and the dialog shows "Link copied"

#### Scenario: The reader link is another address
- **GIVEN** a signed-in owner who copied the guest link of its board "a"
- **WHEN** it chooses Reader and presses Copy link
- **THEN** the clipboard holds an address with `&reader=` and another token

#### Scenario: Copy link is disabled without a page
- **GIVEN** a signed-in owner on its board, no link yet, with the Share dialog open and Guest chosen
- **WHEN** it unticks every page
- **THEN** Copy link is disabled

#### Scenario: The last page of a link cannot be unticked
- **GIVEN** a signed-in owner who copied the guest link of its board, sharing one page
- **WHEN** it opens the Share dialog with Guest chosen
- **THEN** the checkbox of that page is ticked and disabled

#### Scenario: Ticking a page shares it with the joined guest
- **GIVEN** a signed-in owner on its board of the pages "Today" and "Target", and a guest who joined with the guest link sharing "Today"
- **WHEN** the owner ticks "Target" in the Share dialog with Guest chosen
- **THEN** the page list of the guest holds "Today" and "Target"

### Requirement: New link stops the old one

New link SHALL ask for confirmation, then regenerate the link of the chosen kind and put its new address on the clipboard. A page that joined with the old link SHALL show the screen of a link that no longer works.

#### Scenario: A new link ends the board of the old link's guests
- **GIVEN** a signed-in owner on its board, and a guest who joined with the guest link
- **WHEN** the owner presses New link with Guest chosen and confirms
- **THEN** the clipboard holds an address with another token, and the guest page shows "This link no longer works. Ask the owner of the board for a new one." in place of the board

### Requirement: Sharing is not an undo step

Opening the Share dialog, choosing a kind, ticking a page, copying a link and making a new link SHALL change nothing in the document and SHALL NOT be undo steps.

#### Scenario: Undo after sharing undoes the gesture before
- **GIVEN** a signed-in owner on its board who placed a Post-it, then ticked a second page in the Share dialog with Guest chosen and closed the dialog
- **WHEN** it presses Cmd/Ctrl+Z, then Cmd/Ctrl+Shift+Z
- **THEN** the undo removes the Post-it and the redo puts it back, and the guest link shares both pages throughout

### Requirement: A guest gives a name before joining

A page opened with a guest link SHALL show, in place of the board, a screen asking for a name, prefilled with the name this browser gave at its last guest join, and SHALL join only when the user presses Join with a name that is not blank; the name is then remembered in the browser. A page opened with a reader link SHALL join at once.

#### Scenario: A guest types its name and joins
- **GIVEN** a signed-in owner on its board "a" holding a Post-it, and its guest link
- **WHEN** a visitor opens the link in another browser, types "Ada" and presses Join
- **THEN** the page shows the board with the Post-it

#### Scenario: The guest name is remembered
- **GIVEN** a visitor who joined with the guest link as "Ada"
- **WHEN** it opens the link again in the same browser
- **THEN** the name field holds "Ada"

#### Scenario: A blank name does not join
- **WHEN** a visitor opens a guest link and types "   "
- **THEN** Join is disabled and no connection is opened

#### Scenario: A reader joins without a name
- **GIVEN** a signed-in owner on its board "a" holding a Post-it, and its reader link
- **WHEN** a visitor opens the reader link
- **THEN** the page shows the board with the Post-it and no name screen

### Requirement: A link that does not work is explained

When the server answers `link-invalid`, `link-revoked` or `no-shared-page`, the page SHALL show, in place of the board, the screen "This link no longer works. Ask the owner of the board for a new one." and SHALL NOT reconnect by itself.

#### Scenario: An unknown link is explained
- **WHEN** a visitor opens the address of a board with an invented link token
- **THEN** the page shows "This link no longer works. Ask the owner of the board for a new one.", and no new connection is opened during 3 seconds

### Requirement: An operator makes a link from the command line

The binary SHALL offer `board-server link --config <path> <board> <guest|reader>`: it SHALL store the board as an empty document when it is not stored, set the link of that kind to share every page of the document when the board has none, print its token alone on standard output and exit with status 0; an existing link SHALL keep its token and pages. Any other arguments SHALL print the usage on standard error and exit with status 2. It is the way `scripts/collab-measure.ts` joins a server that does not trust addresses.

#### Scenario: The operator's link opens the guest role
- **GIVEN** a configuration file whose data directory holds no board "one"
- **WHEN** the operator runs `board-server link --config <path> one guest`, runs it again, then starts the server and a client joins "one" with the printed token and a name
- **THEN** both runs exit with status 0 and print the same token of 43 characters, and the welcome gives the role guest and the one page of the document

#### Scenario: An unknown kind of link is refused
- **WHEN** the operator runs `board-server link --config <path> one owner`
- **THEN** it exits with status 2, prints the usage on standard error and nothing on standard output

### Requirement: The page of a link leaks no token through the referrer

The server SHALL send the header `Referrer-Policy: no-referrer` with the files of the web page, so that an address opened from a board (a link of a text) never receives the token of the page's address.

#### Scenario: The page is served with no referrer
- **WHEN** a client requests `/?board=a&guest=abc` on a server whose web page folder holds an `index.html`
- **THEN** the answer carries the header `Referrer-Policy: no-referrer`

### Requirement: A guest or a reader has no access to the document settings

A page joined as a guest or a reader SHALL NOT show the Properties button (title, document colours, text sizes), the button of the settings panel, nor the button of the presentation panel. No command SHALL open the Properties dialog on such a page: the Properties command has no other way in (no shortcut, no entry of the context menu), and the page of an owner, a co-owner included, keeps it. The server refuses their changes anyway (spec `sync-server`).

#### Scenario: A guest sees no document settings
- **GIVEN** a signed-in owner on its board, and a guest who joined with its link
- **WHEN** the guest page shows the board
- **THEN** it has no Properties button, no settings panel button and no presentation panel button, and the owner page has all three

#### Scenario: A reader sees no document settings
- **GIVEN** a signed-in owner on its board, and a reader who opened its reader link
- **WHEN** the reader page shows the board
- **THEN** it has no Properties button, no settings panel button and no presentation panel button, and the owner page has all three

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

### Requirement: The Share dialog wears the tokens

The e-mail field of the owners in the Share dialog SHALL wear the field tokens (`--ttufx-field-background`, `--ttufx-field-text`, `--ttufx-field-border`, `--ttufx-field-radius`), and every button of the dialog SHALL show, when focused from the keyboard, an outline of the width and colour of the focus ring tokens. The texts, the order of the controls, their accessible names and the behaviour of the dialog SHALL stay as they are.

#### Scenario: The e-mail field of the Share dialog uses the field tokens
- **GIVEN** a signed-in owner A on an online board, with the default theme
- **WHEN** A opens the Share dialog
- **THEN** the e-mail field of the owners has the background `#ffffff`, the text `#1a1a1a`, a 1px solid border `#8a8a8a` and a radius of 6 pixels

#### Scenario: A button of the Share dialog focused from the keyboard shows the focus ring
- **GIVEN** a signed-in owner A on an online board, with the default theme
- **WHEN** A opens the Share dialog and presses Tab until Copy link of the guest link has the focus
- **THEN** Copy link has an outline of 2px, solid, in the colour `#0b57d0`

### Requirement: A guest is offered the Participants column of its page

The server SHALL send a guest and a reader the tool set of each page they receive, both columns, in the welcome and in the patches it relays (see "A participant of a link receives only its pages"), and SHALL relay a change of the tool set of a shared page to them as it relays a background; a change of the tool set of a page they do not receive SHALL NOT be sent to them. A page joined as a guest SHALL offer the families of the Participants column of the current page (see `icon-toolbar`, "The palette offers the families of the tool set of the current page"), and SHALL follow a change of it at once, with no reload and with the armed tool of a family that becomes hidden disarmed. A reader SHALL be offered no family whatever the columns (see `icon-toolbar`, "A reader is offered no creation tool"). A guest SHALL keep editing the elements of its shared pages within its rights, whatever the tool set (see `icon-toolbar`, "Existing elements stay editable whatever the tool set").

#### Scenario: A guest's palette follows the Participants column
- **GIVEN** a signed-in owner on its board of one page "Today", and a guest who joined with the guest link sharing "Today"
- **WHEN** the owner turns the Diagram and unFIX switches of the Participants column off in the Tools dialog of "Today"
- **THEN** the guest's palette shows the Facilitation tools group only, and the owner's palette still shows its seven groups

#### Scenario: A guest joins with the Participants column of its page
- **GIVEN** a signed-in owner on its board of one page "Today" that hides the Common family in its Participants column
- **WHEN** a guest joins with the guest link sharing "Today"
- **THEN** the guest's palette shows no Post-it tile, no Text tile and no Import image button, and shows the Shapes group

#### Scenario: The armed tool of a guest is disarmed by the owner
- **GIVEN** a signed-in owner and a guest on its board of one page "Today", the guest having armed the rectangle tool
- **WHEN** the owner turns the Diagram switch of the Participants column off in the Tools dialog of "Today", and the guest clicks the empty board
- **THEN** the guest's page shows no pressed tile and no rectangle is created on either page

#### Scenario: A guest still edits an element of a hidden family
- **GIVEN** a signed-in owner and a guest on its board of one page "Today" holding a rectangle, "Today" hiding the Diagram family in its Participants column
- **WHEN** the guest drags the rectangle 100 pixels to the right
- **THEN** the rectangle is 100 units further right on both pages

#### Scenario: A change of the tool set of an unshared page is not relayed
- **GIVEN** a signed-in owner on its board of the pages "Today" and "Target", and a guest who joined with the guest link sharing "Today"
- **WHEN** the owner turns the Diagram switch of the Participants column of "Target" off
- **THEN** the guest receives a patch with the next sequence number and no operation

### Requirement: Only an owner changes the tool set of a page

The server SHALL refuse with `forbidden`, as it refuses every page operation of a guest or a reader (see "Page operations travel as patch operations" in `pages`), a patch from a guest or a reader that changes the tool set of a page, shared or not, and SHALL apply and relay it from an owner, a co-owner included. A refused patch SHALL change nothing on the server or on any page, and the page that sent it SHALL be given back the board as it is. The server SHALL read the tool set that a patch carries — the `hidden` member of a change of the tool set and the `hiddenTools` member of a created or duplicated page — with the lenient reading of the file (see `document-file`, "The tool set of a page travels in the file"), as it reads the `path` and the `waypoints` of a connector: a member that is not an object and a column that is not a list read as hiding nothing, a name that is not one of the four families is dropped, and the rest of the patch applies; it SHALL store the tool set with the document and send it to every participant of the page, including one who joins later.

#### Scenario: The server refuses a change of the tool set from a guest
- **GIVEN** an owner A on its board "a" of one page "Today", and a guest joined with the guest link sharing "Today"
- **WHEN** the guest sends a patch that hides the Diagram family in the Owner column of "Today"
- **THEN** the server answers `forbidden`, the stored document still offers every family on "Today", and A receives nothing

#### Scenario: The server refuses a change of the tool set from a reader
- **GIVEN** an owner A on its board "a" of one page "Today", and a reader joined with the reader link sharing "Today"
- **WHEN** the reader sends a patch that hides the unFIX family in the Participants column of "Today"
- **THEN** the server answers `forbidden` and the stored document still offers every family on "Today"

#### Scenario: A co-owner changes the tool set
- **GIVEN** two signed-in owners Ada and Cy of the board "a" of one page "Today"
- **WHEN** Cy turns the Common switch of the Owner column off in the Tools dialog of "Today"
- **THEN** the palette of Ada shows no Post-it tile, and the stored document hides the Common family in the Owner column of "Today"

#### Scenario: The server reads an unreadable tool set leniently
- **GIVEN** an owner A on its board "a" of one page "Today"
- **WHEN** A sends a patch that changes the tool set of "Today" with `"hidden": {"owner": ["diagram", "laser", 3], "participants": "unfix"}`
- **THEN** the patch is accepted, and the tool set relayed and stored for "Today" hides the Diagram family in its Owner column and nothing in its Participants column

#### Scenario: The server keeps the tool set of a created page for a later participant
- **GIVEN** an owner A on its board "a" shared with a guest link that shares every page
- **WHEN** A sends a patch that creates the page "Target" hiding the unFIX family in its Participants column, and a guest joins afterwards
- **THEN** the welcome of the guest holds "Target" with the unFIX family hidden in its Participants column

### Requirement: The Share dialog of a board row returns the focus to its More button

When the Share dialog opened from the More menu of a board row of the documents page closes, by its close button or by Escape, the focus SHALL return to the More button of that row (the menu item that opened it no longer exists once the menu is closed).

#### Scenario: The focus returns to More when the Share dialog closes
- **GIVEN** a signed-in owner A with a board titled "Plan" on the documents page, the Share dialog of "Plan" opened from its More menu
- **WHEN** A presses Escape
- **THEN** the dialog "Share" is closed and the focus is on More of "Plan"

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
