# presence Specification

## Purpose

What the participants of an online board see of each other during a live workshop: named cursors, a light lock on the elements someone has selected, and the list of who is present. Presence is ephemeral: it is never stored, never numbered and never undone.

## Requirements

### Requirement: Each participant's pointer is shown with their name and colour

On an online board, the page of each participant SHALL draw the pointer of every other participant that is over the board on the same page as itself: an arrow in that participant's colour with a label holding its name, at the board position of its pointer, at a constant size on the screen whatever the zoom. A pointer SHALL disappear when its participant moves it out of the board, switches to another page, or leaves the board. The server SHALL give each participant of a board one of eight colours when it joins: the first colour no other participant of the board holds, and when all eight are held, the colour of rank (number of participants joined before it) modulo eight; the participant keeps it until it leaves. The name is the display name of a signed-in owner, the name a guest gave, and otherwise the fallback name of the role (see "A participant sees who is present").

#### Scenario: A participant sees the pointer of another
- **GIVEN** a signed-in owner named "Ada" and a guest named "Bob" on the same page of an online board holding one Post-it
- **WHEN** Ada moves her pointer over the centre of the Post-it
- **THEN** within one second Bob's page shows a pointer labelled "Ada" over the centre of the Post-it

#### Scenario: A pointer on another page is not shown
- **GIVEN** Ada and Bob on the first page of an online board of two pages, and Bob's page shows the pointer of Ada
- **WHEN** Ada switches to the second page and moves her pointer over the board
- **THEN** within one second Bob's page shows no pointer labelled "Ada"

#### Scenario: A pointer that leaves the board disappears
- **GIVEN** Bob's page shows the pointer of Ada
- **WHEN** Ada moves her pointer out of the board, onto the top bar
- **THEN** within one second Bob's page shows no pointer labelled "Ada"

#### Scenario: A participant who leaves takes its pointer away
- **GIVEN** Bob's page shows the pointer of Ada
- **WHEN** Ada closes her page
- **THEN** within two seconds Bob's page shows no pointer labelled "Ada"

#### Scenario: Two participants have two colours
- **GIVEN** a signed-in owner named "Ada", a guest named "Bob" and a guest named "Cleo" on the same page of an online board
- **WHEN** Ada and Bob move their pointers over the board
- **THEN** Cleo's page shows the pointers of Ada and Bob in two different colours, and the avatar of each in the list of participants has the colour of its pointer

### Requirement: Pointer positions are throttled and never stored

A page SHALL send the position of its pointer at most once per cursor interval, the last position of the interval winning; the interval is `cursor_interval_ms` of the server's configuration, given to the page when it joins. The server SHALL relay at most one position per participant and cursor interval and drop the others without an error; a position is relayed to the participants who see its page only. A position, a selection and the list of participants SHALL NOT be numbered, applied to the document, written to the store, counted as a change to snapshot, kept in any history, nor written to the log.

#### Scenario: The server relays one position per interval
- **GIVEN** a server whose cursor interval is 1000 ms, and two participants on board "a"
- **WHEN** the first sends ten positions at once
- **THEN** the second receives exactly one position, the first receives no error and stays connected

#### Scenario: A position is relayed only to the participants who see its page
- **GIVEN** a server with a guest link sharing only page "p1" of board "a", the owner on "a" and a guest of the link
- **WHEN** the owner sends a position on page "p2", then, one interval later, a position on page "p1"
- **THEN** the guest receives exactly one position, the one on page "p1"

#### Scenario: Presence is never stored
- **GIVEN** a participant on board "a" whose welcome gave the sequence number 3
- **WHEN** it sends positions and selections for ten seconds, then a second participant joins
- **THEN** the welcome of the second gives the sequence number 3, the stored document of "a" is unchanged, and no log line holds a position or a name

### Requirement: A participant sees who is present

