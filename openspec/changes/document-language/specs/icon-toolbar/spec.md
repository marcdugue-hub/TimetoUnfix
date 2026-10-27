# Spec Delta

## MODIFIED Requirements

### Requirement: The toolbar commands keep their behavior

The system SHALL keep the behavior of Open, Save, the Base non-overlap switch and the language
control, and change only how they are shown, and SHALL give the Display group a switch for the
member resize rule (`base-non-overlap`), a switch for the member scaling rule (`shape-resize`), a
switch for the shadows (`shape-shadows`), then the grid switch and the snap switch (`grid-snap`) and
then the guides switch (`alignment-guides`), in the order that "The top bar holds a File group and a
Display group" states. The Save and Open buttons SHALL do what their keyboard shortcuts do
(`document-file`) on each host: in the web build Save downloads a file and Open uses the browser's
file chooser; in the desktop app they use the native dialogs of the shell and Save writes in place
when the window has a file. The File group SHALL have no button for Save As. Each switch SHALL expose
its state to assistive technology (`aria-checked`) and show it with the icon itself, which differs
between on and off, with no word; the four rule switches, the guides switch and the two toggles SHALL
have pairwise different icons and pairwise different names. The Base switch is named for the Bases
("Bases do not overlap" in English), the member switch for the resize ("Resizing stops at other
Bases" in English), the member scaling switch for its rule ("Scale members with the Base" in
English), the shadows switch for its rule ("Shapes cast a shadow" in English) and the guides switch
for its own ("Alignment guides" in English). The language control SHALL be an icon button that opens
a menu with the languages; choosing a language SHALL take effect at once, close the menu, keep the
shapes, the settings, the selection, the armed tool, the camera and an open text exactly as they
were, and record the chosen language in the document of the window (`i18n`, `document-file`). Escape
or a press outside SHALL close the menu without changing the language. Every command of the two
groups SHALL keep its `data-testid`, and the File group SHALL sit at the top left of the board while
the Display group sits at the top right (see "The top bar holds a File group and a Display group").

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

#### Scenario: The member scaling switch shows its state with the icon
- **WHEN** the user presses the member scaling switch
- **THEN** its `aria-checked` value changes and its drawing changes, and no word appears

#### Scenario: The member scaling switch turns the rule off
- **WHEN** the user turns the member scaling switch off, then resizes a Base that holds a Crew
- **THEN** the Base takes the size asked and the Crew has not moved, and the setting is stored in the document

#### Scenario: The shadows switch shows its state with the icon
- **WHEN** the user presses the shadows switch
- **THEN** its `aria-checked` value changes and its drawing changes, and no word appears

#### Scenario: The two switches are two controls
- **WHEN** the board is opened
- **THEN** the two non-overlap switches have different names and different icons, both on, and pressing one leaves the other as it was

#### Scenario: The three switches are three controls
- **WHEN** the board is opened
- **THEN** the three rule switches (Bases do not overlap, Resizing stops at other Bases, Scale members with the Base) have pairwise different names and pairwise different icons, all on, and pressing one leaves the other two as they were

#### Scenario: The four switches are four controls
- **WHEN** the board is opened
- **THEN** the Display group holds four rule switches with pairwise different names and pairwise different icons, all on, and pressing one leaves the other three as they were

#### Scenario: The guides switch shows its state with the icon
- **WHEN** the user presses the guides switch
- **THEN** its `aria-checked` value changes and its drawing changes, and no word appears

#### Scenario: The guides switch turns the guides off
- **WHEN** the user turns the guides switch off and drags a shape to an alignment with another shape
- **THEN** the shape does not snap, no guide is drawn, and the setting is stored in the document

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
- **THEN** the shape is still selected, the tool is still armed, the shapes and the settings of the document are unchanged, and the document records the language that was chosen

#### Scenario: Switching the language keeps an open text open
- **WHEN** a Governance Crew is open for editing and the user chooses another language in the menu
- **THEN** the Crew is still open for editing and its text is unchanged
