# Spec Delta

## ADDED Requirements

### Requirement: Editing text and resizing are undo steps

The system SHALL record one undo step for each edit session of a shape's text that changed the shape, and one undo step for each completed resize. An edit session runs from the moment a shape is open for editing to the moment it is closed: all the typing, the formatting and the growth in height of the session are one step, whatever their number. Undo SHALL restore the text and the size from before the session, and redo SHALL restore those of after it. A session that leaves the text and the size as they were SHALL add no step and SHALL NOT clear the redo stack. Opening and closing the edit mode are not steps by themselves. While a shape is open for editing, the undo and redo shortcuts SHALL act on the typing of that session only, SHALL NOT touch the history of the document, and SHALL do nothing once the typing of the session is all undone. Creating a post-it and typing in it SHALL be two steps, the creation and the edit session.

#### Scenario: One edit session is one step
- **WHEN** the user opens a post-it, types a sentence, makes a word bold, leaves the edit mode, and presses undo once
- **THEN** the post-it has the text it had before the session

#### Scenario: Redo gives back the whole session
- **WHEN** the user edits a post-it, leaves, undoes, and redoes
- **THEN** the post-it has again the text and the formatting of the end of the session

#### Scenario: An edit session that changes nothing is not a step
- **WHEN** the user moves a post-it, opens another one, types nothing, leaves, and presses undo once
- **THEN** the move is undone

#### Scenario: An edit session that changes nothing keeps the redo stack
- **WHEN** the user moves a post-it, undoes the move, opens a post-it, types nothing and leaves, and then presses redo
- **THEN** the move is done again

#### Scenario: Undo inside the session acts on the typing
- **WHEN** the user opens a post-it holding "a", types "bc", and presses the undo shortcut once
- **THEN** the post-it shows "a" and is still open, and the history of the document has not changed

#### Scenario: Redo inside the session acts on the typing
- **WHEN** the user types "bc" in an open post-it, undoes, and presses the redo shortcut
- **THEN** the post-it shows "abc" again and the history of the document has not changed

#### Scenario: Undo with nothing left to undo in the session does nothing
- **WHEN** the user moved a post-it, opens another one, types nothing and presses the undo shortcut
- **THEN** the move is not undone, and the post-it is still open

#### Scenario: A session that is all undone adds no step
- **WHEN** the user types "bc" in an open post-it, undoes the typing with the shortcut, and leaves the edit mode
- **THEN** the history of the document has no new step

#### Scenario: Creating and typing are two steps
- **WHEN** the user creates a post-it, types "Plan", leaves the edit mode, and presses undo once, then once more
- **THEN** the first undo leaves an empty post-it and the second removes the post-it

#### Scenario: A resize is one step
- **WHEN** the user drags a handle of a post-it and presses undo once
- **THEN** the post-it has its size and position from before the drag, and redo gives back the exact size of the drag

#### Scenario: A text edit and a resize are separate steps
- **WHEN** the user types in a post-it, leaves, resizes it, and presses undo once
- **THEN** the size is back and the text is still there
