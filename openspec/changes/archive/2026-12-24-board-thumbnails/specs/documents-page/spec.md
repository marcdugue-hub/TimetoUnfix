## ADDED Requirements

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

## MODIFIED Requirements

### Requirement: The documents page shows each board as a row

At a desktop width (1280 pixels), each board of My boards and Shared with me SHALL be one compact row on one line: its preview first (requirement "Each board row shows a preview of its first page"), then its title (the link that opens the board), then the date of its last change in the muted text colour, then its More button at the right end of the row, and no other button; the row SHALL be at most 56 pixels high. Each board of the Trash SHALL be one row on one line: its title, the date of its deletion, then Restore and Delete forever grouped at the right end of the row. The texts and the accessible names of the actions SHALL stay as they are; at a narrower width the actions MAY wrap below the title.

#### Scenario: A board row holds its title, its date and its actions on one line
- **GIVEN** a signed-in owner A with a board titled "Plan" and a board titled "Old" in the trash, on a window 1280 pixels wide
- **WHEN** A opens the documents page
- **THEN** the row of "Plan" shows its preview 64 by 40 pixels, "Plan", its date in the colour `#6b6b70`, then More, from left to right, all centred on the same line, the right edge of More at the right end of the row, the row at most 56 pixels high, and holds no other button; and the row of "Old" shows "Old", its date, Restore and Delete forever on one line, Delete forever at the right end of the row, and no preview; More and the actions of the row of "Old" have the background `#ffffff`, and More and Restore a 1px solid border `#8a8a8a`
