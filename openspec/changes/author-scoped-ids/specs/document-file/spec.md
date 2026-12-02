## ADDED Requirements

### Requirement: Ids of an older file are kept

The system SHALL open a file whose ids have the plain form (`<kind>-<n>`, `group-<n>`, `page-<n>`) or any other form with every id unchanged, and SHALL issue the ids of the shapes, groups and pages created after opening in the form of the author seed of the session (see "New ids carry the author seed of the session" in `board-core`), from the saved counter. Saving and opening again SHALL keep every id, of either form, and the counter. The author seed SHALL NOT be written in the file, and the format version and the fields of `document.json` SHALL NOT change.

#### Scenario: An older file opens with its ids
- **WHEN** a file holding a Base `base-1`, a group `group-2` and a page `page-3`, written before this change, is opened
- **THEN** the opened document holds `base-1`, `group-2` and `page-3` with their contents

#### Scenario: A new shape in an older file takes the seed
- **GIVEN** a page whose session has the author seed `ab`
- **WHEN** a file holding `base-1` with a counter at 5 is opened and the user creates a Base in the new window
- **THEN** the new Base has the id `base-ab-5` and `base-1` is unchanged

#### Scenario: Both forms survive a save and an open
- **WHEN** a document holding `base-1` and `base-ab-5` is saved and the file is opened again
- **THEN** the opened document holds `base-1` and `base-ab-5`, the same counter, and no author seed in the file
