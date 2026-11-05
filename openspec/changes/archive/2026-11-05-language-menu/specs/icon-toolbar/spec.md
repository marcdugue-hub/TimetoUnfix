# Spec Delta

## MODIFIED Requirements

### Requirement: The toolbar shows icons, not text

The system SHALL show every command of the top bar as an icon button — the six commands of the File group and the eight commands of the Display group (see "The top bar holds a File group and a Display group of switches") — every tile and every button of the palette, and the laser pointer toggle of the zoom cluster (see `zoom-controls`): New, Open, Save, Save As, Properties, Export, the Base non-overlap switch, the member resize switch and the member scaling switch (see `base-non-overlap` and `shape-resize`), the shadows switch (see `shape-shadows`), the grid switch and the snap switch (see `grid-snap`), the guides switch (see `alignment-guides`) and the Help button (see `help-dialog`), the laser pointer toggle, which is not a tile, and the Legend button, the Cards button and the Import image button of the palette, which are buttons and not tiles (see "The palette is a side panel of tiles grouped by family"). The New button SHALL sit immediately before the Open button, the Save As button SHALL sit immediately after the Save button, and the Export button SHALL sit immediately after the Properties button. The pictograms of the New, the Save As, the Properties, the Import image, the Export and the Help buttons SHALL come from the open-license set of `assets/pictos/`, recorded in the table of `assets/pictos/README.md`, like the other pictograms of the interface. No button SHALL show a visible word. Each button SHALL have an accessible name and a tooltip in the language of the interface, which name the command or the kind, and SHALL be reachable and operable with the keyboard (Tab, then Enter or Space). The tooltip SHALL appear when the pointer rests on the button or when it has the keyboard focus. The alert for a refused file is a message, not a command, and SHALL stay written.

#### Scenario: No button shows text
- **WHEN** the board is opened
- **THEN** no button of the two groups of the top bar, of the palette or of the laser pointer toggle contains visible text

#### Scenario: Every button has a name
- **WHEN** the board is opened in English
- **THEN** each button of the two groups of the top bar and of the palette has an accessible name, the names of the New, Open, Save, Save As, Properties and Export buttons are "New", "Open", "Save", "Save As", "Properties" and "Export", the name of the Import image button of the palette is "Import image", the Help button is named "Help", and the switches have different names

#### Scenario: The names follow the language
- **WHEN** the interface is in French and the user switches to English
- **THEN** the accessible names and the tooltips of the New, Open, Save, Save As, Properties and Export buttons, of the Import image button of the palette, of the seven switches and of the Help button change to English at once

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

#### Scenario: The Save As button comes just after Save
- **WHEN** the board is opened
- **THEN** the Save As button is the button immediately to the right of Save, the Properties button is the one immediately to its right, its name is "Save As" in English and "Enregistrer sous" in French, and it shows no visible text

#### Scenario: A tooltip shows on the Save As button
- **WHEN** the pointer rests on the Save As button, and then the focus is moved to it with the keyboard
- **THEN** a tooltip with the name of the command is shown each time

#### Scenario: The New button comes just before Open
- **WHEN** the board is opened
- **THEN** the New button is the button immediately to the left of Open, and its name is "New" in English and "Nouveau" in French

#### Scenario: The Import image button comes just after Properties
- **WHEN** the board is opened
- **THEN** the button immediately to the right of Properties is the Export button, the File group holds no Import image button (it is the last item of the Facilitation tools group of the palette), and the Import image button shows no visible text and is named "Import image" in English and "Importer une image" in French

#### Scenario: The Export button comes just after Import image
- **WHEN** the board is opened
- **THEN** the Export button is the button immediately to the right of Properties and the last button of the File group, its name is "Export" in English and "Exporter" in French, and it shows no visible text

### Requirement: The grid and the magnet are two switches in the toolbar

The system SHALL give the grid and the magnet a switch each in the Display group, after the four rule switches and before the guides switch (`alignment-guides`). Each switch SHALL be an icon button named for its setting in the language of the interface ("Show the grid" and "Snap to the grid" in English), SHALL show its state with its own on and off drawing and with `aria-checked`, SHALL show no word, SHALL have a tooltip, and SHALL be reachable and operable with the keyboard. The two switches SHALL be off at start, SHALL have pairwise different names and pairwise different on and off drawings, and SHALL be pairwise different from the four rule switches and from the guides switch. Pressing one SHALL change its own document setting only (see `grid-snap`), SHALL move no shape, and SHALL leave the other switches as they were.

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
- **THEN** every switch of the Display group is pairwise different in name and in icon from the others, the four rule switches and the guides switch are on, and the grid and snap toggles are off