The top bar of an online board SHALL list the participants of the board as round avatars holding their initials, on the background of their colour: the participant itself first, then the others in the order they joined. Each avatar SHALL be named by the participant's name, followed by " (you)" for the participant itself. The initials are the first letters of the first two words of the name, else the first two letters of a one-word name, in capitals. A participant without a name SHALL be listed under the name of its role: "Owner", "Guest" or "Reader". Beyond eight participants, the list SHALL show the first seven and an avatar "+N" naming the number of the others. A participant SHALL join the list when it joins and leave it when it leaves. A page that is not online SHALL show no list. The list SHALL end the top bar at its right edge, directly right of the Display group (see `icon-toolbar`). The own avatar of a signed-in owner SHALL be a button named "Account: <display name>" (spec `i18n`, "The account menu is named in both languages") that opens the account menu (see `owner-auth`, "The account menu opens from the owner's own avatar"); every other avatar, and the own avatar of a guest or a reader, SHALL do nothing on a press, as before.

#### Scenario: The top bar lists the present participants
- **GIVEN** a signed-in owner named "Ada Lovelace" on her online board
- **WHEN** a guest named "Bob" joins by the guest link
- **THEN** Ada's top bar shows the avatars "AL" named "Ada Lovelace (you)" and "BO" named "Bob", in that order, and Bob's top bar shows "BO" named "Bob (you)" then "AL" named "Ada Lovelace"

#### Scenario: A participant who leaves leaves the list
- **GIVEN** Ada and Bob listed on both pages
- **WHEN** Bob closes his page
- **THEN** within two seconds Ada's top bar shows her own avatar only

#### Scenario: A reader is listed under its role
- **GIVEN** a signed-in owner on her online board
- **WHEN** a visitor opens the reader link
- **THEN** the owner's top bar shows an avatar named "Reader"

#### Scenario: Beyond eight participants the list counts the others
- **GIVEN** a signed-in owner on her online board
- **WHEN** eight guests named "G1" to "G8" join by the guest link
- **THEN** the owner's top bar shows seven avatars, her own first, then an avatar "+2" named "2 more participants"

#### Scenario: A local document shows no list
- **WHEN** the page is opened without an online board address
- **THEN** the top bar shows no list of participants

#### Scenario: Another participant's avatar does nothing on a press
- **GIVEN** a signed-in owner "Ada" and a guest "Bob" on the same online board
- **WHEN** Ada presses Bob's avatar, and Bob presses each avatar of his list
- **THEN** no menu opens on either page, Bob's avatar in Ada's list holds no button, and Bob's list holds no button

### Requirement: A selected element is held by its selector

On an online board, every element a participant selects SHALL be held by it, unless another participant already holds it: the first selection wins, and the later selector's page drops the element from its selection. The page of every other participant SHALL draw over a held element a small lock with the holder's name, in the holder's colour, named "Selected by <name>"; it is not the owner's padlock of `shape-lock` and is never saved in the document. On the other pages a held element SHALL NOT be selectable (a click selects nothing, a marquee and Select all leave it out), and no gesture, command, undo or redo SHALL change it there: such a step changes nothing on the board and sends nothing. The server SHALL refuse a patch that puts, deletes, reorders, groups or ungroups an element held by another participant, with the error `held` followed by the board (spec `live-sync`). A hold SHALL end when its holder deselects the element (a click on the empty board or Escape, see `board-interaction`), leaves the board, or sends no message for `selection_hold_seconds`; the holder's page then drops it from its selection. A reader holds nothing, and a guest holds only elements of its shared pages.

#### Scenario: Another participant's selection shows a lock with their name
- **GIVEN** Ada and Bob on the same page of an online board holding one Post-it
- **WHEN** Ada selects the Post-it
- **THEN** within one second Bob's page shows over the Post-it a lock named "Selected by Ada", and the document of each page holds the Post-it unlocked

#### Scenario: Another participant cannot move a held element
- **GIVEN** Ada has selected the Post-it and Bob's page shows the lock
- **WHEN** Bob drags the Post-it 200 pixels to the right
- **THEN** the Post-it stays at its position on both pages, and Bob's page has nothing selected

#### Scenario: Another participant cannot delete a held element
- **GIVEN** Ada has selected one of two Post-its and Bob's page shows the lock
- **WHEN** Bob presses Select all then Delete
- **THEN** both pages hold the Post-it Ada selected and not the other one

