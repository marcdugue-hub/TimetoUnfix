# online-client Specification

## Purpose

The page of an online board as a deliverable (decision 0101): it survives network drops and server restarts by turning read-only, reconnecting and resynchronising, it follows the roles of the participants for export, and it runs under the content security policy of the server that serves it.

## Requirements

### Requirement: A lost connection makes the board read-only

A page joined to an online board SHALL, as soon as its connection to the server is lost, show a banner "Reconnecting…" over the board and turn the board read-only: a gesture SHALL change nothing in the document, send nothing and leave no undo step, while the camera, the selection and the page switcher keep working. The banner SHALL stay until the page has joined the board again.

#### Scenario: The banner shows when the connection is lost
- **GIVEN** a participant on an online board
- **WHEN** its connection to the server is lost
- **THEN** within one second its page shows the banner "Reconnecting…"

#### Scenario: A gesture while reconnecting changes nothing
- **GIVEN** two participants on the same online board holding one post-it, and the connection of the second lost
- **WHEN** the second creates a post-it from the toolbar and drags the existing post-it 200 pixels to the right
- **THEN** the second page still holds only the existing post-it, at its former position, and the first page receives nothing

### Requirement: The page reconnects and resynchronises

A page whose connection is lost SHALL try to join the board again on its own, after a delay that starts at half a second and doubles at each failed attempt up to ten seconds, a restarted server included. Once joined, it SHALL show the board as the server holds it (a fresh snapshot), hide the banner, make the board editable again, and keep the page it showed, when the board still holds it, with the same camera.

#### Scenario: The page shows the changes made while it was away
- **GIVEN** two participants on the same online board, and the connection of the second lost
- **WHEN** the first creates a post-it from the toolbar, then the connection of the second comes back
- **THEN** the banner of the second page disappears and the second page shows the post-it at the same position as the first

#### Scenario: The board is editable again after the reconnection
- **GIVEN** two participants on the same online board, and the second has lost its connection and joined again
- **WHEN** the second creates a Base from the toolbar
- **THEN** the first page shows the Base with the same id, position and size

#### Scenario: The page keeps its view after the reconnection
- **GIVEN** a participant on an online board of two pages, showing the second page at a zoom of 200%
- **WHEN** its connection is lost and comes back
- **THEN** its page shows the second page at a zoom of 200%

#### Scenario: The page retries until the server answers
- **GIVEN** a participant on an online board whose connection is lost, and a server that refuses its next three attempts to join
- **WHEN** the server accepts the fourth attempt
- **THEN** the page has joined the board, each attempt came after a longer delay than the one before, and the banner is gone

### Requirement: Guests and readers cannot export

A page joined to an online board as a guest or as a reader SHALL NOT export the board: the Export button SHALL be disabled and the Export shortcut SHALL open no dialog. A page joined as the owner, and a page that is not online, SHALL export as before (spec `export`).

#### Scenario: A guest cannot export
- **GIVEN** an owner page and a guest page on the same online board, the owner has created a post-it
- **WHEN** the guest page shows the post-it and its user presses the Export shortcut
- **THEN** the Export button of the guest page is disabled and no Export dialog opens

#### Scenario: A reader cannot export
- **GIVEN** an owner page and a reader page on the same online board, the owner has created a post-it
- **WHEN** the reader page shows the post-it and its user presses the Export shortcut
- **THEN** the Export button of the reader page is disabled and no Export dialog opens

### Requirement: The online page runs under the content security policy of the server

The built web page, served by the server of the online mode with its content security policy (spec `sync-server`, "The server sends a content security policy with the web page"), SHALL join a board given by its bare name on the server's own address and SHALL work under that policy, with no inline script and no violation of the policy reported.

#### Scenario: The served page works under the policy
- **GIVEN** the built web page served by the server with its content security policy
- **WHEN** a participant opens the page of a board by its name on the server's address, creates a post-it from the toolbar and exports the page as PNG
- **THEN** the response of the page carries the policy, the page joined the board, it shows the post-it, the PNG file is downloaded, and the page reported no violation of the policy

