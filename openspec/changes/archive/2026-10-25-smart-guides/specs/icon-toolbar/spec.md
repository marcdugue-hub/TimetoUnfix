# Spec Delta

## MODIFIED Requirements

### Requirement: The toolbar shows icons, not text

The system SHALL show every command of the toolbar as an icon button: New, Open, Save, the Base non-overlap switch, the member resize switch, the member scaling switch (see `base-non-overlap` and `shape-resize`), the shadows switch (see `shape-shadows`), the grid switch and the snap switch (see `grid-snap`), the guides switch (see `alignment-guides`) and the language control, and every tile of the palette, the laser pointer tile included. The New button SHALL sit immediately before the Open button. The pictogram of the New button SHALL come from the open-license set of `assets/pictos/`, recorded in the table of `assets/pictos/README.md`, like the other pictograms of the interface. No button SHALL show a visible word, except that the menu of the language control lists the names of the languages in their own language. Each button SHALL have an accessible name and a tooltip in the language of the interface, which name the command or the kind, and SHALL be reachable and operable with the keyboard (Tab, then Enter or Space). The tooltip SHALL appear when the pointer rests on the button or when it has the keyboard focus. The alert for a refused file is a message, not a command, and SHALL stay written.

#### Scenario: No button shows text
- **WHEN** the board is opened
- **THEN** no button of the toolbar or of the palette contains visible text

#### Scenario: Every button has a name
- **WHEN** the board is opened in English
- **THEN** each button of the toolbar and of the palette has an accessible name, the names of the New, Open and Save buttons are "New", "Open" and "Save", and the switches have different names

#### Scenario: The names follow the language
- **WHEN** the interface is in French and the user switches to English
- **THEN** the accessible names and the tooltips of the New, Open and Save buttons, the seven switches and the language button change to English at once

#### Scenario: A tooltip shows on rest
- **WHEN** the pointer rests on the Save button
- **THEN** a tooltip with the name of the command is shown

#### Scenario: A tooltip shows on keyboard focus
- **WHEN** the user presses Tab until a palette tile has the focus
- **THEN** a tooltip with the name of that tile is shown

#### Scenario: A button works with the keyboard
- **WHEN** the focus is on a palette tile and the user presses Enter
- **THEN** that tile is pressed and its tool is armed

#### Scenario: A refused file still shows its message
- **WHEN** the user opens a file that is not a valid document
- **THEN** an alert written in the language of the interface is shown

#### Scenario: The New button comes just before Open
- **WHEN** the board is opened
- **THEN** the New button is the button immediately to the left of Open, and its name is "New" in English and "Nouveau" in French

### Requirement: The toolbar commands keep their behavior

The system SHALL keep the behavior of Open, Save, the Base non-overlap switch and the language control, and change only how they are shown, and SHALL add a second switch, for the member resize rule (`base-non-overlap`), a third switch, for the member scaling rule (`shape-resize`), a fourth switch, for the shadows (`shape-shadows`), then, after them, the grid switch and the snap switch (`grid-snap`) and then the guides switch (`alignment-guides`), next to the first four. The Save and Open buttons SHALL do what their keyboard shortcuts do (`document-file`) on each host: in the web build Save downloads a file and Open uses the browser's file chooser; in the desktop app they use the native dialogs of the shell and Save writes in place when the window has a file. The toolbar SHALL have no button for Save As. Each switch SHALL expose its state to assistive technology (`aria-checked`) and show it with the icon itself, which differs between on and off, with no word; the four rule switches, the guides switch and the two toggles SHALL have pairwise different icons and pairwise different names. The Base switch is named for the Bases ("Bases do not overlap" in English), the member switch for the resize ("Resizing stops at other Bases" in English), the member scaling switch for its rule ("Scale members with the Base" in English), the shadows switch for its rule ("Shapes cast a shadow" in English) and the guides switch for its own ("Alignment guides" in English). The language control SHALL be an icon button that opens a menu with the languages; choosing a language SHALL take effect at once, close the menu, and keep the document, the selection, the armed tool, the camera and an open text exactly as they were (`i18n`). Escape or a press outside SHALL close the menu without changing the language. The toolbar SHALL stay at the top left of the board.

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
- **THEN** the toolbar holds four rule switches with pairwise different names and pairwise different icons, all on, and pressing one leaves the other three as they were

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
- **THEN** the shape is still selected, the tool is still armed and the document is unchanged

#### Scenario: Switching the language keeps an open text open
- **WHEN** a Governance Crew is open for editing and the user chooses another language in the menu
- **THEN** the Crew is still open for editing and its text is unchanged

### Requirement: The grid and the magnet are two switches in the toolbar

The system SHALL give the grid and the magnet a switch each in the top toolbar, after the four rule switches and before the guides switch (`alignment-guides`), with the language control after it. Each switch SHALL be an icon button named for its setting in the language of the interface ("Show the grid" and "Snap to the grid" in English), SHALL show its state with its own on and off drawing and with `aria-checked`, SHALL show no word, SHALL have a tooltip, and SHALL be reachable and operable with the keyboard. The two switches SHALL be off at start, SHALL have pairwise different names and pairwise different on and off drawings, and SHALL be pairwise different from the four rule switches and from the guides switch. Pressing one SHALL change its own document setting only (see `grid-snap`), SHALL move no shape, and SHALL leave the other switches as they were.

#### Scenario: The two toggles are off at start
- **WHEN** the board is opened
- **THEN** the grid switch and the snap switch are off, each exposed as `aria-checked="false"` and drawn with its off icon

#### Scenario: The grid switch shows its state with the icon
- **WHEN** the user presses the grid switch
- **THEN** its `aria-checked` value changes and its drawing changes, and no word appears

#### Scenario: The snap switch shows its state with the icon
- **WHEN** the user presses the snap switch
- **THEN** its `aria-checked` value changes and its drawing changes, and no word appears

#### Scenario: The six switches are six different controls
- **WHEN** the board is opened
- **THEN** every switch of the toolbar is pairwise different in name and in icon from the others, the four rule switches and the guides switch are on, and the grid and snap toggles are off

#### Scenario: Pressing a toggle leaves the other switches as they were
- **WHEN** the user presses the grid switch
- **THEN** the snap switch, the guides switch and the four rule switches keep their state
