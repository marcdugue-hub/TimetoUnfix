## ADDED Requirements

### Requirement: A remote patch marks the own steps it overtakes

The system SHALL mark as overtaken, when an operation of a remote patch is applied (at once, or at the end of the gesture that held it aside, see "A remote change of a shape under a gesture waits for its end"), every own step of the undo and the redo stacks that changed what the operation changed, by these keys: a shape by its id, with a `delete` of the page of the shape counting as a change of it; a group by its id; a page by its id, any shape or group operation on it counting as a change of the page for a step that created or deleted it; and each part of the document level (the order of the slides, the document colours, the text sizes, the other settings, the properties) only when the operation changed its value. A remote operation held aside and then dropped because the own step wrote the same shape SHALL mark nothing. Marking SHALL change neither the document nor the stacks. A marked step whose only overtaken key is the order of the slides, beside shape operations, SHALL keep its shape operations and lose only its order of the slides. After a remote patch, the order of the slides the editor last committed SHALL be the order the document holds, so that the next own step records it as its `before`.

#### Scenario: A remote move of a shape of my step marks it
- **GIVEN** a board holding two Post-its, the user having dragged the first
- **WHEN** a remote patch puts the first Post-it at another place, and the user presses Cmd/Ctrl+Z
- **THEN** the first Post-it stays where the remote patch put it, the undo gives no patch, and undo is not available

#### Scenario: A remote move of another shape marks nothing
- **GIVEN** a board holding two Post-its, the user having dragged the first
- **WHEN** a remote patch puts the second Post-it at another place, and the user presses Cmd/Ctrl+Z
- **THEN** the first Post-it is back at its former place and the second stays where the remote patch put it

#### Scenario: A remote change held aside and dropped marks nothing
- **GIVEN** a board holding one Post-it that the user is dragging
- **WHEN** a remote patch moves the same Post-it elsewhere, the user releases, and presses Cmd/Ctrl+Z
- **THEN** the Post-it is back at its place from before the drag

#### Scenario: A remote setting that leaves the text sizes marks no text size step
- **GIVEN** a board where the user changed the text sizes of the document
- **WHEN** a remote patch switches the grid on, and the user presses Cmd/Ctrl+Z
- **THEN** the text sizes are back to their former values and the grid stays on

#### Scenario: A remote change of a document-level part marks the own step of that part
- **GIVEN** a board where the user set the document colours, then the text sizes, then the title of the document by a command
- **WHEN** a remote patch sets other document colours, other text sizes and another title, and the user presses Cmd/Ctrl+Z three times
- **THEN** the document colours, the text sizes and the title are the remote ones, and undo is not available

#### Scenario: The next own step records the order of the slides a remote patch left
- **GIVEN** a board holding the frames "A" and "B" in that sequence
- **WHEN** a remote patch sets the sequence to "B", "A", the user then creates a frame and presses Cmd/Ctrl+Z
- **THEN** the sequence is "B", "A"
