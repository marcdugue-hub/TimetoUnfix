## MODIFIED Requirements

### Requirement: The toolbar shows icons, not text

The system SHALL show every command of the top bar as an icon button — the seven commands of the File group and the Agent skill button, the Presentation button, the Share button and the Lead the workshop button (both shown on an online board of a signed-in owner only) and the settings button of the Display group, with the seven switches that the panel of the settings button holds (see "The top bar is split into a File group and a Display group") — every tile and every button of the palette, and the laser pointer toggle of the zoom cluster (see `zoom-controls`): New, Open, Save, Save As, Properties, Export, the Agent skill button (see `agent-skill`), the Presentation button (see `presentation`), the Share button (see `sharing`), the Lead the workshop button (see `facilitation`), the settings button, the Base non-overlap switch, the member resize switch and the member scaling switch (see `base-non-overlap` and `shape-resize`), the shadows switch (see `shape-shadows`), the grid switch and the snap switch (see `grid-snap`), the guides switch (see `alignment-guides`) and the Help button (see `help-dialog`), the laser pointer toggle, which is not a tile, and the Legend button, the Cards button and the Import image button of the palette, which are buttons and not tiles (see "The palette is a side panel of tiles in family groups"). The New button SHALL sit immediately before the Open button, the Save As button SHALL sit immediately after the Save button, the Export button SHALL sit immediately after the Properties button, and the Help button SHALL sit immediately after the Export button. The Agent skill button SHALL sit immediately before the Presentation button. When the Share button and the Lead the workshop button are shown, the Share button SHALL sit immediately after the Presentation button, the Lead the workshop button immediately after the Share button and immediately before the settings button; when they are not shown, the Presentation button SHALL sit immediately before the settings button. The pictograms of the New, the Save As, the Properties, the Import image, the Export, the Help, the Agent skill, the Presentation, the Share, the Lead the workshop and the settings buttons SHALL come from the open-license set of `assets/pictos/`, recorded in the table of `assets/pictos/README.md`, like the other pictograms of the interface. No button SHALL show a visible word. Each button SHALL have an accessible name and a tooltip in the language of the interface, which name the command or the kind, and SHALL be reachable and operable with the keyboard (Tab, then Enter or Space). The tooltip SHALL appear when the pointer rests on the button or when it has the keyboard focus. The alert for a refused file is a message, not a command, and SHALL stay written.

#### Scenario: No button shows text
- **WHEN** the board is opened
- **THEN** no button of the two groups of the top bar, of the palette or of the laser pointer toggle contains visible text, and none of the switches of the settings panel does either once it is unfolded

#### Scenario: Every button has a name
- **WHEN** the board is opened in English
- **THEN** each button of the two groups of the top bar and of the palette has an accessible name, the names of the New, Open, Save, Save As, Properties and Export buttons are "New", "Open", "Save", "Save As", "Properties" and "Export", the name of the Import image button of the palette is "Import image", the Help button is named "Help", the Agent skill button is named "Agent skill", the Presentation button is named "Presentation", the settings button is named "Behavior settings", and the seven switches of the unfolded settings panel have different names

#### Scenario: The names follow the language
- **WHEN** the interface is in French and the user switches to English
- **THEN** the accessible names and the tooltips of the New, Open, Save, Save As, Properties and Export buttons, of the Import image button of the palette, of the Agent skill button, of the Presentation button, of the settings button, of the seven switches of the unfolded panel and of the Help button change to English at once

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
- **THEN** the Export button is the button immediately to the right of Properties and the one immediately to the left of Help, its name is "Export" in English and "Exporter" in French, and it shows no visible text

#### Scenario: The Help button comes just after Export
- **WHEN** the board is opened
- **THEN** the Help button is the button immediately to the right of Export and the last button of the File group, its name is "Help" in English and "Aide" in French, and it shows no visible text

#### Scenario: The Agent skill button comes just before Presentation
- **WHEN** the board is opened in English and then in French
- **THEN** the Agent skill button is the first button of the Display group, immediately to the left of the Presentation button, it shows no visible text, and its name is "Agent skill" and then "Skill pour agent"

#### Scenario: The Lead the workshop button is an icon
- **GIVEN** a signed-in owner on its online board in English
- **WHEN** the board has joined
- **THEN** the Display group holds a button named "Lead the workshop" that shows no visible text, holds a pictogram that is not the crown of the avatar role button, carries `aria-pressed="false"`, and shows the tooltip "Lead the workshop" when the pointer rests on it

