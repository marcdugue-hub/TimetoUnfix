## MODIFIED Requirements

### Requirement: Content of the file

The file SHALL be a single ZIP archive containing, at its root: `manifest.json`, `document.json` and `README.md`, and an `assets/` folder when the document carries assets. The manifest SHALL record the format version (an integer, 1 for this change), the version of the application that wrote the file, the creation time and the last modification time (ISO 8601, UTC), and the author and the title when they are known. The creation time SHALL be set the first time the document is saved and kept by every later save, including after the file is opened again. The author and the title SHALL be kept as read when a file is opened and written back as they were; the application never invents them. `README.md` SHALL describe the format for a person who opens the archive, and SHALL name the application that wrote it, TimeToUnfix, in its first line; the application SHALL never read it back. The document SHALL hold no text meant for the interface.

#### Scenario: The file is a ZIP with the expected entries
- **WHEN** the user saves a document with one shape and the downloaded file is read as a ZIP archive
- **THEN** it holds `manifest.json`, `document.json` and `README.md`, and no `assets/` folder

#### Scenario: The manifest records the format and the writer
- **WHEN** a document is saved
- **THEN** the manifest has a format version of 1, a non-empty application version, and a creation time equal to its modification time

#### Scenario: The creation time is kept by later saves
- **WHEN** a document is saved at one time, opened again, and saved at a later time
- **THEN** the second file has the creation time of the first and the later time as its modification time

#### Scenario: Author and title are carried through
- **WHEN** a file whose manifest names an author and a title is opened and saved again
- **THEN** the new manifest names the same author and the same title

#### Scenario: Author and title are not invented
- **WHEN** a new document is saved
- **THEN** the manifest has neither an author nor a title

#### Scenario: The README is for people only
- **WHEN** the text of `README.md` is changed inside a saved file and that file is opened
- **THEN** the document opens and equals the one that was saved

#### Scenario: The README names the application
- **WHEN** a document is saved and the `README.md` of the file is read
- **THEN** its first line is `# TimeToUnfix document`, and no line of it says `unFIX board`

