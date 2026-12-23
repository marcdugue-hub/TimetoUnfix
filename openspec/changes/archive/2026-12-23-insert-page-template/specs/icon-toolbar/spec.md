## MODIFIED Requirements

### Requirement: The top bar is split into a File group and a Display group

The system SHALL split the top bar into two groups that keep the look of the bar they come from — icon-only buttons, an accessible name and a tooltip in the language of the interface, the same `data-testid` on every button, and the keyboard path — and SHALL keep every command they hold unchanged in behaviour.

A **File group** SHALL sit at the top left of the page, 12 screen pixels from its left and top edges, and SHALL hold the commands that act on the document and the Help command: exactly New, Open, Save, Save As, Properties, Export and Help, in that order, from left to right, with Help at the far right of the group, and, on a page joined to an online board as a signed-in owner (a co-owner included), the Templates command between Export and Help (see `page-template-use`), and no other command today (see `document-file`, "Saving under another name", for the Save As command, `document-properties` for the Properties command, `export` for the Export command and `help-dialog` for the Help command). The Import image command is not in this group: it is a button of the Facilitation tools group of the palette (see "The palette is a side panel of tiles in family groups" and `image-import`). The group SHALL be built from one ordered list of commands rather than a fixed row, so that the commands of later changes join it between Export and Help without changing the group.

A **Display group** SHALL sit at the top right of the page, 12 screen pixels from its top edge and, when no list of participants is shown, from its right edge, and SHALL hold, from left to right: the Agent skill button, which opens the Agent skill dialog in the desktop app and is disabled in the web build (see `agent-skill`), the Presentation button, which opens and closes the Presentation panel (see "The Presentation button opens the Presentation panel" in `presentation`), on an online board of a signed-in owner only the Share button, which opens the Share dialog (see `sharing`), and the Lead the workshop toggle (see `facilitation`), and the settings button, which unfolds a panel holding the seven document switches (see "The Display group is one button that unfolds a panel of the behavior settings"), the settings button staying at the far right of the group: three buttons on a local document, five for a signed-in owner online, and the Agent skill button alone for a guest or a reader, who has no document settings (see `sharing`, "A guest or a reader has no access to the document settings"). The group SHALL hold no Help command, no account button, no switch outside that panel and no language control: the language of the document is chosen in the View menu of the desktop app and in the Properties dialog, and nowhere else (see `i18n`).

On an online board, the list of the participants (see `presence`) SHALL end the row at the right edge, 12 screen pixels from the right edge of the page, with the Display group directly left of it (no other control and at most 8 screen pixels between them), and the status "Following <name>" (see `facilitation`), when shown, directly left of the Display group: the Display group SHALL never sit away from the right end of the bar. The two groups SHALL NOT overlap each other, SHALL NOT be moved by a pan or a zoom of the board, and SHALL NOT sit over the palette. Each group SHALL be a toolbar with an accessible name in the language of the interface: "File" and "Display" in English, "Fichier" and "Affichage" in French. A window SHALL show both groups whole at every width: when one row cannot hold them side by side, the Display group SHALL wrap under the File group and the palette SHALL start below the bar, so that no button of either group is cut, hidden, scrolled out of reach or drawn over a tile of the palette. The keyboard path SHALL cross the two groups in the reading order of the page: Tab SHALL go through the buttons of the File group in their order, the Help button last, then to the Agent skill button, to the Presentation button, to the Share button and the Lead the workshop button when they are shown, and then to the settings button, then to the participants' list when it is shown, and the alert of a refused file, when it is shown, SHALL come between the File group and the Display group in that path.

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
- **THEN** the Display group holds exactly five buttons, from left to right "Agent skill", "Presentation", "Share", "Lead the workshop" and "Behavior settings", and the File group holds exactly New, Open, Save, Save As, Properties, Export, Templates and Help, in that order, with no Share button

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

#### Scenario: The File group of a signed-in owner holds Templates before Help
- **GIVEN** a signed-in owner on its online board in English, then in French
- **WHEN** the board has joined
- **THEN** the button immediately left of Help in the File group is named "Templates", then "Modèles", it shows no visible text, its tooltip is its name, and the focus moves from the Export button to it and then to the Help button with Tab
