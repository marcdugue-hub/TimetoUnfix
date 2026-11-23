## ADDED Requirements

### Requirement: Choosing and changing document colors are undo steps

The system SHALL record one undo step for each choice of a swatch of the Document colors row of a picker (see `shape-toolbar`), whatever the number of selected shapes it colors, with undo giving every shape the color and the reference it had before the choice, or their absence, and redo those after it; choosing the slot that every shape already references SHALL add no step and SHALL NOT clear the redo stack. The system SHALL record one undo step for each Apply of the Properties dialog that changes the document colors (see "Applying the document colors is one undo step that recolors the elements" in `document-properties`): the step holds the six slots before and after the Apply and every shape of every page whose color or reference the Apply changed, so that one undo gives back the slots and those shapes together and one redo gives them back after the Apply. That step belongs to no page: its undo and its redo SHALL NOT switch the current page, the selection and the camera of each page staying as they are. The title, the author, the description, the language and the frame ratio written by the same Apply SHALL stay outside the history (see "Selection, camera and settings are not undo steps"). Opening the dialog, editing its fields, an invalid hex, Cancel, Escape and opening or closing a picker SHALL NOT be undo steps. Both steps SHALL mark the document modified by the history marker, as any step does (see "The document knows whether it has changed since it was saved").

#### Scenario: Undo and redo of a document color choice
- **WHEN** slot 2 holds `#336699`, the user gives a Post-it the text color `doc-color-2`, presses undo once and then redo once
- **THEN** the undo draws the Post-it `#1f1f1f` with no reference, and the redo draws it `#336699` with its reference to slot 2

#### Scenario: Undo of an Apply restores slots and elements together
- **WHEN** slot 2 holds `#336699`, a rectangle's stroke references it, the user sets slot 2 to `#aa3300` and presses Apply, presses undo once and then redo once
- **THEN** the undo gives slot 2 `#336699` and the rectangle the stroke `#336699`, and the redo gives both `#aa3300`, the history holding one step for the Apply

#### Scenario: Undo of an Apply does not switch page
- **WHEN** slot 2 is referenced by a shape on the first page, the user switches to the second page, sets slot 2 to `#aa3300`, presses Apply and presses undo once
- **THEN** the second page is still current and the shape of the first page holds the former hex of slot 2 again

#### Scenario: The document color controls add no step
- **WHEN** the user draws a rectangle, opens the Properties dialog, types an invalid hex in slot 1, presses Escape, opens a picker of the rectangle and closes it with Escape, and presses undo once
- **THEN** the rectangle is gone: the undo reverted its drawing, the dialog and the picker having added no step
