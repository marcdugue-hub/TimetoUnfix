## ADDED Requirements

### Requirement: Undo and redo give a patch

The system SHALL hand the page, with the result of every undo and redo, the patch of what it changed (see "A recorded step gives a patch" in `board-core`): an undo gives the operations that take the step back, a redo those that do it again, each shape operation naming the page of the step, whether or not that page is current. An undo or a redo SHALL NOT put a shape that the document no longer holds after it (a shape another participant deleted stays deleted); it SHALL NOT be recorded as a step of its own.

#### Scenario: Undo of a creation gives a delete
- **WHEN** the user creates a Post-it from the palette and presses Cmd/Ctrl+Z
- **THEN** the undo gives a patch holding one operation that deletes the Post-it from the current page

#### Scenario: Redo of a creation puts the shape back at its place
- **WHEN** the user creates a Post-it over two others, presses Cmd/Ctrl+Z, then Cmd/Ctrl+Shift+Z
- **THEN** the redo gives a patch that puts the Post-it with the place 2 in the paint order

#### Scenario: Undo of a step of another page names that page
- **WHEN** the user moves a Base on the first page, switches to the second page and presses Cmd/Ctrl+Z
- **THEN** the undo gives a patch that puts the Base, at its former position, on the first page

#### Scenario: Undo of a change of a shape another participant deleted gives no put
- **WHEN** the user moves a Post-it, a remote patch deletes it, and the user presses Cmd/Ctrl+Z
- **THEN** the board does not draw the Post-it and the patch of the undo holds no operation on it

### Requirement: A remote patch is never an undo step

The system SHALL keep the undo and redo stacks of a session unchanged when a remote patch is applied: undo and redo only take back and give again the session's own steps, and they leave the shapes the remote patches created or changed where those patches put them, unless the own step changed the same shape.

#### Scenario: Undo after a remote patch takes back the own step only
- **GIVEN** two pages of the app open on the same board, the patches of each handed to the other through the test hook
- **WHEN** the user of the first page creates a Base, the user of the second creates a Post-it, and the user of the first presses Cmd/Ctrl+Z
- **THEN** both pages draw the Post-it and neither draws the Base, and Cmd/Ctrl+Shift+Z on the first page draws the Base again on both pages

#### Scenario: A remote patch keeps the redo stack
- **WHEN** the user creates a Post-it, presses Cmd/Ctrl+Z, a remote patch puts another Post-it, and the user presses Cmd/Ctrl+Shift+Z
- **THEN** the board draws both Post-its
