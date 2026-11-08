## ADDED Requirements

### Requirement: Exporting all pages uses the native folder chooser of the shell

The system SHALL show, for an export of all pages (see "The All pages checkbox exports every page, one file each" in `export`), the native folder chooser of the operating system, attached to the window that asked, that chooses one folder and may create one, opened in the folder of the file of the window when the window has a file, with a title and a confirm button in the language of the window (see `i18n`): "Export all pages" and "Export" in English, "Exporter toutes les pages" and "Exporter" in French. The page SHALL give the shell, in one call, the list of the files (for each, a file name alone and the bytes the page built) and the format (`svg` or `png`), and nothing else. The shell SHALL write every file of the list into the chosen folder, under its name, in the order of the list, without reading, interpreting or altering the bytes; a file of the same name already in the folder SHALL be replaced, and each file SHALL be written in a way that leaves a previous file of the same name intact when its write fails. A write that fails SHALL stop the writing at that file: the files written before it stay, no later file is written, and the shell SHALL answer the names written and the name of the file that failed. The shell SHALL give the page back only file names, never a path, a folder or a reference to the file system (see "The page is isolated from the system"). A folder chooser that is canceled SHALL write nothing and change nothing. An export of all pages SHALL NOT become the file of the window, SHALL NOT be added to the recent files, SHALL NOT change the title of the window and SHALL NOT change its modified state. The shell SHALL ignore a call that does not come from its own page, and SHALL refuse, writing nothing and showing no chooser, a call whose list is empty or holds more than 1 000 files, whose format is other than `svg` and `png`, a file whose name is not a file name alone or does not end with the extension of the format, two files whose names are equal without regard to case, bytes of the wrong kind, or a file larger than 512 MiB (536 870 912 bytes). The policy of the page is not widened (see "Exporting widens no policy of the page").

#### Scenario: Desktop: All pages asks for a folder and writes one file per page
- **WHEN** in the desktop app a document titled "Plan" holds the pages "Today" and "Target", each with a shape, the user checks All pages, confirms the Export dialog with the format SVG, and the stubbed folder chooser answers a folder
- **THEN** the folder chooser was shown once, attached to the window, choosing a folder, with the title "Export all pages", no save dialog was shown, and the folder holds exactly `Plan-Today.svg` and `Plan-Target.svg`, each holding the bytes of the SVG the page built for its page and parsing as XML

#### Scenario: Desktop: the folder chooser opens beside the file of the window
- **WHEN** in the desktop app the window holds `workshop.ttufx` and the user exports all pages
- **THEN** the folder chooser starts in the folder of `workshop.ttufx`

#### Scenario: Desktop: a canceled folder chooser writes nothing
- **WHEN** in the desktop app the user confirms an export of all pages and cancels the folder chooser
- **THEN** no file is written, the Export dialog is closed, no alert is shown, and the document, its history, its modified state and the name of the file of the window are as they were

#### Scenario: Desktop: a file of the same name is replaced
- **WHEN** in the desktop app the chosen folder already holds a file `Plan-Today.svg` and the user exports all pages of a document titled "Plan" whose first page is "Today"
- **THEN** `Plan-Today.svg` holds the new SVG and no other file of that name was created

#### Scenario: Desktop: a folder that cannot be written is reported
- **WHEN** in the desktop app the chosen folder cannot be written and the user exports all pages of a document titled "Plan" whose pages are "Today" and "Target"
- **THEN** an alert says `Plan-Today.svg: The export could not be written.`, no file was written in the folder, and the document is as it was

#### Scenario: Desktop: an export of all pages is not a save
- **WHEN** in the desktop app a window holds `plan.ttufx` and the user exports all pages into a folder
- **THEN** the window is still named `plan.ttufx`, its title shows no dot, and the recent files hold none of the exported files

#### Scenario: Desktop: the French folder chooser
- **WHEN** in the desktop app the document of the window is in French and the user exports all pages
- **THEN** the folder chooser has the title "Exporter toutes les pages"

#### Scenario: The page never receives a path from an export of all pages
- **WHEN** the user exports all pages into a folder and the page reads every value the host gave it
- **THEN** none contains the path of the folder or of a file, and every name is a file name alone

#### Scenario: A malformed export of all pages is refused
- **WHEN** the page calls the function of the export of all pages with an empty list, with a format `pdf`, with a name that holds a folder, with a name without the extension of the format, with the two names `a.svg` and `A.svg`, or with bytes of the wrong kind
- **THEN** each call fails, no folder chooser is shown and no file is written

#### Scenario: The sender of an export of all pages is checked
- **WHEN** a frame that is not the page of the application calls the function of the export of all pages
- **THEN** the call is ignored, no folder chooser is shown and no file is written

### Requirement: Pages leave the window title and the close question as they are

The system SHALL compose the title of a window from the title of its document or the name of its file, the modified dot and the name of the application, as "The document title reaches the window title" and "A modified window shows it in its title" say, and SHALL never put the name of a page or the position of the current page in it: a switch of page SHALL leave the title as it was, and a page operation SHALL change it only by the modified dot. A page operation that records an undo step (create, rename, delete, duplicate, reorder, see `pages`) SHALL make the window modified, so that closing it asks as "Closing a modified window asks" says; a switch of page alone SHALL NOT. Save from the question SHALL write every page, in their order, with their names.

#### Scenario: Desktop: switching the page leaves the window title
- **WHEN** in the desktop app a window holds `plan.ttufx`, whose document is titled "Plan 2027" and holds two pages, and the user switches to the second page
- **THEN** the title of the window is still exactly "Plan 2027 - TimeToUnfix"

#### Scenario: Desktop: a renamed page does not reach the window title
- **WHEN** in the desktop app a window holds `plan.ttufx`, whose document is titled "Plan 2027", and the user creates a page and renames it "Target"
- **THEN** the title of the window is "• Plan 2027 - TimeToUnfix" and holds neither "Target" nor "Page 2"

#### Scenario: Desktop: closing a window after a page operation asks
- **WHEN** in the desktop app a window holds `plan.ttufx` with one page, the user creates a page, closes the window and answers Don't Save
- **THEN** exactly one dialog with the answers Save, Don't Save and Cancel was shown, attached to that window, the window is closed, and `plan.ttufx` still holds one page

#### Scenario: Desktop: a page switch alone closes without asking
- **WHEN** in the desktop app the user opens a file of two pages, switches to the second page and closes the window
- **THEN** no dialog is shown and the window is closed

#### Scenario: Desktop: Save in the question keeps the pages
- **WHEN** in the desktop app a window holds `plan.ttufx` with one page named "Page 1", the user creates a page, renames it "Target", moves it before "Page 1", closes the window and answers Save
- **THEN** `plan.ttufx` holds two pages, "Target" then "Page 1", and the window is closed