### Requirement: The page fetches the pictures of the board from the server

A page joined to an online board SHALL, for every asset its board names and it does not hold (in a welcome or a patch of another participant), fetch the picture from the server once, take it in through the local pipeline of `image-import`, and keep it only when its SHA-256 is the asset's id. Until then, or when it fails, the image SHALL show the placeholder of a missing asset.

#### Scenario: A participant who joins later sees the images
- **GIVEN** an owner on an online board who imported a PNG and a JPEG
- **WHEN** a guest joins the board
- **THEN** the guest's page shows both images with their pictures loaded without an error

#### Scenario: A picture altered on the way is not shown
- **GIVEN** an owner on an online board who imported a PNG, and a second participant whose answers from the media address are replaced by the bytes of another PNG
- **WHEN** the second participant joins the board
- **THEN** its page shows the placeholder of a missing asset for the image, and holds no asset of the other PNG

#### Scenario: A picture is fetched once
- **GIVEN** two owners on the same online board
- **WHEN** the first imports a PNG and then duplicates its image twice
- **THEN** the second page shows three images with their pictures and requested the media address of that asset once

#### Scenario: The images come back after a reconnection
- **GIVEN** two participants on the same online board, the connection of the second lost
- **WHEN** the first imports a PNG, then the connection of the second comes back
- **THEN** the second page shows the image with its picture loaded without an error

### Requirement: The served page shares images under the content security policy

The built web page served by the server with its policy (spec `sync-server`) SHALL send and fetch pictures on the server's own address with no violation of the policy reported.

#### Scenario: The served page shares an image under the policy
- **GIVEN** two participants on the built web page served by the server, on the same board
- **WHEN** the first imports a PNG with the Import image button
- **THEN** the second page shows the image with its picture loaded without an error, and neither page reported a violation of the policy

### Requirement: A reader's board is read-only

A page joined to an online board as a reader SHALL turn the board read-only for as long as it is joined, without the banner of a lost connection: a gesture SHALL change nothing in the document, send nothing and leave no undo step, while the camera, the selection and the page list keep working.

#### Scenario: A reader's gesture changes nothing
- **GIVEN** a signed-in owner on its board holding one Post-it, and a visitor who opened its reader link
- **WHEN** the reader page creates a Post-it from the toolbar and drags the existing Post-it 200 pixels to the right
- **THEN** the reader page still holds only the existing Post-it at its former position, it shows no "Reconnecting…" banner, and the owner page receives nothing

#### Scenario: A reader still follows the changes of the owner
- **GIVEN** a signed-in owner on its board, and a visitor who opened its reader link
- **WHEN** the owner creates a Post-it from the toolbar
- **THEN** the reader page shows the Post-it at the same position

### Requirement: The presence comes back after a reconnection

A page whose connection is lost SHALL hide the pointers and the locks of the other participants and keep its list of participants until it has joined again; once joined, it SHALL show the participants, pointers and locks as the server holds them. The server SHALL release the holds of a participant whose connection is lost (spec `presence`), so a page joined again SHALL drop its selection on the board it receives and hold nothing until its user selects again.

#### Scenario: The participants come back after a reconnection
- **GIVEN** a signed-in owner named "Ada" and a guest named "Bob" on the same online board, and the connection of Bob lost
- **WHEN** Bob's connection comes back
- **THEN** Bob's top bar lists "Bob (you)" and "Ada" again, and Bob's page shows the pointer of Ada once she moves it over the board

#### Scenario: A lost connection hides the pointers of the others
- **GIVEN** Bob's page shows the pointer of Ada
- **WHEN** Bob's connection is lost
- **THEN** within one second Bob's page shows no pointer labelled "Ada" and still lists "Ada"

#### Scenario: A lost connection releases the holds of its page
- **GIVEN** Ada and Bob on the same online board holding one Post-it, Bob has selected the Post-it and Ada's page shows the lock "Selected by Bob"
- **WHEN** Bob's connection is lost
- **THEN** within two seconds the lock is gone from Ada's page and Ada can drag the Post-it

