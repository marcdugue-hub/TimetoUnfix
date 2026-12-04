# live-sync Specification

## Purpose

Keeps one board in step between the participants of an online document (decision 0101, architecture A): the server orders per-shape operations and resolves conflicts last writer wins per shape, and every participant's page shows the same shapes.

## Requirements

### Requirement: The server orders the operations of a board

The server SHALL give every patch it accepts on a board (spec `board-core`, "A patch has a versioned wire format") the next sequence number of that board, starting at 1 for a new document and going on from the stored number for a stored one, and SHALL send it, with its number and the participant that sent it, to every participant of the board, the sender included, in the order of the numbers. Boards are independent: each has its own numbering and its own participants.

#### Scenario: Each operation gets the next sequence number
- **GIVEN** a board on which 3 patches were accepted
- **WHEN** a participant sends 2 patches, one after the other
- **THEN** they are numbered 4 and 5, in the order they were sent

#### Scenario: Every participant receives the operations in the same order
- **GIVEN** three participants on one board
- **WHEN** two of them send patches at the same time
- **THEN** the three participants receive every patch, each in increasing sequence order, and the three sequences are identical

#### Scenario: The sender receives its own operation back
- **GIVEN** two participants on one board
- **WHEN** the first sends a patch
- **THEN** the first receives it back with its number and its own participant id

#### Scenario: Two boards do not share their operations
- **GIVEN** one participant on a new board "a" and one on a new board "b"
- **WHEN** the participant of board "a" sends a patch
- **THEN** it is numbered 1 on board "a" and the participant of board "b" receives nothing

### Requirement: The last writer wins per shape

The server SHALL keep, for every board, the document as the accepted patches leave it, each applied in sequence order as written (spec `board-core`, "A patch applies to a document without the editor"): a `put` replaces the whole record of its shape or adds it, a `delete` removes it, whatever came before. The last writer is the patch with the highest sequence number. Operations on different shapes never affect each other.

#### Scenario: A later change of a shape replaces an earlier one
- **GIVEN** a board holding shape "s1"
- **WHEN** two participants modify "s1" one after the other
- **THEN** the board holds "s1" as the second patch wrote it

#### Scenario: Changes of different shapes are both kept
- **GIVEN** a board holding shapes "s1" and "s2"
- **WHEN** one participant modifies "s1" and another modifies "s2"
- **THEN** the board holds both modifications

#### Scenario: A delete removes the shape
- **GIVEN** a board holding shape "s1" modified by one participant
- **WHEN** another participant deletes "s1"
- **THEN** the board no longer holds "s1"

#### Scenario: A change after a delete brings the shape back
- **GIVEN** a board where shape "s1" was deleted
- **WHEN** a participant then sends a `put` of "s1"
- **THEN** the board holds "s1" as that patch wrote it

### Requirement: A participant who joins receives the board

The server SHALL send a participant who joins a board, before any patch, a participant id unique on that board, an author seed never given before on that document (4 characters, lowercase ASCII letters and digits, starting with a letter; see "New ids carry the author seed of the session" in `board-core` and "Author seeds stay unique across restarts" in `sync-server`), its role, the whole document of the board (every page with its shapes and groups, the slides, the document colours, the settings and the properties) and the sequence number of the last patch applied; the page SHALL then show exactly that document, take that number as its base version, and have no undoable step.

#### Scenario: The server sends the board to a participant who joins
- **GIVEN** a board holding two shapes after 5 patches
- **WHEN** a participant joins
- **THEN** it first receives a participant id, an author seed, its role, a document holding the two shapes and the number 5

#### Scenario: A participant who joins sees the shapes already there
- **GIVEN** a first participant who created a Base and a post-it on an online board
- **WHEN** a second participant opens the same board
- **THEN** the second page shows the Base and the post-it at the same positions as the first

#### Scenario: Two participants receive different seeds
- **GIVEN** a board with one participant
- **WHEN** a second participant joins
- **THEN** the two welcomes hold different author seeds

#### Scenario: A participant who joins sees every page
- **GIVEN** a first participant who created a second page holding a post-it on an online board
- **WHEN** a second participant opens the same board and switches to the second page
- **THEN** the second page shows the post-it

### Requirement: The changes of one participant appear for the others

A page joined to an online board SHALL send the patch of each step its own user records (undo and redo included), and SHALL apply the patches of the other participants as remote patches (spec `board-core`, "A remote patch applies without history"), without any action of its user. Its own patches sent back by the server SHALL NOT be applied again.

#### Scenario: A created shape appears on the other page
- **GIVEN** two participants on the same online board
- **WHEN** the first creates a Base from the toolbar
- **THEN** the second page shows a Base with the same id, position and size

#### Scenario: A moved shape moves on the other page
- **GIVEN** two participants on the same online board holding one post-it
- **WHEN** the first drags the post-it 200 pixels to the right
- **THEN** the second page shows the post-it at its new position once the drag has ended

#### Scenario: A deleted shape disappears from the other page
- **GIVEN** two participants on the same online board holding one post-it
- **WHEN** the first selects the post-it and presses Delete
- **THEN** the second page no longer shows the post-it

