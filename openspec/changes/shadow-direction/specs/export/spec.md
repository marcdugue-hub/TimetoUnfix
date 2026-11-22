## ADDED Requirements

### Requirement: The Export button and its shortcut open the Export dialog

The system SHALL offer an Export command as a button of the File group (see `icon-toolbar`), after Properties and before Help, icon only, with an accessible name and a tooltip in the language of the interface (see `i18n`), and from the keyboard with Cmd+Shift+X on macOS and Ctrl+Shift+X elsewhere. The button and the key SHALL do the same thing, and the page SHALL keep the browser from acting on the key, also while a text is open (the key is no shortcut of the text editor). Pressing the button, or the key, SHALL end an open text edit session first, as Save does (see `document-file`), then open a modal **Export dialog** named after the command. The dialog SHALL be the only one at a time: a second Export command while it is open SHALL change nothing. It SHALL be closed by its Export button after the file is given to the host, by its Cancel button and by Escape, and by nothing else. The focus SHALL stay inside the dialog while it is open (Tab from its last control reaches its first, Shift and Tab from its first reaches its last), closing it SHALL put the focus back on the Export button, and every control SHALL be reachable and operable with the keyboard. While the dialog is open the board SHALL take no pointer event and no key, as for `help-dialog`. Opening or closing the dialog SHALL change nothing in the document, the selection, the armed tool, the camera or the history. When the current page holds no shape other than frames (see `pages` and `frames`) the button SHALL be disabled, also when another page of the document holds shapes, SHALL stay in the File group and SHALL show a tooltip that says there is nothing to export, and the key SHALL do nothing; the button SHALL follow the current page at once after a switch, an undo or a redo that makes another page current. The export of the selection and of a frame are chosen in the dialog by its Scope (see "The Selection scope exports the selected elements" and "The Frame scope exports the rectangle of a frame, clipped at its edge"), and the selection bar of a frame opens the dialog on that frame (see `frames`). A PDF file is offered by the format of the dialog, for these three scopes and for the presentation (see "A PDF holds the pages of its scope, drawn as the SVG export draws them"); the rule of the disabled button is the same for every format, a PDF of the presentation included: while the current page holds no shape other than frames, nothing is exported, whatever the format.

#### Scenario: The Export button sits between Properties and Help and opens the dialog
- **WHEN** the board holds a Crew bar and the user presses the Export button
- **THEN** the Export dialog opens, the Export button is the button immediately to the right of Properties and the one immediately to the left of Help, and nothing in the document has changed

#### Scenario: The shortcut opens the dialog
- **WHEN** the board holds a Crew bar and the user presses Cmd+Shift+X on macOS or Ctrl+Shift+X elsewhere
- **THEN** the Export dialog opens, and the browser shows no dialog of its own

#### Scenario: An empty document disables the button
- **WHEN** the board holds no shape
- **THEN** the Export button is disabled and its tooltip says that there is nothing to export, and pressing the shortcut opens no dialog

#### Scenario: The button is enabled with the first shape
- **WHEN** the board is empty and the user creates one shape
- **THEN** the Export button is enabled, and it is disabled again after the user undoes the creation

#### Scenario: An empty page disables the button
- **WHEN** the first page holds a Crew bar, the user creates a second page, which is empty and current, and then switches back to the first page
- **THEN** the Export button is disabled with the tooltip that says there is nothing to export while the second page is current, the shortcut opens no dialog there, and the button is enabled again on the first page

#### Scenario: A page of frames only disables the button
- **WHEN** the current page holds two frames and no other shape
- **THEN** the Export button is disabled with the tooltip that says there is nothing to export, and the shortcut opens no dialog

#### Scenario: Escape closes the dialog and writes nothing
- **WHEN** the Export dialog is open and the user presses Escape
- **THEN** the dialog closes, the focus is back on the Export button, no file is given to the host, and the document is as it was

#### Scenario: Cancel closes the dialog and writes nothing
- **WHEN** the user changes the format and the scale in the dialog and presses Cancel
- **THEN** the dialog closes, no file is given to the host, and the document records no export choice

#### Scenario: The dialog is operable with the keyboard
- **WHEN** the Export dialog is open and the user presses Tab from its last control, then Shift and Tab from its first control
- **THEN** the focus goes to the first control, then back to the last, and never leaves the dialog

#### Scenario: A second Export command changes nothing
- **WHEN** the Export dialog is open and the user presses Cmd+Shift+X or Ctrl+Shift+X again
- **THEN** exactly one Export dialog is open

