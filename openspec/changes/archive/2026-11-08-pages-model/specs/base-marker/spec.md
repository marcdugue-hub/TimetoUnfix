# Spec Delta

## Purpose

Only the wording about the format version changes: an additive rule keeps the format version, which is 2 with the pages (see `document-file`).

## MODIFIED Requirements

### Requirement: The mode is a function of the box and nothing is stored

The system SHALL read the mode of a Base from its box alone and SHALL NOT write it in the document: no field SHALL record it, the document and the file SHALL hold only the position and the size of the shape, and the format version SHALL NOT change. The mode SHALL follow the size whatever changed it — a resize, a composition command or a file — so that a document opened with a Base under the threshold draws a marker, whose box is 64 by 64 once opened (see `document-file`). A copy, a duplicate, a paste, a save and an open SHALL keep a marker as they keep a size, and no command SHALL refuse a marker. The mode SHALL be decided by one rule of the editor, which the drawing, the rules and the legend change that follows read, so that no rule names the kind of the shape.

#### Scenario: No field records the mode
- **WHEN** the user shrinks a Base under the threshold and the document is read
- **THEN** the shape holds the same fields as before, with its new width and height, and no field says that it is a marker

#### Scenario: A duplicated marker is a marker
- **WHEN** the user duplicates a marker and pastes it
- **THEN** the copy is drawn as a marker, with the same name and the same size

#### Scenario: A saved marker opens as a marker
- **WHEN** the user saves a document that holds a 64 by 64 marker and a fresh page opens the file
- **THEN** the shape is 64 by 64 and it is drawn as a ring with its name below

#### Scenario: A composition command that takes a Base under the threshold makes a marker
- **WHEN** the user presses "Same width" on an empty 416 by 400 Base with a reference Base that is 80 wide
- **THEN** the Base is 64 by 64 around the center of the box the command gave it, and it is drawn as a marker (see `selection-composition`)