#### Scenario: Undo does not change a held element
- **GIVEN** Bob has moved a Post-it 200 pixels to the right, then Ada has selected it
- **WHEN** Bob presses Cmd/Ctrl+Z
- **THEN** the Post-it stays where Bob moved it on both pages; and once Ada deselected it (a click on the empty board), Bob's Cmd/Ctrl+Z moves it back on both pages

#### Scenario: An Apply of the document colours that would recolour a held element changes nothing
- **GIVEN** Ada has selected a Turf whose disc follows a document colour, and Bob's page shows the lock
- **WHEN** Bob changes that document colour in the Properties dialog and applies
- **THEN** the Turf and the document colours stay as they were, and Bob's page records no step

#### Scenario: Deselecting releases the element
- **GIVEN** Ada has selected the Post-it and Bob's page shows the lock
- **WHEN** Ada deselects the Post-it (a click on the empty board) and Bob drags the Post-it 200 pixels to the right
- **THEN** the lock is gone from Bob's page and the Post-it has moved on both pages

#### Scenario: Escape releases the element
- **GIVEN** Ada has selected the Post-it and Bob's page shows the lock
- **WHEN** Ada presses Escape and Bob drags the Post-it 200 pixels to the right
- **THEN** the lock is gone from Bob's page, Ada's page has nothing selected, and the Post-it has moved on both pages

#### Scenario: A participant who leaves releases its elements
- **GIVEN** Ada has selected the Post-it and Bob's page shows the lock
- **WHEN** Ada closes her page
- **THEN** within two seconds the lock is gone from Bob's page and Bob can drag the Post-it

#### Scenario: The first selection wins
- **GIVEN** two participants on board "a" holding the shape "s1"
- **WHEN** the first selects "s1", then the second selects "s1"
- **THEN** the list of participants the server sends gives "s1" to the first, and nothing to the second

#### Scenario: The server refuses a change of a held element
- **GIVEN** two participants on board "a" and the first holding the shape "s1"
- **WHEN** the second sends a patch that moves "s1"
- **THEN** the second receives the error `held` and the board, and no participant receives a numbered patch

#### Scenario: A held element is released after the timeout
- **GIVEN** a server whose hold delay is one second, and a participant holding "s1" on board "a"
- **WHEN** the participant sends nothing for two seconds
- **THEN** the list of participants the server sends gives it nothing, and another participant's patch that moves "s1" is numbered

#### Scenario: A guest's holds on a page its link no longer shares are released
- **GIVEN** a guest of a link sharing page "p1" of board "a" holds the shape "s1" of "p1"
- **WHEN** the owner changes the link to share only page "p2"
- **THEN** the list of participants the owner receives gives the guest nothing held, and the owner's patch that moves "s1" is numbered

#### Scenario: A reader holds nothing
- **GIVEN** a reader and an owner on board "a" holding the shape "s1"
- **WHEN** the reader selects "s1"
- **THEN** the list of participants the server sends gives the reader nothing, and the owner's patch that moves "s1" is numbered

### Requirement: The server checks every presence message

The server SHALL take the identity, name, role and colour of a presence message from the connection it came on, never from the message. It SHALL drop silently, changing nothing, a position or a selection on a page that is not in the document or not in the sender's view, a position that is not a finite number, and a selection whose number is not greater than the last one it took from that participant. Every presence message SHALL take a token of the connection's rate (`max_messages_per_second`), and one beyond it SHALL be dropped silently. The list of participants a participant receives SHALL give the page and the held elements of the others only on pages it sees.

#### Scenario: A participant cannot speak for another
- **GIVEN** two participants on board "a"
- **WHEN** the first sends a position that names the second as its sender and a colour of its own choice
- **THEN** the second receives the position from the first, and the list of participants keeps the colours the server gave

#### Scenario: A guest cannot hold an element of a page it cannot see
- **GIVEN** a server with a guest link sharing only page "p1" of board "a", the shape "s2" on page "p2", the owner and a guest of the link
- **WHEN** the guest selects "s2" on page "p2"
- **THEN** the list of participants the server sends gives the guest nothing, and the owner's patch that moves "s2" is numbered

