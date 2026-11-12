## MODIFIED Requirements

### Requirement: Page Up and Page Down change the page

The system SHALL switch to the page before the current page when the user presses Page Up, and to the page after it when the user presses Page Down, as "Switching the current page" does: not an undo step, the document not marked as changed, the view of each page kept. On the first page Page Up, and on the last page Page Down, SHALL do nothing: the keys do not wrap. The keys SHALL act only when they are pressed with no modifier: with Shift, Alt, Control or Cmd they SHALL do nothing. They SHALL act when the focus is on the board, on the page itself or on a button of the page (the top bar, the palette, the page control), and SHALL do nothing, leaving the key to its owner, while a shape is open for editing, while the focus is in a text field (the rename field, a field of a dialog, the number field of a badge), while a modal dialog of the page is open, while the focus is inside the page list, while the laser pointer is on, and while a presentation runs, where Page Up and Page Down go to the previous and the next slide (see `presentation`, "The keys and the click move through the slides"). When they act, the browser SHALL NOT scroll or do anything else with them. The keys are read by their name, not by a character, so every keyboard layout (AZERTY and QWERTY alike) gives them; on a Mac keyboard that has no Page Up and Page Down keys, the system gives them with Fn and the up and down arrows.

#### Scenario: Page Down shows the next page and Page Up the previous one
- **WHEN** a document holds three pages, the first is current and the focus is on the board, and the user presses Page Down twice and then Page Up
- **THEN** the second page, then the third page, then the second page is current, and the control shows its name each time

#### Scenario: The keys stop at the ends
- **WHEN** the first of two pages is current and the user presses Page Up, then presses Page Down twice
- **THEN** the first page is still current after Page Up, and the second page is current after both presses of Page Down

#### Scenario: Changing page with the keys is not an undo step
- **WHEN** a document of two pages was just opened and the user presses Page Down
- **THEN** the second page is current, the history holds no step, and the document is not marked as changed

#### Scenario: The keys belong to an open text
- **WHEN** a post-it of the first page is open for editing and the user presses Page Down
- **THEN** the first page is still current and the post-it is still open for editing

#### Scenario: The keys do nothing under a modal dialog
- **WHEN** the Help dialog is open and the user presses Page Down
- **THEN** the first page is still current and the dialog is still open

#### Scenario: A modifier leaves the keys alone
- **WHEN** the first of two pages is current and the user presses Shift and Page Down, then Alt and Page Down
- **THEN** the first page is still current

#### Scenario: The keys work from a button of the page
- **WHEN** the first of two pages is current, the page list is closed, the focus is on the page control and the user presses Page Down
- **THEN** the second page is current

#### Scenario: The keys belong to a presentation
- **WHEN** the first of two pages holds the frames "A" and "B", the second holds the frame "C", the presentation shows "A" with the transition cut, and the user presses Page Down
- **THEN** the presentation shows "B" and the first page is still current