### Requirement: The top bar is split into a File group and a Display group

The system SHALL split the top bar into two groups that keep the look of the bar they come from — icon-only buttons, an accessible name and a tooltip in the language of the interface, the same `data-testid` on every button, and the keyboard path — and SHALL keep every command they hold unchanged in behaviour.

A **File group** SHALL sit at the top left of the page, 12 screen pixels from its left and top edges, and SHALL hold the commands that act on the document and the Help command: exactly New, Open, Save, Save As, Properties, Export and Help, in that order, from left to right, with Help at the far right of the group and no other command today (see `document-file`, "Saving under another name", for the Save As command, `document-properties` for the Properties command, `export` for the Export command and `help-dialog` for the Help command). The Import image command is not in this group: it is a button of the Facilitation tools group of the palette (see "The palette is a side panel of tiles in family groups" and `image-import`). The group SHALL be built from one ordered list of commands rather than a fixed row, so that the commands of later changes join it between Export and Help without changing the group.

A **Display group** SHALL sit at the top right of the page, 12 screen pixels from its top edge and, when no list of participants is shown, from its right edge, and SHALL hold, from left to right: the Agent skill button, which opens the Agent skill dialog in the desktop app and is disabled in the web build (see `agent-skill`), the Presentation button, which opens and closes the Presentation panel (see "The Presentation button opens the Presentation panel" in `presentation`), on an online board of a signed-in owner only the Share button, which opens the Share dialog (see `sharing`), and the Lead the workshop toggle (see `facilitation`), and the settings button, which unfolds a panel holding the seven document switches (see "The Display group is one button that unfolds a panel of the behavior settings"), the settings button staying at the far right of the group: three buttons on a local document, five for a signed-in owner online, and the Agent skill button alone for a guest or a reader, who has no document settings (see `sharing`, "A guest or a reader has no access to the document settings"). The group SHALL hold no Help command, no account button, no switch outside that panel and no language control: the language of the document is chosen in the View menu of the desktop app and in the Properties dialog, and nowhere else (see `i18n`).

On an online board, the list of the participants (see `presence`) SHALL end the row at the right edge, 12 screen pixels from the right edge of the page, with the Display group directly left of it (no other control and at most 8 screen pixels between them), and the status "Following <name>" (see `facilitation`), when shown, directly left of the Display group: the Display group SHALL never sit away from the right end of the bar. The two groups SHALL NOT overlap each other, SHALL NOT be moved by a pan or a zoom of the board, and SHALL NOT sit over the palette. Each group SHALL be a toolbar with an accessible name in the language of the interface: "File" and "Display" in English, "Fichier" and "Affichage" in French. A window SHALL show both groups whole at every width: when one row cannot hold them side by side, the Display group SHALL wrap under the File group and the palette SHALL start below the bar, so that no button of either group is cut, hidden, scrolled out of reach or drawn over a tile of the palette. The keyboard path SHALL cross the two groups in the reading order of the page: Tab SHALL go through the seven buttons of the File group in their order, the Help button last, then to the Agent skill button, to the Presentation button, to the Share button and the Lead the workshop button when they are shown, and then to the settings button, then to the participants' list when it is shown, and the alert of a refused file, when it is shown, SHALL come between the File group and the Display group in that path.

#### Scenario: The File group holds its seven commands in order
- **WHEN** the board is opened
- **THEN** the group at the top left holds exactly seven buttons, and they are, from left to right, New, Open, Save, Save As, Properties, Export and Help, with no other command between them, and the Import image button is not among them

#### Scenario: Help is the last button of the File group
- **WHEN** the board is opened
- **THEN** the Help button is the last button of the File group, immediately right of the Export button, and no other control of the group follows it

#### Scenario: The Display group holds the Presentation button and the settings button
- **WHEN** the board is opened
- **THEN** the group at the top right holds exactly three buttons, the Agent skill button, the Presentation button and then the settings button at the far right, no switch is visible in the page, and the group holds no Help button

#### Scenario: The two groups sit in the top corners
- **WHEN** a local board is opened
- **THEN** the left and top edges of the File group are 12 screen pixels from the left and top edges of the page, the right and top edges of the Display group are 12 screen pixels from the right and top edges of the page, the two groups do not overlap, and neither covers the palette

