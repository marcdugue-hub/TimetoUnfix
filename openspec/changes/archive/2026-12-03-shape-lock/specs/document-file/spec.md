## ADDED Requirements

### Requirement: The lock of an element travels in the file

The system SHALL write the lock of an element (see `shape-lock`) in `document.json`, in an optional `locked` field of its shape holding `true`, and SHALL write it only when the element is locked: an unlocked element SHALL be written with no `locked` field, so that a document with no locked element is written exactly as before this change and the format version does not change. On reading, `true` SHALL read as locked, and an absent field, `false` or a value that is not a boolean SHALL read as unlocked, without refusing the file; a file written before this change SHALL open with every element unlocked. The field SHALL NOT change any other field of the shape. Saving SHALL stay repeatable: two saves of the same document at the same time SHALL give the same bytes, with or without a lock.

#### Scenario: A lock survives a save and an open
- **WHEN** a Post-it, a connector and a frame are locked, a free text is not, and the user saves the document and opens the file
- **THEN** the opened Post-it, connector and frame are locked and show a padlock, and the free text is unlocked

#### Scenario: An unlocked element writes no lock field
- **WHEN** the user saves a document whose Post-it is unlocked
- **THEN** the shape of the Post-it in `document.json` has no `locked` field

#### Scenario: An older file opens unlocked
- **WHEN** a `.ttufx` file written before this change, holding a Base, a Post-it and a connector, is opened
- **THEN** no element is locked and the user can drag the Post-it

#### Scenario: A lock that is not a boolean reads as unlocked
- **WHEN** a `.ttufx` file whose Post-it holds `"locked": "yes"` is opened
- **THEN** the document opens and the Post-it is unlocked
