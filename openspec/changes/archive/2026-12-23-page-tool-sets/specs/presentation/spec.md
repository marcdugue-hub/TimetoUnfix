## ADDED Requirements

### Requirement: The Presentation button follows the Presentation family

The system SHALL show the Presentation button of the Display group (see "The Presentation button opens the Presentation panel") only while the tool set of the current page offers the Presentation family to the session (see "Each page has a tool set of four families in two columns" in `pages`), in addition to the rule of "Online, only an owner starts the presentation". When the family stops being offered while the Presentation panel is open — by a switch of the Tools dialog, an undo or a redo, a remote change or a switch of page — the panel SHALL close. Hiding the family SHALL NOT change the sequence of the slides or the frames, and SHALL NOT prevent playing an existing presentation: the shortcut Cmd+Enter on macOS and Ctrl+Enter elsewhere and the entries Present and Present from here of the View menu of the desktop app SHALL start it as before (see "The presentation starts from the panel, the keyboard and the menu"), and a running presentation SHALL behave as before. The Frame tile follows the same family (see `icon-toolbar`, "The palette offers the families of the tool set of the current page").

#### Scenario: Hiding Presentation hides the Presentation button
- **WHEN** the current page of a local document hides the Presentation family in its Owner column
- **THEN** the Display group shows no Presentation button and the palette shows no Frame tile

#### Scenario: Hiding Presentation closes the open panel
- **WHEN** the Presentation panel is open, and the user opens the Tools dialog of the current page, turns the Presentation switch of the Owner column off and closes the dialog
- **THEN** the Presentation panel is closed and no Presentation button is shown

#### Scenario: An existing presentation still plays with Presentation hidden
- **WHEN** the document holds the frames "A" and "B" in its sequence, the current page hides the Presentation family in its Owner column, the focus is on the board, and the user presses Cmd+Enter on macOS or Ctrl+Enter elsewhere, then the right arrow key
- **THEN** the presentation runs and shows the slide "A", then the slide "B"

#### Scenario: A frame stays selectable with Presentation hidden
- **WHEN** the current page holds the frame "A", hides the Presentation family in its Owner column, and the user clicks the border of the frame
- **THEN** the frame "A" is the only selected shape
