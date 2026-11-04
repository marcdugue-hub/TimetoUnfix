## MODIFIED Requirements

### Requirement: The window title shows the title of the document

The system SHALL show the title of the document in the title of the window when the document has
one, as the title, then the name of the application, separated by " - ", so that a documented board
is recognizable in the window list. Without a title the window SHALL keep the title it had before:
the name of its file then the name of the application in the desktop app, the name of the
application in the web build (see `desktop-shell`). The window title SHALL follow a title applied in
the dialog and the open of a file whose manifest names one, at once and without a reload, and
removing the title SHALL give the window back the title it had before. In the web build the page
SHALL set `document.title`. Changing the window title SHALL change nothing in the document, its
history, its selection or its camera.

#### Scenario: The window title follows the title

- **WHEN** in the web build the user sets the Title to "Plan 2027" and presses Apply
- **THEN** the title of the page is "Plan 2027 - TimeToUnfix"

#### Scenario: Removing the title restores the window title

- **WHEN** the page shows the title "Plan 2027 - TimeToUnfix", the user erases the Title and presses Apply
- **THEN** the title of the page is "TimeToUnfix"

#### Scenario: An opened file names the window

- **WHEN** a file whose manifest names the title "Plan 2027" is opened in the web build
- **THEN** the title of the new page is "Plan 2027 - TimeToUnfix", and the page where the file was opened keeps its own title

