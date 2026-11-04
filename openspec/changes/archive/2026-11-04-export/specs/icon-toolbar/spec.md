# Spec Delta

## MODIFIED Requirements

### Requirement: The top bar holds a File group and a Display group

The system SHALL split the top bar into two groups that keep the look of the bar they come from — icon-only buttons, an accessible name and a tooltip in the language of the interface, the same `data-testid` on every button, and the keyboard path — and SHALL keep every command they hold unchanged in behaviour.

A **File group** SHALL sit at the top left of the page, 12 screen pixels from its left and top edges, and SHALL hold the commands that act on the document: exactly New, Open, Save, Save As, Properties, Import image and Export, in that order, from left to right, with no other command today (see `document-file`, "Saving under another name", for the Save As command, `document-properties` for the Properties command and `image-import` for the Import image command and `export` for the Export command). The group SHALL be built from one ordered list of commands rather than a fixed row, so that the commands of later changes join it after Export without changing the group.

A **Display group** SHALL sit at the top right of the page, 12 screen pixels from its right and top edges, and SHALL hold the language control and the seven document switches, from left to right in this order: the language control (see `i18n`), the Base non-overlap switch, the member resize switch, the member scaling switch (see `base-non-overlap` and `shape-resize`), the shadows switch (see `shape-shadows`), the grid switch and the snap switch (see `grid-snap`) and the guides switch (see `alignment-guides`), with a visible separation between the language control and the seven switches, and SHALL end with the Help command, which closes the group (see `help-dialog`).

The two groups SHALL NOT overlap each other, SHALL NOT be moved by a pan or a zoom of the board, and SHALL NOT sit over the palette. Each group SHALL be a toolbar with an accessible name in the language of the interface: "File" and "Display" in English, "Fichier" and "Affichage" in French. A window SHALL show both groups whole at every width: when one row cannot hold them side by side, the Display group SHALL wrap under the File group and the palette SHALL start below the bar, so that no button of either group is cut, hidden, scrolled out of reach or drawn over a tile of the palette. The keyboard path SHALL cross the two groups in the reading order of the page: Tab SHALL go from the last button of the File group to the language control, then through the seven switches of the Display group in their order, then to the Help button, and the alert of a refused file, when it is shown, SHALL come between the File group and the Display group in that path.

#### Scenario: The File group holds New, Open and Save in order
- **WHEN** the board is opened
- **THEN** the group at the top left holds exactly seven buttons, and they are, from left to right, New, Open, Save, Save As, Properties, Import image and Export, with no other command between them

#### Scenario: The Display group holds the language control and the seven switches in order
- **WHEN** the board is opened
- **THEN** the group at the top right holds nine buttons, and they are, from left to right, the language control, the seven switches (Base non-overlap, member resize, member scaling, shadows, grid, snap and guides) and then the Help button

#### Scenario: The Help button closes the Display group
- **WHEN** the board is opened
- **THEN** the Help button is the last button of the Display group, right of the guides switch, and no other control of the group follows it

#### Scenario: The two groups sit in the top corners
- **WHEN** the board is opened
- **THEN** the left and top edges of the File group are 12 screen pixels from the left and top edges of the page, the right and top edges of the Display group are 12 screen pixels from the right and top edges of the page, the two groups do not overlap, and neither covers the palette

#### Scenario: Both groups stay visible in a narrow window
- **WHEN** the window is 660 by 360 and the board is opened
- **THEN** both groups are whole inside the page, side by side on one row, and every button of them is visible

#### Scenario: The Display group wraps under the File group
- **WHEN** the window is 500 by 360 and the board is opened
- **THEN** the Display group is under the File group, both are whole inside the page with no button cut or hidden, and the palette starts below both groups with no tile covered

#### Scenario: The keyboard path crosses both groups
- **WHEN** the focus is on the Save button and the user presses Tab, and then Tab again eleven times
- **THEN** the focus reaches the Save As button first, then the Properties button, then the Import image button, then the Export button, then the language control, then each of the seven switches in the order of the Display group, with no other control between the Save button and the Save As button, between the Save As button and the Properties button, or between the Properties button and the Import image button, or between the Import image button and the Export button, or between the Export button and the language control

#### Scenario: The keyboard path reaches the Help button
- **WHEN** the focus is on the guides switch of the Display group and the user presses Tab
- **THEN** the focus reaches the Help button, and no other control lies between the guides switch and it

#### Scenario: The two groups are named in the language
- **WHEN** the board is opened in French and the user switches to English
- **THEN** the group at the top left is named "Fichier" and then "File", and the group at the top right is named "Affichage" and then "Display"

### Requirement: The toolbar shows icons, not text

The system SHALL show every command of the top bar as an icon button — the seven commands of the File group and the nine commands of the Display group (see "The top bar holds a File group and a Display group") — every tile of the palette, and the laser pointer toggle of the zoom cluster (see `zoom-controls`): New, Open, Save, Save As, Properties, Import image, Export, the language control, the Base non-overlap switch, the member resize switch and the member scaling switch (see `base-non-overlap` and `shape-resize`), the shadows switch (see `shape-shadows`), the grid switch and the snap switch (see `grid-snap`), the guides switch (see `alignment-guides`) and the Help button (see `help-dialog`), and the laser pointer toggle, which is not a tile. The New button SHALL sit immediately before the Open button, the Save As button SHALL sit immediately after the Save button, the Import image button SHALL sit immediately after the Properties button, and the Export button SHALL sit immediately after the Import image button. The pictograms of the New, the Save As, the Properties, the Import image, the Export and the Help buttons SHALL come from the open-license set of `assets/pictos/`, recorded in the table of `assets/pictos/README.md`, like the other pictograms of the interface. No button SHALL show a visible word, except that the menu of the language control lists the names of the languages in their own language. Each button SHALL have an accessible name and a tooltip in the language of the interface, which name the command or the kind, and SHALL be reachable and operable with the keyboard (Tab, then Enter or Space). The tooltip SHALL appear when the pointer rests on the button or when it has the keyboard focus. The alert for a refused file is a message, not a command, and SHALL stay written.

#### Scenario: No button shows text
- **WHEN** the board is opened
- **THEN** no button of the two groups of the top bar, of the palette or of the laser pointer toggle contains visible text

#### Scenario: Every button has a name
- **WHEN** the board is opened in English
- **THEN** each button of the two groups of the top bar and of the palette has an accessible name, the names of the New, Open, Save, Save As, Properties, Import image and Export buttons are "New", "Open", "Save", "Save As", "Properties", "Import image" and "Export", the Help button is named "Help", and the switches have different names

#### Scenario: The names follow the language
- **WHEN** the interface is in French and the user switches to English
- **THEN** the accessible names and the tooltips of the New, Open, Save, Save As, Properties, Import image and Export buttons, the seven switches, the Help button and the language button change to English at once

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
- **THEN** the Import image button is the button immediately to the right of Properties and immediately to the left of Export, its name is "Import image" in English and "Importer une image" in French, and it shows no visible text

#### Scenario: The Export button comes just after Import image
- **WHEN** the board is opened
- **THEN** the Export button is the button immediately to the right of Import image and the last button of the File group, its name is "Export" in English and "Exporter" in French, and it shows no visible text
