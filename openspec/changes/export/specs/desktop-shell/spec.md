# Spec Delta

## ADDED Requirements

### Requirement: Export uses the native save dialog of the shell

The system SHALL show, for an export (see `export`), the native save dialog of the operating system, attached to the window that asked, with a filter for the extension of the chosen format (`svg` or `png`) and the name that the page suggests, and SHALL write the bytes that the page gives it into the file that the user chooses. The page SHALL give the shell the bytes of the file, a format (`svg` or `png`) and a suggested name, and nothing else; the shell SHALL NOT read a file, SHALL NOT interpret or alter the bytes, and SHALL give the page back the name of the file that was written, the file name alone, and no path, no folder and no reference to the file system, as for Save (see "The page is isolated from the system"). A path that is chosen without the extension of the format SHALL get it. A file SHALL be written in a way that leaves a previous file of the same name intact when the write fails. An export SHALL NOT become the file of the window, SHALL NOT be added to the recent files, SHALL NOT change the title of the window and SHALL NOT change its modified state. A dialog that is canceled SHALL write nothing and change nothing. The shell SHALL ignore a call that does not come from its own page, SHALL ignore a call whose arguments are of the wrong kind, a format other than `svg` and `png` or a suggested name that is not a file name alone, and SHALL write no file larger than 512 MiB (536 870 912 bytes): such a call fails and writes nothing. The dialog title and the names of the two filters SHALL follow the language of the window (see `i18n`).

#### Scenario: The dialog offers the chosen format
- **WHEN** in the desktop app the user confirms the Export dialog with the format PNG and then with the format SVG, with the dialogs stubbed
- **THEN** the save dialog is shown once each time, attached to the window, with a filter for the extension `png` the first time and `svg` the second time, and it suggests the name of the document with that extension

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

### Requirement: The File menu opens the Export dialog

The system SHALL put an **Export** command in the File menu of the desktop app, immediately after Save As, with the accelerator `CmdOrCtrl+Shift+E` shown and not registered, in the pattern of the other commands (`electron/menu-template.ts`, with its test): the key goes to the page of the focused window, whose own handler opens the dialog, so the command has one path and never opens two dialogs. Choosing the entry with the mouse SHALL press its key in the focused window. The entry SHALL be written "Export" in English and "Exporter" in French, with the same rule of language as the rest of the menu. The shell has no knowledge of the content of the document, so the entry stays enabled whatever the document holds; on an empty document the page SHALL ignore the key (see `export`). Choosing it SHALL open no application window, SHALL change nothing in the document, the selection or the history, and SHALL add no undo step.

#### Scenario: Export from the File menu opens the dialog
- **WHEN** in the desktop app a window holds a Crew bar and the user chooses Export in the File menu
- **THEN** the Export dialog opens in the focused window, no other application window exists, and the document and the history are unchanged

#### Scenario: The File menu shows Export after Save As
- **WHEN** the application menu is read
- **THEN** the item that follows Save As in the File menu is Export, it shows `CmdOrCtrl+Shift+E`, and it does not register its accelerator

#### Scenario: The French File menu names Export
- **WHEN** the application starts on a host whose locale is French
- **THEN** the entry of the File menu is written "Exporter"

#### Scenario: The menu entry opens one dialog
- **WHEN** in the desktop app the user chooses Export in the File menu twice
- **THEN** exactly one Export dialog is open in the window

#### Scenario: The menu entry on an empty document does nothing
- **WHEN** in the desktop app the focused window holds no shape and the user chooses Export in the File menu
- **THEN** no dialog opens and no window is created

### Requirement: Exporting widens no policy of the page

The system SHALL NOT widen the Content Security Policy of the page for the export: the policy SHALL be the one that "The page may show images from its own blobs and from nowhere else" states, with the directives it has before this change. The export of an SVG and the rasterization of a PNG SHALL work under that policy in the desktop app, with the fonts and the pictures embedded in the file itself, and SHALL load nothing from the network, from a `data:` address of the page or from a file.

#### Scenario: The policy is as it was
- **WHEN** the Content Security Policy of the page is read after this change
- **THEN** its image directive still lists `'self'` and `blob:` only, its font directive lists `'self'` only, and every other directive is as before this change

#### Scenario: A PNG is exported under the policy
- **WHEN** in the desktop app the user exports a PNG of a document with a Post-it in the font Lora and an imported image
- **THEN** a file is written, it decodes as a PNG, the text is drawn in Lora in it, the picture is drawn in it, and the page reports no policy violation
