## ADDED Requirements

### Requirement: Escape clears the selection

Pressing Escape on the board SHALL clear the selection, as a click on the empty board does, in the local mode and on an online board: it is one gesture and SHALL record no undo step. Escape SHALL keep first every meaning it already has, and then SHALL NOT clear the selection: canceling a running gesture (see "Canceling a gesture"), closing a dialog, a menu, a list or a field of the page, closing the text editor of an open shape, leaving the presentation or the laser pointer, disarming an armed tool, and clearing a selected text box (see `text-box`). A press of Escape with nothing selected changes nothing.

#### Scenario: Escape clears the selection
- **WHEN** a Post-it is selected and the user presses Escape
- **THEN** no shape is selected

#### Scenario: Escape records no undo step
- **GIVEN** the user has created a Post-it from the toolbar, and it is selected
- **WHEN** the user presses Escape, then Cmd/Ctrl+Z, then Cmd/Ctrl+Shift+Z
- **THEN** no shape is selected after Escape, the Post-it is gone after the undo, and back after the redo

#### Scenario: Escape disarms an armed tool before it clears the selection
- **GIVEN** a Post-it is selected and the user has armed a Crew tool in the palette
- **WHEN** the user presses Escape, then Escape again
- **THEN** after the first Escape no tool is armed and the Post-it is still selected, and after the second no shape is selected

#### Scenario: Escape that closes the context menu keeps the selection
- **GIVEN** a Post-it is selected and its context menu is open
- **WHEN** the user presses Escape
- **THEN** the menu is closed and the Post-it is still selected

#### Scenario: Escape that closes the text editor keeps the shape selected
- **GIVEN** the text of a Post-it is open in the text editor
- **WHEN** the user presses Escape
- **THEN** the text editor is closed and the Post-it is the only selected shape
