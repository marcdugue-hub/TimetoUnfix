# Spec Delta

## MODIFIED Requirements

### Requirement: The Cards button opens the cards dialog

The system SHALL add one button named after the cards to the Facilitation tools group of the palette, right after the Legend button and right before the Import image button (see `icon-toolbar`, `legend` and `image-import`). It is a command and not a tile: pressing it SHALL arm no tool and the button SHALL never be shown as pressed. It SHALL be an icon button with no visible word, with an accessible name and a tooltip in the language of the interface (see `i18n`), its pictogram taken from the open-license set of `assets/pictos/`, and the test id `palette-cards`. Pressing it SHALL open the cards dialog (see "The cards dialog is modal and stays open while cards are added"), SHALL end an open text edit session as any press on the palette does, and SHALL NOT change the document, the selection, the armed tool, the camera or the history. The button SHALL be reachable and operable with the keyboard. The kind of a card is a row of the table of definitions (see `shape-definitions`), not a tile: the palette keeps its 28 shape tiles.

#### Scenario: The Cards button follows the Legend button
- **WHEN** the board is opened
- **THEN** the Cards button is the item right after the Legend button in the Facilitation tools group, the Import image button is the item right after it, it shows no visible text, and the palette still shows 28 shape tiles

#### Scenario: The button opens the dialog
- **WHEN** the user presses the Cards button
- **THEN** the cards dialog is shown, the button is not pressed and no creation tool is armed

#### Scenario: The button works with the keyboard
- **WHEN** the focus is on the Cards button and the user presses Enter
- **THEN** the cards dialog is shown

#### Scenario: Opening the dialog leaves the session as it is
- **WHEN** a Crew bar is selected, a creation tool is armed and the user presses the Cards button
- **THEN** the Crew bar is still selected, the tool is still armed, the document, the camera and the history are unchanged, and the dialog is shown

#### Scenario: The button ends a text edit
- **WHEN** a Post-it is open for editing with the text "Plan" and the user presses the Cards button
- **THEN** the edit is closed, the Post-it keeps "Plan", and the dialog is shown