#### Scenario: A renamed page is renamed on the other page
- **GIVEN** two participants on the same online board
- **WHEN** the first renames the page "Workshop"
- **THEN** the second page lists the page under the name "Workshop"

### Requirement: Participants never issue the same shape id

A page joined to an online board SHALL give the editor the author seed of its welcome, so that the ids of the shapes, groups and pages it creates carry that seed and two participants creating them at the same time never give two different elements the same id.

#### Scenario: Two participants create a shape at the same time
- **GIVEN** two participants on the same empty online board
- **WHEN** both create a post-it before either has received the other's
- **THEN** both pages show two post-its, with two different ids

#### Scenario: A participant's shape carries its seed
- **GIVEN** a participant on an online board
- **WHEN** it creates a Base from the toolbar
- **THEN** the id of the Base is `base-<seed>-<n>` with the author seed of its welcome, and the other participants show it under that id

### Requirement: A change in flight is not overwritten by an older one

A page SHALL drop, from a remote patch, the operations on an element (a shape, a group, a page, or a part of the document such as the settings or the slides) for which it has sent a patch that the server has not yet sent back, since its own patch comes later in the server's order and wins; the other operations of that remote patch apply. Once its own patch is back, remote operations on that element apply again.

#### Scenario: A remote change of a shape with a change in flight is ignored
- **GIVEN** a page that has sent a modification of shape "s1" not yet sent back
- **WHEN** it receives a patch that modifies "s1" and "s2" from another participant
- **THEN** the page keeps its own state of "s1" and shows "s2" as the other participant wrote it

#### Scenario: A remote change applies once the own change is back
- **GIVEN** a page whose modification of shape "s1" has been sent back by the server
- **WHEN** it receives a later modification of "s1" from another participant
- **THEN** the page shows "s1" as the other participant wrote it

#### Scenario: Two participants moving one shape end in the same state
- **GIVEN** two participants on the same online board holding one post-it
- **WHEN** both drag the post-it at the same time to different places
- **THEN** once both drags have ended, both pages show the post-it at the same position

### Requirement: A remote change is not an undoable step

A change received from another participant SHALL NOT be recorded in the history of the receiving page: Undo on that page only touches the gestures of its own user.

#### Scenario: A received shape cannot be undone by the receiver
- **GIVEN** two participants on the same online board
- **WHEN** the first creates a post-it and the second presses Cmd/Ctrl+Z
- **THEN** both pages still show the post-it

#### Scenario: Undo of an own gesture is sent to the others
- **GIVEN** two participants on the same online board, and the first has created a post-it
- **WHEN** the first presses Cmd/Ctrl+Z, then Cmd/Ctrl+Shift+Z
- **THEN** the post-it disappears from both pages, then appears again on both pages

### Requirement: The board stays local without an online address

A page opened without an online board address SHALL NOT connect to any server and SHALL behave exactly as the local editor.

#### Scenario: A page without an online address opens no connection
- **WHEN** the editor is opened without an online board address and a post-it is created
- **THEN** the page opens no WebSocket connection and the post-it is created as in the local editor

### Requirement: The server's limits come from its configuration file

The server SHALL read its listening address and every limit (largest message, participants per board, boards held, queue of messages per participant) from its configuration file, and SHALL refuse what exceeds a limit without stopping the board for the others.

#### Scenario: An oversized message is refused
- **GIVEN** a server configured with a largest message of 1024 bytes and two participants on one board
- **WHEN** one participant sends a message of 2048 bytes
- **THEN** that message is not numbered nor sent to anyone, and a following operation of the other participant is numbered and received as usual

#### Scenario: A participant beyond the limit is refused
- **GIVEN** a server configured with 2 participants per board and 2 participants on board "a"
- **WHEN** a third participant tries to join board "a"
- **THEN** the third is refused and the two others keep working

### Requirement: A refused patch gives its sender the board back

A page whose patch the server refused SHALL receive the board as the server holds it and show it in place of its own state, so that it never keeps a change nobody else sees; its history SHALL then be empty. A reader's page sends no patch at all (spec `online-client`, "A reader's board is read-only"), so the refusal is shown with a guest's change of a page that is not shared with it.

#### Scenario: A reader's post-it disappears
- **GIVEN** an owner page and a reader page on the same online board
- **WHEN** the reader creates a post-it from the toolbar
- **THEN** the reader page never shows the post-it and sends no patch, and the owner page never shows it

#### Scenario: A guest's post-it on a page not shared disappears
- **GIVEN** a server that trusts the join address, an owner page and a guest page on the same online board, the guest's address sharing no page of the board
- **WHEN** the guest creates a post-it from the toolbar
- **THEN** the guest page no longer shows the post-it once the server answered, and the owner page never shows it

### Requirement: Undo online leaves the changes of the others

A page joined to an online board SHALL apply remote patches so that Undo and Redo skip an own step another participant changed since (spec `board-core`, "A remote patch marks the own steps it overtakes").

#### Scenario: Undo skips a shape another participant moved
- **GIVEN** two participants on the same online board, the first has created a post-it and the second has then dragged it 200 pixels to the right
- **WHEN** the first presses Cmd/Ctrl+Z
- **THEN** both pages still show the post-it at the position the second gave it
