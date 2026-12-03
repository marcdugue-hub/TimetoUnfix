## ADDED Requirements

### Requirement: A recorded step gives a patch

The system SHALL hand the page, with the result of every input that recorded a step of the history, a patch: the list of the operations that turn the document before the step into the document after it, one per shape, group or page that changed, each shape operation naming the page it belongs to and holding the whole shape after the change (a created shape also holds its place in the paint order), plus the author seed of the session and the base version, the sequence number of the last remote patch the session applied (0 when none). An input that recorded no step SHALL give no patch, a pointer move during a gesture included. A change of the document-level state that is not an undo step (a rule or the grid switched, the document properties or the language set) SHALL give a patch too, with the whole state after the change, and still no step. A change no step records and that is no document-level state (the growth of the texts the page measured after an open, the camera, the selection, the current page, the Export choices) SHALL give no patch.

#### Scenario: A drag gives one patch with the shape after
- **GIVEN** a page whose session has the author seed `ab` and a board holding one Post-it
- **WHEN** the user drags the Post-it 200 pixels to the right
- **THEN** no input before the release gives a patch, and the release gives one patch of author `ab`, base version 0, holding one operation that puts the Post-it, with its new position, on the current page

#### Scenario: A canceled drag gives no patch
- **WHEN** the user drags a Post-it and presses Escape before releasing
- **THEN** no input of the gesture gives a patch

#### Scenario: A created shape carries its place in the paint order
- **GIVEN** a board holding two Post-its
- **WHEN** the user creates a third Post-it from the palette
- **THEN** the patch puts the new Post-it with the place 2 in the paint order of the current page

#### Scenario: Moving a Base gives the Base and its members
- **GIVEN** a Base holding a Crew bar
- **WHEN** the user drags the Base
- **THEN** the patch puts the Base and the Crew bar, each with its new position, and nothing else

#### Scenario: A setting gives a patch and no step
- **WHEN** the user switches the grid on from the behavior menu
- **THEN** the input gives a patch holding the settings of the document with the grid on, and undo is not available

#### Scenario: Switching the page gives no patch
- **WHEN** a document has two pages and the user switches to the second
- **THEN** the input gives no patch

### Requirement: A patch has a versioned wire format

The system SHALL write a patch as a JSON object with the members `v` (the version of the format, 1), `author` (the author seed, left out when the session has none), `base` (the base version) and `ops`, each operation a JSON object whose `op` member names it, its other members in camelCase. The operations of version 1 are `put`, `delete` and `order` (a shape of a page), `group` and `ungroup` (a group of a page), `pageCreate` (a page with its shapes and groups), `pageDelete`, `pageRename`, `pageMove` and `pageBackground` (a page), `slides`, `documentColors`, `settings` and `properties` (the document). A patch read back from its JSON SHALL equal the patch written. The core SHALL ignore, changing nothing, a remote patch of another version.

#### Scenario: A patch written and read back is the same patch
- **WHEN** the patch of a session that creates a Post-it, groups two shapes, creates a page and sets the document colours is written to JSON and read back
- **THEN** the patch read equals the patch written, its `v` is 1 and each operation has its `op` member

#### Scenario: A patch of another version is ignored
- **WHEN** a remote patch of version 2 that puts a Post-it is applied
- **THEN** the board does not change and the input gives no patch

### Requirement: A remote patch applies without history

The system SHALL apply a remote patch, with the sequence number the server gave it, as written: each operation on the page it names, the current page or a parked one, with no rule applied again (no non-overlap, no membership recomputed), no history entry and no patch of its own. A `put` of a shape the page does not hold SHALL add it at its place in the paint order, or on top without one; a `put` of a shape it holds SHALL replace it where it is. A deleted shape SHALL leave the selection. An operation on a page or a shape the document does not hold, other than a `put`, SHALL change nothing. The result SHALL be the usual result of an input, so that the page redraws what changed on the current page only. The session SHALL then take the sequence number of the patch as its base version.

#### Scenario: A remote move is drawn on the other page
- **GIVEN** two pages of the app open on the same board holding one Post-it, the patches of the first handed to the second through the test hook
- **WHEN** the user of the first page drags the Post-it 200 pixels to the right
- **THEN** the second page draws the Post-it at its new position, and undo is not available on the second page

#### Scenario: A remote change of a parked page is drawn when the page is entered
- **GIVEN** a document of two pages, the first current
- **WHEN** a remote patch puts a Post-it on the second page, and the user then switches to the second page
- **THEN** the first page draws no new shape, and the second page draws the Post-it

#### Scenario: A remote patch applies no rule
- **GIVEN** a board holding two Bases apart, with the non-overlap rule on
- **WHEN** a remote patch puts the second Base over the first
- **THEN** the two Bases overlap as the patch wrote them

#### Scenario: A remote delete leaves the selection
- **GIVEN** a board holding two selected Post-its
- **WHEN** a remote patch deletes one of them
- **THEN** the board draws the other Post-it alone, still selected

#### Scenario: The next own patch carries the base version
- **WHEN** a remote patch numbered 7 is applied and the user then creates a Post-it
- **THEN** the patch of the creation has the base version 7

### Requirement: A remote change of a shape under a gesture waits for its end

The system SHALL keep aside, while a gesture is in progress or a shape is open for editing, the remote operations on the shapes that gesture holds (the selection, the shape open for editing, and every shape the gesture has changed so far) and a remote delete of the current page, and SHALL apply the remote operations on the other shapes at once. At the end of the gesture, an operation kept aside SHALL be dropped when the step of the gesture changed that shape (the own step comes later in the server's order and is the last writer), and applied otherwise (a canceled gesture, or a shape the step did not change).

#### Scenario: My drag is the last writer
- **GIVEN** a board holding one Post-it that the user is dragging
- **WHEN** a remote patch moves the same Post-it elsewhere, and the user then releases
- **THEN** the Post-it is where the user released it, and the patch of the drag puts it there

#### Scenario: A remote change wins at the end of a canceled drag
- **GIVEN** a board holding one Post-it that the user is dragging
- **WHEN** a remote patch moves the same Post-it to another place, and the user then presses Escape
- **THEN** the Post-it is at the place the remote patch gave it

#### Scenario: A remote change of another shape applies during my drag
- **GIVEN** a board holding two Post-its, the user dragging the first
- **WHEN** a remote patch moves the second
- **THEN** the board draws the second at its new place before the user releases the first

#### Scenario: A remote change of the text being edited waits for the end of the edit
- **GIVEN** a Post-it open for editing
- **WHEN** a remote patch changes its fill, and the user then closes the editor without changing the text
- **THEN** the fill does not change while the editor is open, and the Post-it has the remote fill once it is closed

### Requirement: The patches of a session rebuild its document

The system SHALL guarantee that applying, in order, the patches a session produced to a copy of its starting document gives the same content as the session's own document: the same pages in the same order, with their names, backgrounds, shapes in paint order and groups, the same slides, document colours, settings and properties. The counter of ids, the current page, the camera, the selection, the Export choices and the assets are not content. This SHALL hold for every parity fixture, natively and in Chromium.

#### Scenario: Each parity session rebuilds its document natively
- **WHEN** the inputs of each parity fixture are replayed by the core test runner and the patches they gave are applied to a second editor seeded with the same starting document
- **THEN** the content of the two documents is equal, for every fixture

#### Scenario: Each parity session rebuilds its document in Chromium
- **WHEN** the inputs of each parity fixture are replayed in a page and the patches they gave are applied, through the test hook, to the same starting document seeded again
- **THEN** the content of the document is the content the replay ended with, for every fixture