#### Scenario: Both groups stay visible in a narrow window
- **WHEN** the window is 440 by 360 and the board is opened (with the Agent skill button the bar fits on one row from about 414 pixels, the exact width measured at apply, see design D9 of `agent-skill`)
- **THEN** both groups are whole inside the page, side by side on one row, and every button of them is visible

#### Scenario: The Display group wraps under the File group
- **WHEN** the window is 400 by 360 and the board is opened (under the one-row width measured at apply, see design D9 of `agent-skill`)
- **THEN** the Display group is under the File group, both are whole inside the page with no button cut or hidden, and the palette starts below both groups with no tile covered

#### Scenario: The unfolded panel stays whole in a narrow window
- **WHEN** the window is 320 by 360 and the user unfolds the settings panel (the panel is 262 pixels wide, see design D7)
- **THEN** the panel is whole inside the page, none of its seven switches is cut or hidden, and the layout of the bar and the position of the palette are as they were with the panel folded

#### Scenario: The keyboard path crosses both groups
- **WHEN** the focus is on the Save button and the user presses Tab, and then Tab again six times
- **THEN** the focus reaches the Save As button first, then the Properties button, then the Export button, then the Help button, then the Agent skill button, then the Presentation button, then the settings button, with no other control between the Save button and the Save As button, between the Save As button and the Properties button, between the Properties button and the Export button, between the Export button and the Help button, between the Help button and the Agent skill button, between the Agent skill button and the Presentation button, or between the Presentation button and the settings button

#### Scenario: The two groups are named in the language
- **WHEN** the board is opened in French and the user switches to English
- **THEN** the group at the top left is named "Fichier" and then "File", and the group at the top right is named "Affichage" and then "Display"

#### Scenario: The top bar has no language control
- **WHEN** the board is opened
- **THEN** no button, menu or option named for a language is in the File group or in the Display group, and the page holds no element with the test id `language-button`

#### Scenario: The Presentation button sits before the settings button
- **WHEN** the board is opened in English and then in French
- **THEN** the Presentation button is the button immediately to the left of the settings button in the Display group, it shows no visible text, its name and its tooltip are "Presentation" and then "Présentation", and it carries `aria-expanded="false"`

#### Scenario: The Display group of an online owner holds Share and Lead after Presentation
- **GIVEN** a signed-in owner on its online board in English
- **WHEN** the board has joined
- **THEN** the Display group holds exactly five buttons, from left to right "Agent skill", "Presentation", "Share", "Lead the workshop" and "Behavior settings", and the File group holds exactly its seven commands, with no Share button

#### Scenario: A guest's Display group holds neither Share nor Lead
- **GIVEN** a signed-in owner and a guest on the same online board
- **WHEN** the guest's page has joined
- **THEN** the guest's Display group holds exactly the button "Agent skill" (the Presentation and settings buttons are document settings, which a guest does not have, see `sharing`), and no button named "Share" or "Lead the workshop"

#### Scenario: The Display group sits next to the avatars at the right edge
- **GIVEN** a signed-in owner and a guest on the same online board, the window 1280 by 800
- **WHEN** both pages have joined
- **THEN** on each page the right edge of the list of participants is 12 screen pixels from the right edge of the page, the right edge of the Display group is at most 8 screen pixels left of the left edge of the list, the two share the same row, and no control sits between them

#### Scenario: The keyboard path of an online owner crosses Share and Lead
- **GIVEN** a signed-in owner on its online board
- **WHEN** the focus is on the Presentation button and the user presses Tab three times
- **THEN** the focus reaches the Share button, then the Lead the workshop button, then the settings button, with no other control between them

## ADDED Requirements

### Requirement: The page has a base font

The page SHALL set one base font, the system stack `system-ui, sans-serif`, on its root, so that every control that does not set its own font (the buttons of the top bar, the account menu, the follow status, the screens of an online board) is written in it and none falls back to the browser's default serif font. The text of the shapes keeps the fonts of `text-style`.

#### Scenario: No control of the top bar is written in a serif font
- **GIVEN** a signed-in owner on its online board, Lead the workshop pressed so that a guest's page shows "Following <name>"
- **WHEN** the owner opens the account menu from its own avatar
- **THEN** the computed `font-family` of the page's root, of every button of the top bar, of the account menu and of its field, and of the guest's follow status starts with `system-ui`, and none is a serif font

#### Scenario: A local board has the base font
- **WHEN** a local board is opened
- **THEN** the computed `font-family` of the body starts with `system-ui`
