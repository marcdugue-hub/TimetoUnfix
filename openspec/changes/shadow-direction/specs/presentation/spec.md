## MODIFIED Requirements

### Requirement: The Presentation button opens the Presentation panel

The system SHALL show a Presentation button in the Display group of the top bar, right before the settings button (see "The top bar is split into a File group and a Display group" in `icon-toolbar`): an icon button with the presentation pictogram of `assets/pictos/`, no visible word, an accessible name and a tooltip in the language of the interface (see `i18n`), the test id `presentation-button`, `aria-expanded` (true while the panel is open, false otherwise) and `aria-controls` naming the panel. Pressing it SHALL open the Presentation panel when it is closed and SHALL close it when it is open, so that the button is a toggle that is never shown as pressed. Opening the panel SHALL close the cards dialog when it is open, and opening the cards dialog SHALL close the panel (see `unfix-cards`): the two are docked on the same edge and one of them is open at a time. A press on the button SHALL end a shape that is open for editing, as any control of the page does, and SHALL change nothing in the document, the selection, the armed tool, the camera or the history. The button SHALL be reachable and operable with the keyboard. Opening the panel SHALL put the focus on the first slide of the list, or on the close button of the panel when the sequence is empty.

#### Scenario: The button opens the panel
- **WHEN** the user presses the Presentation button
- **THEN** the Presentation panel is shown, `aria-expanded` of the button is `true`, and no tile is pressed

#### Scenario: A second press closes the panel
- **WHEN** the Presentation panel is open and the user presses the Presentation button
- **THEN** the panel is closed, `aria-expanded` of the button is `false`, and the document and the history are unchanged

#### Scenario: The Presentation button works with the keyboard
- **WHEN** the focus is on the Presentation button and the user presses Enter, and then presses Escape
- **THEN** the panel is shown after Enter with the focus inside it, and after Escape the panel is closed and the focus is on the Presentation button

#### Scenario: Opening the panel leaves the session as it is
- **WHEN** a Crew bar is selected, a creation tool is armed, and the user presses the Presentation button
- **THEN** the Crew bar is still selected, the tool is still armed, the document, the camera and the history are unchanged, and the panel is shown

#### Scenario: The panel and the cards dialog replace each other
- **WHEN** the cards dialog is open and the user presses the Presentation button, and then presses the Cards button
- **THEN** after the first press the panel is shown and the cards dialog is closed, and after the second the cards dialog is shown and the panel is closed

#### Scenario: The button ends a text edit
- **WHEN** a Post-it is open for editing with the text "Plan" and the user presses the Presentation button
- **THEN** the edit is closed, the Post-it keeps "Plan", and the panel is shown