### Requirement: A follower who reconnects comes back to the facilitation

A page whose connection is lost while a presentation of another participant runs SHALL keep showing the last slide it received; once joined again, it SHALL show the slide the server gives, or end its presentation when the presentation ended meanwhile. A page joined again while an owner leads SHALL show the status "Following <name>" again.

#### Scenario: A follower comes back to the current slide
- **GIVEN** Ada presents the slide "A" of a sequence "A", "B", "C", and Bob follows, his connection lost
- **WHEN** Ada goes to "B", then Bob's connection comes back
- **THEN** within two seconds Bob's page shows the presentation with the slide "B" and the number "2 / 3"

#### Scenario: A follower comes back after the end of the presentation
- **GIVEN** Ada presents and Bob follows, his connection lost
- **WHEN** Ada presses Escape, then Bob's connection comes back
- **THEN** within two seconds Bob's page shows no presentation

#### Scenario: The follow status comes back after a reconnection
- **GIVEN** Ada leads and Bob's top bar shows "Following Ada", his connection lost
- **WHEN** Bob's connection comes back
- **THEN** within two seconds Bob's top bar shows "Following Ada"

### Requirement: A participant follows an online board from a phone

A page of the phone class (spec `touch-input`) SHALL join an online board by its address or by a guest or reader link as any page does, fit the width of the phone with no horizontal scroll, show the board, the pointers of the other participants (spec `presence`), the page the facilitator leads to (spec `facilitation`) and the presentation of an owner, its slide fitted to the screen of the phone, while staying view only (see "A phone is view only" in `touch-input`).

#### Scenario: A phone joins a board by its guest link
- **GIVEN** an owner on a desktop on an online board holding a Post-it
- **WHEN** a guest opens the board from a phone
- **THEN** the phone page shows the Post-it and the notice "View only on a phone", and the page is no wider than the screen of the phone

#### Scenario: A phone shows the pointers of the others
- **GIVEN** a signed-in owner "Ada" on a desktop and a guest "Bob" on a phone, on the same online board
- **WHEN** Ada moves her mouse over the board
- **THEN** Bob's page shows the pointer labelled "Ada"

#### Scenario: A phone follows the facilitator's page
- **GIVEN** Ada leads a board of the pages "Today" and "Target", both shared with the guest link, and Bob on a phone on "Today"
- **WHEN** Ada switches to "Target" in the page list
- **THEN** within one second Bob's page shows "Target"

#### Scenario: A phone follows the presentation
- **GIVEN** Ada on a desktop and Bob on a phone on the same board, the board holding a sequence of the slides "A" and "B"
- **WHEN** Ada presents from the first slide, then goes to "B"
- **THEN** within two seconds Bob's page shows the presentation with the slide "B" and the number "2 / 2", the slide lies within the screen of the phone, and Bob's page is still view only

### Requirement: The online board works the same in Firefox and Safari

The page of an online board SHALL give a guest the same board in Firefox and in Safari (WebKit) as in Chromium, the main target, on the main path of a live workshop: join by a guest link, create, move and edit a Post-it, undo and redo its own gestures, paste a text, follow the page the facilitator leads to and the presentation of an owner, and show the reconnection banner. The text of a Post-it SHALL fit and wrap as in Chromium, within the tolerance its scenario states. Every scenario of this requirement SHALL hold with every participant of the scenario in the same browser, for each of Chromium, Firefox and WebKit. The scenarios of `touch-input` that use only taps of one finger, and the scenarios of "A participant follows an online board from a phone", SHALL also hold in WebKit with the iPhone and iPad device profiles.

#### Scenario: A guest joins by its link in every browser
- **GIVEN** a signed-in owner "Ada" on its board holding a Post-it, and a guest link of the board
- **WHEN** a visitor opens the guest link and joins under the name "Bob"
- **THEN** Bob's page shows the Post-it at the same position as Ada's, and Bob's top bar lists "Bob (you)" and "Ada"

