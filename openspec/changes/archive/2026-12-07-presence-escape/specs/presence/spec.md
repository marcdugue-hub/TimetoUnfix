## MODIFIED Requirements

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

### Requirement: The presence limits come from the configuration file

The server's configuration file (spec `sync-server`, "Every limit comes from the configuration file") SHALL hold the cursor interval `cursor_interval_ms` (default 50) and the hold delay `selection_hold_seconds` (default 60); a field left out takes its default, and the example configuration file lists both.

#### Scenario: The presence limits take their defaults
- **WHEN** the server reads a configuration file that sets no presence field
- **THEN** the cursor interval is 50 ms and the hold delay 60 seconds, and the welcome of a participant gives the cursor interval 50
