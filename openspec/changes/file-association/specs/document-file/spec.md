# Spec Delta

## ADDED Requirements

### Requirement: The host remembers the recent files

The desktop host SHALL keep the list of the recent files of the user in a file of its own, in the
user data folder of the application, and SHALL NOT write it into the document, into the `.ttufx` file
or into anything the page can read: the list is the shell's memory, the page still holds no path
(decision 0018), the format version stays 1 and the file of a document is unchanged by it. The list
SHALL hold at most ten files, most recent first, each file once: a file that the shell opens for the
user — through the Open dialog, through an entry of the recent files, or because the system handed it
to the application — and a file that Save or Save As writes SHALL go to the top of the list, and a
file already there SHALL move to it. A dialog that the user cancels, a write that fails and a file
that the application refuses SHALL change no entry, because nothing was opened or written. A path
that the shell cannot read when the user chooses it SHALL leave the list (see `desktop-shell`, "The
File menu opens the recent files"). The list SHALL survive a restart of the application, so that the
files of a previous session are still there. The web build SHALL NOT be concerned: it has no user
data folder and no recent files, and no window of it holds a path.

#### Scenario: An opened file enters the recent files

- **WHEN** in the desktop app the user opens `plan.ttufx` through the Open dialog
- **THEN** the list of the shell in the user data folder holds the path of `plan.ttufx`, and the opened `.ttufx` file holds no path and no list

#### Scenario: A saved file enters the recent files

- **WHEN** in the desktop app the user saves a new document as `plan.ttufx`, then saves it as `other.ttufx`
- **THEN** the list holds `other.ttufx` first and `plan.ttufx` second

#### Scenario: The list keeps the ten latest files

- **WHEN** in the desktop app the user opens eleven different files in a row
- **THEN** the list holds ten files, the ten latest, most recent first, and the first of them is gone

#### Scenario: A canceled save changes no recent file

- **WHEN** the list holds `plan.ttufx` and the user chooses Save As in a window and cancels the dialog
- **THEN** the list still holds exactly `plan.ttufx`

#### Scenario: A failed save changes no recent file

- **WHEN** the list holds `plan.ttufx` and the user chooses Save As and the dialog answers a path in a folder that does not exist
- **THEN** the alert says that the file could not be saved and the list still holds exactly `plan.ttufx`

#### Scenario: A refused file enters no recent file

- **WHEN** the user chooses Open and the dialog answers a file that is not a valid document
- **THEN** the alert says that the file is not a valid document and the list is unchanged

#### Scenario: The recent files survive a restart

- **WHEN** the user opens two files, quits the application, and starts it again
- **THEN** the Open Recent submenu of the new instance holds the two files, the one opened last first