#### Scenario: The key works while a text is open
- **WHEN** a Post-it is open for editing with the text "Alpha" typed and the user presses Cmd+Shift+X on macOS or Ctrl+Shift+X elsewhere
- **THEN** the text edit session has ended, the Post-it holds "Alpha", and the Export dialog is open

#### Scenario: The command ends an open text edit
- **WHEN** a Post-it is open for editing with the text "Alpha" typed and the user presses the Export button
- **THEN** the text edit session has ended, the Post-it holds "Alpha", and the Export dialog is open

## MODIFIED Requirements

### Requirement: Every shadow of the board is in the file

The system SHALL draw in an SVG file, while the shadows switch is on (see `shape-shadows`), the shadow of every shape of the exported page, as the board draws it: the same one shadow definition written once in the file, the same body of each shape casting it, the same offset, down and to the right, and the same fixed direction for a turned shape (see "The shadow keeps its direction when the element turns" in `shape-shadows`). A PNG file, rasterized from the same SVG, SHALL show the same shadows. The box of the export SHALL hold the extent of the shadow of every shape (see "The file holds the whole drawing and nothing else"), whatever its kind, on every side, the side of its horizontal offset included, and no part of a shadow that the board shows SHALL be cut in the file. While the shadows switch is off, the file SHALL hold no shadow and no shadow definition. The file SHALL stay self-contained (see "The SVG file is self-contained"): the shadow definition is written in the file and refers to nothing outside it.

#### Scenario: Every shape of the file refers to the one shadow
- **WHEN** the shadows switch is on, the document holds one shape of each kind of the palette, an image, a card and a legend, and the user exports an SVG
- **THEN** the file holds exactly one shadow filter, and the drawn group of every shape holds one body that refers to it

#### Scenario: The shadow of an image and of a free text is in the file
- **WHEN** the shadows switch is on, the document holds an image and a free text holding "Plan", and the user exports an SVG
- **THEN** the picture of the image and the text of the free text are each drawn in a body that refers to the shadow filter of the file

#### Scenario: The PNG shows the shadow
- **WHEN** the shadows switch is on, the document holds one Maintenance star on an empty board, and the user exports a PNG at x2 with the Background on
- **THEN** the pixel 4 document units below and 4 document units to the right of the bottom tip of the star, in the decoded image, is darker than `#f2f2f2`, and the pixel at the top left corner is `#f2f2f2`

#### Scenario: The shadow of a turned shape falls downwards in the file
- **WHEN** the shadows switch is on, a 200 by 200 Post-it carries the angle 90 on an empty board, and the user exports a PNG at x1 with the Background on
- **THEN** in the decoded image, the pixel 6 units below the bottom edge of the turned Post-it is darker than the pixel 6 units above its top edge

#### Scenario: No shadow is exported with the switch off
- **WHEN** the shadows switch is off, the document holds a Crew bar, an image and a free text, and the user exports an SVG
- **THEN** the file holds no shadow filter and no element that refers to one

#### Scenario: The SVG writes the shadow down and to the right
- **WHEN** the shadows switch is on, the document holds a Crew bar, and the user exports an SVG
- **THEN** the one shadow filter of the file offsets the shadow 4 units to the right and 4 units down, blurs it with a standard deviation of 5 units and paints it black at 15 % opacity

#### Scenario: The PNG shows every shadow down and to the right
- **WHEN** the shadows switch is on, a Base with no fill, a Crew bar, a Post-it, an image and a Post-it turned by 30 degrees lie apart from one another, and the user exports a PNG at x1 with the Background on
- **THEN** in the decoded image, for each of the five, the pixel 6 units right of the middle of the right side of its outline box is darker than the pixel 6 units left of the middle of its left side, and every pixel of the outer rows and columns of the image is `#f2f2f2`

## REMOVED Requirements

### Requirement: The Export button opens the Export dialog

**Reason**: Replaced by "The Export button and its shortcut open the Export dialog" (change `shadow-direction`, issue #176): the scenario "The Export button is the last of the File group and opens the dialog" kept a name that contradicts its THEN lines, and the validator refuses a renamed scenario inside a MODIFIED requirement and the same requirement name in REMOVED and ADDED.

**Migration**: The requirement text and every scenario are kept word for word; only the requirement name, the scenario name listed in the design (D6) change, and the note "(the scenario keeps its name, ...)" is removed. No behavior changes. Tests named after the old requirement are renamed after the new one.
