## MODIFIED Requirements

### Requirement: Files that are refused

The system SHALL refuse to open a file written with a format version newer than the one it knows, and SHALL refuse a file that is not a valid `.ttufx`: not a ZIP archive, missing `manifest.json` or `document.json`, a manifest or document that cannot be read, a shape of a kind that has no definition, or an asset that is declared but missing or whose content does not match its declared identity, or a shape that names an asset the document does not declare, a version 2 document that holds no page, a version 2 document that also holds a top-level `shapes` or `groups` field (in version 2 the shapes and the groups live only inside `pages`, whatever the value of that field, an empty list included; a version 1 file, with top-level `shapes` and no `pages`, still opens as one page), two pages with one id, or two shapes or two groups with one id (on one page or on two). The file SHALL be checked before a window is opened. A refused file SHALL open no window and SHALL leave the current document, history, selection and camera exactly as they were. The user SHALL be told in an alert, in the interface language, in the window where they asked to open it, whether the file comes from a newer version or is not a valid document.

#### Scenario: A file from a newer format is refused
- **WHEN** the user opens a file whose manifest has a format version greater than 2
- **THEN** an alert says that the file was written by a newer version of the application, no window is opened, and the document is unchanged

#### Scenario: A file that is not an archive is refused
- **WHEN** the user opens a file that is not a ZIP archive
- **THEN** an alert says that the file is not a valid document, no window is opened, and the document is unchanged

#### Scenario: A file without a document is refused
- **WHEN** the user opens an archive that has a manifest but no `document.json`
- **THEN** an alert says that the file is not a valid document, no window is opened, and the document is unchanged

#### Scenario: A file with an unknown kind is refused
- **WHEN** the user opens a file whose document holds a shape of a kind that is not defined
- **THEN** an alert says that the file is not a valid document, no window is opened, and the document is unchanged

#### Scenario: A file with a missing asset is refused
- **WHEN** the user opens a file whose document declares an asset that is not in the archive
- **THEN** an alert says that the file is not a valid document, no window is opened, and the document is unchanged

#### Scenario: A file whose image names an undeclared asset is refused
- **WHEN** the user opens a file in which a shape of the kind `image` names an asset that the document does not declare
- **THEN** an alert says that the file is not a valid document, no window is opened, and the document is unchanged

#### Scenario: A refused file leaves the session untouched
- **WHEN** a shape is selected, the history holds a step, and the user opens a refused file
- **THEN** the shape is still selected and undo still reverts the step

#### Scenario: The alert goes away
- **WHEN** the alert of a refused file is shown and the user opens a valid file
- **THEN** the alert is no longer shown in the window where the user asked

#### Scenario: A version 2 document without a page is refused
- **WHEN** the user opens a file whose manifest has a format version of 2 and whose `document.json` holds an empty list of pages
- **THEN** an alert says that the file is not a valid document, no window is opened, and the document is unchanged

#### Scenario: A file with two pages of one id is refused
- **WHEN** the user opens a file whose `document.json` holds two pages with the same id
- **THEN** an alert says that the file is not a valid document, no window is opened, and the document is unchanged

#### Scenario: A file with one shape id on two pages is refused
- **WHEN** the user opens a file whose `document.json` holds a shape `base-1` on the first page and another shape `base-1` on the second page
- **THEN** an alert says that the file is not a valid document, no window is opened, and the document is unchanged

#### Scenario: A version 2 document with shapes outside its pages is refused
- **WHEN** the user opens a file whose manifest has a format version of 2 and whose `document.json` holds a valid list of pages and also a top-level list `shapes` with a Base
- **THEN** an alert says that the file is not a valid document, no window is opened, and the document is unchanged

#### Scenario: A version 2 document with groups outside its pages is refused
- **WHEN** the user opens a file whose manifest has a format version of 2 and whose `document.json` holds a valid list of pages and also a top-level list `groups`
- **THEN** an alert says that the file is not a valid document, no window is opened, and the document is unchanged
