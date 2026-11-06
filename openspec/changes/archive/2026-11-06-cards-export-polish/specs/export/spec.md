## ADDED Requirements

### Requirement: The suggested name of an export follows the document

The system SHALL build the bytes of the file in the page and hand them to the host with a suggested file name, and the host SHALL only write them (see `desktop-shell`). The suggested name SHALL be the base name followed by `.svg` or `.png` for the chosen format. The base name SHALL be the title of the document (see `document-properties`) when it is not empty after trimming; otherwise the name of the file the document was saved in or opened from, without its extension (the part after the last dot, when the name has a dot that is not its first character); otherwise `TimeToUnfix`, for a document that was never saved and has no title. The characters that a file name cannot hold on the three systems (`\`, `/`, `:`, `*`, `?`, `"`, `<`, `>` and `|`) and the control characters in the base name SHALL be replaced by a hyphen, the result SHALL be trimmed, and it SHALL be cut to 120 characters, in that order; a base name that is empty after that falls back to the next source. In the web build the host SHALL download the file under that name. In the desktop app the host SHALL show the native save dialog with that name, attached to the window that asked. The page SHALL never receive a path. A dialog that the user cancels SHALL write nothing and change nothing, and a file that cannot be written SHALL be reported with a message in the language of the interface, without changing the document. An export SHALL NOT change the file of the window, SHALL NOT be added to the recent files and SHALL NOT change the name of the window. The Export dialog SHALL stay open while the file is being built and written, with its controls disabled, and SHALL close when the host has written the file or when the user has canceled the native dialog.

#### Scenario: The name is the title and the extension
- **WHEN** the title of the document is "Plan 2027" and the user exports an SVG and then a PNG
- **THEN** the host receives a file named `Plan 2027.svg` and then a file named `Plan 2027.png`

#### Scenario: A document without a title takes the name of its saved file
- **WHEN** the document has no title, was saved as `workshop.ttufx`, and the user exports an SVG
- **THEN** the host receives a file named `workshop.svg`

#### Scenario: A document opened from a file takes its name
- **WHEN** the document has no title, was opened from `team.ttufx`, and the user exports a PNG
- **THEN** the host receives a file named `team.png`

#### Scenario: The title wins over the file name
- **WHEN** the title of the document is "Plan 2027", it was saved as `workshop.ttufx`, and the user exports an SVG
- **THEN** the host receives a file named `Plan 2027.svg`

#### Scenario: A document never saved and untitled is named TimeToUnfix
- **WHEN** the document has no title and was never saved or opened from a file, and the user exports an SVG
- **THEN** the host receives a file named `TimeToUnfix.svg`

#### Scenario: A title of spaces counts as no title
- **WHEN** the title of the document is three spaces, it was saved as `workshop.ttufx`, and the user exports an SVG
- **THEN** the host receives a file named `workshop.svg`

#### Scenario: A file name with several dots loses only its last extension
- **WHEN** the document has no title, was saved as `plan.v2.ttufx`, and the user exports a PNG
- **THEN** the host receives a file named `plan.v2.png`

#### Scenario: A title with forbidden characters is cleaned
- **WHEN** the title of the document is `Q1/Q2: plan?` and the user exports a PNG
- **THEN** the host receives a file named `Q1-Q2- plan-.png`

#### Scenario: A long title is cut
- **WHEN** the title of the document is 150 letters and the user exports an SVG
- **THEN** the host receives a file whose base name is the first 120 letters, followed by `.svg`

#### Scenario: A canceled native dialog writes nothing
- **WHEN** in the desktop app the user confirms the Export dialog and cancels the native save dialog
- **THEN** no file is written, the document, its history and the name of the file of the window are as they were, and the Export dialog is closed

#### Scenario: A file that cannot be written is reported
- **WHEN** the host fails to write the export file
- **THEN** an alert written in the language of the interface says that the file could not be written, the Export dialog is closed, and the document is as it was

#### Scenario: An export is not a save
- **WHEN** in the desktop app a window holds `plan.ttufx`, the user exports a PNG, and the native dialog answers a path whose name is `plan.png`
- **THEN** the window is still named `plan.ttufx`, a Save writes into `plan.ttufx`, and the recent files hold no `plan.png`

## REMOVED Requirements

### Requirement: The file is given to the host with a suggested name
**Reason**: The name proposed for an export was the title or the fixed word `diagram`; it now falls back to the name of the saved file and then to `TimeToUnfix` (issue #132). The requirement is restated, with the same host contract, the same cancellation and failure behavior and the same cleaning rules, under a name that says what it decides.
**Migration**: See "The suggested name of an export follows the document".