#### Scenario: A guest sees no hold on a page it cannot see
- **GIVEN** a server with a guest link sharing only page "p1" of board "a", the shape "s2" on page "p2", the owner and a guest of the link
- **WHEN** the owner selects "s2"
- **THEN** the list of participants the guest receives gives the owner no held element and no page

#### Scenario: Presence floods are dropped
- **GIVEN** a server whose rate is 5 messages a second and whose cursor interval is 1000 ms, and two participants on board "a"
- **WHEN** the first sends one hundred positions at once
- **THEN** the second receives exactly one position, the first receives no error and stays connected, and a patch it sends one second later is numbered

#### Scenario: A selection of more ids than a document holds is dropped
- **GIVEN** a server whose `max_shapes_per_document` is 2, and two participants on board "a" holding the shape "s1"
- **WHEN** the first selects "s1" and two unknown ids
- **THEN** the first holds nothing, and the second's patch that moves "s1" is numbered

#### Scenario: A selection that changes nothing sends no list
- **GIVEN** two participants on board "a", the first holding "s1" by its selection
- **WHEN** the first sends the same selection again with a greater number
- **THEN** the second receives no new list of participants

### Requirement: Presence is not an undo step

Selecting, deselecting and moving the pointer SHALL record no step, on an online board as on a local one: Cmd/Ctrl+Z after them SHALL undo the gesture made before them.

#### Scenario: Undo after selecting undoes the gesture before
- **GIVEN** Ada and Bob on an online board, Ada has created a Post-it from the toolbar, then selected and deselected an existing Post-it and moved her pointer
- **WHEN** Ada presses Cmd/Ctrl+Z then Cmd/Ctrl+Shift+Z
- **THEN** the created Post-it is gone on both pages after the undo, and back on both pages after the redo

### Requirement: The presence limits come from the configuration file

The server's configuration file (spec `sync-server`, "Every limit comes from the configuration file") SHALL hold the cursor interval `cursor_interval_ms` (default 50) and the hold delay `selection_hold_seconds` (default 60); a field left out takes its default, and the example configuration file lists both.

#### Scenario: The presence limits take their defaults
- **WHEN** the server reads a configuration file that sets no presence field
- **THEN** the cursor interval is 50 ms and the hold delay 60 seconds, and the welcome of a participant gives the cursor interval 50

### Requirement: Presence does not redraw the board page

On an online board, a received pointer position and a camera step that keeps the zoom SHALL NOT render the board page again: the pointers of the others and the locks over held elements SHALL follow the positions and the camera on their own, at most once per frame. The board page SHALL render again only when the participants, their names, colours or holds change. What a participant sees, sends and receives SHALL be unchanged.

#### Scenario: A received pointer does not render the board page
- **GIVEN** a signed-in owner named "Ada" and a guest named "Bob" on the same page of an online board holding one Post-it, and Bob's page shows the pointer of Ada
- **WHEN** Ada moves her pointer over the board in 20 steps for two seconds and ends over the centre of the Post-it
- **THEN** Bob's page shows the pointer labelled "Ada" over the centre of the Post-it, and Bob's board page was not rendered again between the first step and the pointer reaching the Post-it

#### Scenario: A camera step online does not render the board page
- **GIVEN** Ada has selected the Post-it, her pointer is over the board, and Bob's page shows her pointer and the lock "Selected by Ada"
- **WHEN** Bob pans his board with 20 wheel steps
- **THEN** Bob's board page was not rendered again during the pan, and once the camera rests the pointer of Ada and the lock "Selected by Ada" are at the board positions they had before the pan, moved on the screen by the pan

#### Scenario: A change of the participants still renders the board page
- **GIVEN** Ada and Bob on the same page of an online board
- **WHEN** a guest named "Cleo" joins by the guest link, then Ada selects the Post-it
- **THEN** Bob's top bar lists "Cleo" and Bob's page shows the lock "Selected by Ada", each within one second