#### Scenario: Pressing a toggle leaves the other switches as they were
- **WHEN** the user presses the grid switch
- **THEN** the snap switch, the guides switch and the four rule switches keep their state

## REMOVED Requirements

### Requirement: The top bar holds a File group and a Display group
**Reason**: The Display group no longer holds a language control, and the scenario "The Display group holds the language control and the seven switches in order" states a button that is gone. OpenSpec refuses a MODIFIED requirement that drops a scenario, so the requirement is removed and added again under a name that fits.
**Migration**: See "The top bar holds a File group and a Display group of switches": every scenario keeps its name and its meaning except that one, which becomes "The Display group holds the seven switches and Help in order", and "The top bar has no language control" is new. The language is chosen in `desktop-shell` ("The View menu holds a Language submenu") and `document-properties` ("The Properties dialog sets the language of the document").

### Requirement: The toolbar commands keep their behavior
**Reason**: Five of its scenarios ("Choosing a language", "The menu names the languages", "Escape closes the menu", "Switching the language leaves the session as it is", "Switching the language keeps an open text open") describe the language button that is removed, and a MODIFIED requirement may not drop a scenario.
**Migration**: See "The remaining toolbar commands keep their behavior": the other scenarios are unchanged. The five language scenarios move to `desktop-shell` (the View menu: "Choosing a language in the menu changes the document, the interface, the menu and the legend", "Choosing a language in the menu leaves the session as it is") and to `document-properties` ("Apply with another language changes the language of the document", "Applying a language leaves the session as it is"); the open-text case is covered by the first.

## ADDED Requirements

### Requirement: The top bar holds a File group and a Display group of switches

The system SHALL split the top bar into two groups that keep the look of the bar they come from — icon-only buttons, an accessible name and a tooltip in the language of the interface, the same `data-testid` on every button, and the keyboard path — and SHALL keep every command they hold unchanged in behaviour.

A **File group** SHALL sit at the top left of the page, 12 screen pixels from its left and top edges, and SHALL hold the commands that act on the document: exactly New, Open, Save, Save As, Properties and Export, in that order, from left to right, with no other command today (see `document-file`, "Saving under another name", for the Save As command, `document-properties` for the Properties command and `export` for the Export command). The Import image command is not in this group: it is a button of the Facilitation tools group of the palette (see "The palette is a side panel of tiles grouped by family" and `image-import`). The group SHALL be built from one ordered list of commands rather than a fixed row, so that the commands of later changes join it after Export without changing the group.

A **Display group** SHALL sit at the top right of the page, 12 screen pixels from its right and top edges, and SHALL hold the seven document switches, from left to right in this order: the Base non-overlap switch, the member resize switch, the member scaling switch (see `base-non-overlap` and `shape-resize`), the shadows switch (see `shape-shadows`), the grid switch and the snap switch (see `grid-snap`) and the guides switch (see `alignment-guides`), and SHALL end with the Help command, which closes the group (see `help-dialog`). The group SHALL hold no language control: the language of the document is chosen in the View menu of the desktop app and in the Properties dialog, and nowhere else (see `i18n`).

The two groups SHALL NOT overlap each other, SHALL NOT be moved by a pan or a zoom of the board, and SHALL NOT sit over the palette. Each group SHALL be a toolbar with an accessible name in the language of the interface: "File" and "Display" in English, "Fichier" and "Affichage" in French. A window SHALL show both groups whole at every width: when one row cannot hold them side by side, the Display group SHALL wrap under the File group and the palette SHALL start below the bar, so that no button of either group is cut, hidden, scrolled out of reach or drawn over a tile of the palette. The keyboard path SHALL cross the two groups in the reading order of the page: Tab SHALL go from the last button of the File group to the first switch of the Display group, then through the seven switches in their order, then to the Help button, and the alert of a refused file, when it is shown, SHALL come between the File group and the Display group in that path.

#### Scenario: The File group holds New, Open and Save in order
- **WHEN** the board is opened
- **THEN** the group at the top left holds exactly six buttons, and they are, from left to right, New, Open, Save, Save As, Properties and Export, with no other command between them, and the Import image button is not among them

#### Scenario: The Display group holds the seven switches and Help in order
- **WHEN** the board is opened
- **THEN** the group at the top right holds eight buttons, and they are, from left to right, the seven switches (Base non-overlap, member resize, member scaling, shadows, grid, snap and guides) and then the Help button

#### Scenario: The Help button closes the Display group
- **WHEN** the board is opened
- **THEN** the Help button is the last button of the Display group, right of the guides switch, and no other control of the group follows it

