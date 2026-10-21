# Spec Delta

## MODIFIED Requirements

### Requirement: The toolbar commands keep their behavior

The system SHALL keep the behavior of Open, Save, the Base non-overlap switch and the language control, and change only how they are shown, and SHALL add a second switch, for the member resize rule (`base-non-overlap`), next to the first. The Save and Open buttons SHALL do what their keyboard shortcuts do (`document-file`) on each host: in the web build Save downloads a file and Open uses the browser's file chooser; in the desktop app they use the native dialogs of the shell and Save writes in place when the window has a file. The toolbar SHALL have no button for Save As. Each switch SHALL expose its state to assistive technology (`aria-checked`) and show it with the icon itself, which differs between on and off, with no word; the two switches SHALL have different icons and different names. The Base switch is named for the Bases ("Bases do not overlap" in English) and the member switch for the resize ("Resizing stops at other Bases" in English). The language control SHALL be an icon button that opens a menu with the languages; choosing a language SHALL take effect at once, close the menu, and keep the document, the selection, the armed tool, the camera and an open text exactly as they were (`i18n`). Escape or a press outside SHALL close the menu without changing the language. The toolbar SHALL stay at the top left of the board.

#### Scenario: Save still downloads the document
- **WHEN** in the web build the user presses the Save button
- **THEN** a `.ttufx` file with the document is offered, as before this change

#### Scenario: Open still loads a file
- **WHEN** in the web build the user presses the Open button and chooses a valid file
- **THEN** the document of the file opens in a new window

#### Scenario: Desktop: The buttons use the native dialogs
- **WHEN** in the desktop app the user presses the Save button of a window that has no file, and then the Open button, with the dialogs stubbed
- **THEN** the save dialog and the open dialog were each shown once, the document was written to the chosen path, and the opened file shows in a new window

#### Scenario: The switch shows its state with the icon
- **WHEN** the user presses the non-overlap switch
- **THEN** its `aria-checked` value changes and its drawing changes, and no word appears

#### Scenario: The switch still turns the rule off
- **WHEN** the user turns the switch off and drags a Base over another Base
- **THEN** the two Bases overlap, and the setting is stored in the document

#### Scenario: The member resize switch shows its state with the icon
- **WHEN** the user presses the member resize switch
- **THEN** its `aria-checked` value changes and its drawing changes, and no word appears

#### Scenario: The two switches are two controls
- **WHEN** the board is opened
- **THEN** the toolbar holds two switches with different names and different icons, both on, and pressing one leaves the other as it was

#### Scenario: Choosing a language
- **WHEN** the user presses the language button and chooses a language in the menu
- **THEN** the interface changes to that language at once and the menu is closed

#### Scenario: The menu names the languages
- **WHEN** the user presses the language button
- **THEN** the menu lists the languages by their own names, and the current one is marked

#### Scenario: Escape closes the menu
- **WHEN** the language menu is open and the user presses Escape
- **THEN** the menu is closed and the language has not changed

#### Scenario: Switching the language leaves the session as it is
- **WHEN** a shape is selected, a tool is armed and the user chooses another language
- **THEN** the shape is still selected, the tool is still armed and the document is unchanged

#### Scenario: Switching the language keeps an open text open
- **WHEN** a Governance Crew is open for editing and the user chooses another language in the menu
- **THEN** the Crew is still open for editing and its text is unchanged