#### Scenario: A guest creates a Post-it in every browser
- **GIVEN** Ada and the guest Bob on the same online board
- **WHEN** Bob creates a Post-it from the toolbar
- **THEN** Ada's page shows the Post-it with the same id, position and size

#### Scenario: A guest moves a Post-it in every browser
- **GIVEN** Ada and the guest Bob on the same online board holding a Post-it
- **WHEN** Bob drags the Post-it 200 pixels to the right
- **THEN** Ada's page shows the Post-it 200 pixels further right, at the same position as on Bob's page

#### Scenario: Undo and Redo of a guest work in every browser
- **GIVEN** Ada and the guest Bob on the same online board, Bob has dragged a Post-it 200 pixels to the right
- **WHEN** Bob presses the Undo shortcut, then the Redo shortcut
- **THEN** after Undo both pages show the Post-it at its former position, and after Redo both show it 200 pixels further right

#### Scenario: A guest edits the text of a Post-it in every browser
- **GIVEN** Ada and the guest Bob on the same online board holding an empty Post-it
- **WHEN** Bob double-clicks the Post-it, types "Customer journey" and clicks the background
- **THEN** both pages show the Post-it with the text "Customer journey"

#### Scenario: The text of a Post-it fits and wraps as in Chromium
- **GIVEN** a Post-it of the default size holding a text of about twenty words, in the default font and then in the font "Inter", shown in the browser under test and in Chromium
- **WHEN** both pages have fitted the text
- **THEN** for each font the browser under test fits the text at a font size within 10% of Chromium's, on the same number of lines as Chromium when the two sizes are equal and at most one line apart otherwise, and no line runs outside the Post-it

#### Scenario: A guest pastes a text in every browser
- **GIVEN** Ada and the guest Bob on the same online board, nothing selected
- **WHEN** Bob pastes the plain text "Team of teams" with the paste shortcut, the pointer over the board
- **THEN** both pages show one new free Text holding "Team of teams", at the same position

#### Scenario: A guest follows the facilitator's page change in every browser
- **GIVEN** Ada leads a board of the pages "Today" and "Target", both shared with the guest link, and Bob on "Today"
- **WHEN** Ada switches to "Target" in the page list
- **THEN** within one second Bob's page shows "Target" and Bob's top bar shows "Following Ada"

#### Scenario: A guest follows the presentation in every browser
- **GIVEN** Ada and the guest Bob on the same board, the board holding a sequence of the slides "A" and "B"
- **WHEN** Ada presents from the first slide, then goes to "B"
- **THEN** within two seconds Bob's page shows the presentation with the slide "B" and the number "2 / 2"

#### Scenario: The reconnection banner shows and goes in every browser
- **GIVEN** Ada and the guest Bob on the same online board
- **WHEN** Bob's connection is lost, Ada creates a Post-it, then Bob's connection comes back
- **THEN** within one second of the loss Bob's page shows the banner "Reconnecting…", and once the connection is back the banner is gone and Bob's page shows Ada's Post-it at the same position

### Requirement: A refusal of the server reaches the page at its first connection

When the server refuses a join, its error SHALL reach the page through the connection it refuses, in Chromium, Firefox and WebKit: the server SHALL complete the closing handshake of that connection, so that the page shows the screen of the refusal (the sign-in screen of spec `owner-auth` for `sign-in-required`, the screen of spec `sharing` for a link that does not work) without opening a second connection. A connection that the server closes this way SHALL NOT be taken by the page for a lost connection.

#### Scenario: An owner without a session sees the sign-in screen at once in every browser
- **GIVEN** a server with the providers Google and Microsoft, and a fresh browser context without a session
- **WHEN** it opens, twenty times one after the other, the address of a new board without a role
- **THEN** each time the page shows the link "Sign in with Google" after exactly one connection to the board

#### Scenario: A link that does not work is explained at once in every browser
- **GIVEN** a signed-in owner's board, and a fresh browser context
- **WHEN** it opens, twenty times one after the other, a guest link of the board with a token the server never issued and joins under the name "Bob"
- **THEN** each time the page shows the screen "This link no longer works. Ask the owner of the board for a new one." after exactly one connection to the board
