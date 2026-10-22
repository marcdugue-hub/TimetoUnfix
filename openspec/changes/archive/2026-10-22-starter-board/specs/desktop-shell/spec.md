# Spec Delta

## MODIFIED Requirements

### Requirement: Windows are real windows that know their file

The system SHALL open a document in a new application window, to which the shell hands the document without delay and without any dependence on a browser's popup rules, so that the answer is never `blocked`. A new window that was not opened for a document SHALL start on the starting board of `starter-board`, not on an empty document. When the test hook is on, such a window SHALL start blank, so that a test controls its document from an empty board. The title of a window that has a file SHALL name that file.

#### Scenario: Open gives a real window

- **WHEN** the user opens a valid file through the native dialog
- **THEN** a second application window shows the document of the file and the first window is unchanged

#### Scenario: A window is never blocked

- **WHEN** the user opens a valid file ten times in a row
- **THEN** ten windows are opened, the alert for a blocked window is never shown, and each shows the document of the file

#### Scenario: A window opened without a document starts blank

- **WHEN** the application starts with the test hook on and no document
- **THEN** the window holds a new, empty document and its title is the name of the application

#### Scenario: A window opened without a document starts on the starting board

- **WHEN** the application starts normally, with no document and no test hook
- **THEN** the window holds the starting document of `starter-board`, one Fully Integrated Base, and its title is the name of the application

#### Scenario: The title names the file

- **WHEN** a file named `plan.ttufx` is opened, and then saved as `other.ttufx`
- **THEN** the title of the new window names `plan.ttufx` after the open and `other.ttufx` after the save