#### Scenario: The two groups sit in the top corners
- **WHEN** the board is opened
- **THEN** the left and top edges of the File group are 12 screen pixels from the left and top edges of the page, the right and top edges of the Display group are 12 screen pixels from the right and top edges of the page, the two groups do not overlap, and neither covers the palette

#### Scenario: Both groups stay visible in a narrow window
- **WHEN** the window is 620 by 360 and the board is opened
- **THEN** both groups are whole inside the page, side by side on one row, and every button of them is visible

#### Scenario: The Display group wraps under the File group
- **WHEN** the window is 500 by 360 and the board is opened
- **THEN** the Display group is under the File group, both are whole inside the page with no button cut or hidden, and the palette starts below both groups with no tile covered

#### Scenario: The keyboard path crosses both groups
- **WHEN** the focus is on the Save button and the user presses Tab, and then Tab again nine times
- **THEN** the focus reaches the Save As button first, then the Properties button, then the Export button, then each of the seven switches in the order of the Display group, with no other control between the Save button and the Save As button, between the Save As button and the Properties button, between the Properties button and the Export button, or between the Export button and the first switch

#### Scenario: The keyboard path reaches the Help button
- **WHEN** the focus is on the guides switch of the Display group and the user presses Tab
- **THEN** the focus reaches the Help button, and no other control lies between the guides switch and it

#### Scenario: The two groups are named in the language
- **WHEN** the board is opened in French and the user switches to English
- **THEN** the group at the top left is named "Fichier" and then "File", and the group at the top right is named "Affichage" and then "Display"

#### Scenario: The top bar has no language control
- **WHEN** the board is opened
- **THEN** no button, menu or option named for a language is in the File group or in the Display group, and the page holds no element with the test id `language-button`

### Requirement: The remaining toolbar commands keep their behavior

The system SHALL keep the behavior of Open, Save and the Base non-overlap switch, and change only how they are shown, and SHALL give the Display group a switch for the member resize rule (`base-non-overlap`), a switch for the member scaling rule (`shape-resize`), a switch for the shadows (`shape-shadows`), then the grid switch and the snap switch (`grid-snap`) and then the guides switch (`alignment-guides`), in the order that "The top bar holds a File group and a Display group of switches" states. The Save and Open buttons SHALL do what their keyboard shortcuts do (`document-file`) on each host: in the web build Save downloads a file and Open uses the browser's file chooser; in the desktop app they use the native dialogs of the shell and Save writes in place when the window has a file. The Save As button SHALL do what its keyboard shortcut and the File menu entry do (`document-file`, "Saving under another name"): in the web build it gives the same download as Save, and in the desktop app it always shows the native save dialog. Each switch SHALL expose its state to assistive technology (`aria-checked`) and show it with the icon itself, which differs between on and off, with no word; the four rule switches, the guides switch and the two toggles SHALL have pairwise different icons and pairwise different names. The Base switch is named for the Bases ("Bases do not overlap" in English), the member switch for the resize ("Resizing stops at other Bases" in English), the member scaling switch for its rule ("Scale members with the Base" in English), the shadows switch for its rule ("Shapes cast a shadow" in English) and the guides switch for its own ("Alignment guides" in English). The language is no longer a command of the top bar: it is chosen in the View menu of the desktop app and in the Properties dialog (`desktop-shell`, `document-properties`, `i18n`). Every command of the two groups SHALL keep its `data-testid`, and the File group SHALL sit at the top left of the board while the Display group sits at the top right (see "The top bar holds a File group and a Display group of switches").

#### Scenario: Save still downloads the document
- **WHEN** in the web build the user presses the Save button
- **THEN** a `.ttufx` file with the document is offered, as before this change

#### Scenario: The Save As button downloads the document in the web build
- **WHEN** in the web build the user presses the Save As button
- **THEN** a `.ttufx` file with the document is offered, the same file as from the Save button

#### Scenario: Open still loads a file
- **WHEN** in the web build the user presses the Open button and chooses a valid file
- **THEN** the document of the file opens in a new window

#### Scenario: Desktop: The buttons use the native dialogs
- **WHEN** in the desktop app the user presses the Save button of a window that has no file, and then the Open button, with the dialogs stubbed
- **THEN** the save dialog and the open dialog were each shown once, the document was written to the chosen path, and the opened file shows in a new window

#### Scenario: Desktop: The Save As button uses the native dialog
- **WHEN** in the desktop app the user opens a file in a window and presses the Save As button, with the dialogs stubbed
- **THEN** the save dialog was shown once, and the document was written to the chosen path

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
