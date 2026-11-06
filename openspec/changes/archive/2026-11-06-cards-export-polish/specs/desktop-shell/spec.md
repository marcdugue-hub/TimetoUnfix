## MODIFIED Requirements

### Requirement: Export uses the native save dialog of the shell

The system SHALL show, for an export (see `export`), the native save dialog of the operating system, attached to the window that asked, with a filter for the extension of the chosen format (`svg` or `png`) and the name that the page suggests (the title of the document, else the name of the saved file without its extension, else `TimeToUnfix`, see `export`), and SHALL write the bytes that the page gives it into the file that the user chooses. The page SHALL give the shell the bytes of the file, a format (`svg` or `png`) and a suggested name, and nothing else; the shell SHALL NOT read a file, SHALL NOT interpret or alter the bytes, and SHALL give the page back the name of the file that was written, the file name alone, and no path, no folder and no reference to the file system, as for Save (see "The page is isolated from the system"). A path that is chosen without the extension of the format SHALL get it. A file SHALL be written in a way that leaves a previous file of the same name intact when the write fails. An export SHALL NOT become the file of the window, SHALL NOT be added to the recent files, SHALL NOT change the title of the window and SHALL NOT change its modified state. A dialog that is canceled SHALL write nothing and change nothing. The shell SHALL ignore a call that does not come from its own page, SHALL ignore a call whose arguments are of the wrong kind, a format other than `svg` and `png` or a suggested name that is not a file name alone, and SHALL write no file larger than 512 MiB (536 870 912 bytes): such a call fails and writes nothing. The dialog title and the names of the two filters SHALL follow the language of the window (see `i18n`).

#### Scenario: The dialog offers the chosen format
- **WHEN** in the desktop app the user confirms the Export dialog with the format PNG and then with the format SVG, with the dialogs stubbed
- **THEN** the save dialog is shown once each time, attached to the window, with a filter for the extension `png` the first time and `svg` the second time, and it suggests the same base name with that extension each time

#### Scenario: Desktop: the dialog suggests the title
- **WHEN** in the desktop app the title of the document is "Plan 2027", the window holds `workshop.ttufx`, and the user confirms the Export dialog with the format SVG, with the dialogs stubbed
- **THEN** the save dialog suggests the name `Plan 2027.svg`

#### Scenario: Desktop: the dialog suggests the saved file when there is no title
- **WHEN** in the desktop app the document has no title, the window holds `workshop.ttufx`, and the user confirms the Export dialog with the format PNG, with the dialogs stubbed
- **THEN** the save dialog suggests the name `workshop.png`

#### Scenario: Desktop: a document never saved suggests TimeToUnfix
- **WHEN** in the desktop app a new window holds an untitled document that was never saved, and the user confirms the Export dialog with the format SVG, with the dialogs stubbed
- **THEN** the save dialog suggests the name `TimeToUnfix.svg`

#### Scenario: The shell writes the bytes the page built
- **WHEN** in the desktop app the user exports an SVG and the dialog answers a path
- **THEN** the file at that path holds exactly the bytes of the SVG that the page built, and it parses as XML

#### Scenario: A name without the extension gets it
- **WHEN** the user exports a PNG and the dialog answers a path whose name is `slide`
- **THEN** the file is written as `slide.png`

#### Scenario: The page never receives a path from an export
- **WHEN** the user exports an SVG and the page reads every value the host gave it
- **THEN** none contains the path or the folder of the file, and the name is the file name alone

#### Scenario: A canceled dialog writes nothing
- **WHEN** the user confirms the Export dialog and cancels the native dialog
- **THEN** no file is written, no window is opened, and the document, its history and the name of its file are as they were

#### Scenario: A write that fails leaves the previous file
- **WHEN** a file of the chosen name exists, the write of the export fails, and the page reports the failure
- **THEN** the previous file is intact and an alert says that the file could not be written

#### Scenario: A malformed call is ignored
- **WHEN** the page calls the export function with a format `pdf`, with a suggested name that holds a folder, or with bytes of the wrong kind
- **THEN** the call fails or does nothing, no dialog is shown and no file is written

#### Scenario: The sender is checked
- **WHEN** a frame that is not the page of the application calls the export function
- **THEN** the call is ignored, no dialog is shown and no file is written

## ADDED Requirements

### Requirement: The menu commands reach the board while the cards dialog is open

The system SHALL let the commands of the application menu act on the window while its cards dialog is open (see `unfix-cards`), because that dialog does not silence the board: the Edit commands (Undo, Redo, Copy, Cut, Paste, Duplicate, Select All, Group and Ungroup) act on the board, the View menu switches the language of the window, and the Help menu opens the Help dialog, which replaces the cards dialog. A menu command SHALL do what it does with the dialog closed, with the same undo steps. A modal dialog of the page SHALL still silence them, as before.

#### Scenario: Desktop: Undo from the Edit menu works while the cards dialog is open
- **WHEN** in the desktop app the user opens the cards dialog, adds a card and chooses Undo in the Edit menu
- **THEN** the card is removed, one step is left to redo, and the cards dialog is still open

#### Scenario: Desktop: Copy and Paste from the Edit menu work while the cards dialog is open
- **WHEN** in the desktop app the cards dialog is open and a card is selected, and the user chooses Copy and then Paste in the Edit menu
- **THEN** the document holds two cards, the pasted card is selected and the cards dialog is still open

#### Scenario: Desktop: the language menu reaches the open cards dialog
- **WHEN** in the desktop app the cards dialog is open in English and the user chooses French in the Language submenu of the View menu
- **THEN** the dialog is still open and its tabs and thumbnails are named in French

#### Scenario: Desktop: Help from the menu replaces the cards dialog
- **WHEN** in the desktop app the cards dialog is open and the user chooses Help in the Help menu
- **THEN** the Help dialog is open, the cards dialog is closed, and no other window exists
