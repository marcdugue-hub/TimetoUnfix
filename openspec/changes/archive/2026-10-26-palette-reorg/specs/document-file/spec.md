# Spec Delta

## ADDED Requirements

### Requirement: The old Turf kind still opens

The system SHALL keep the kind `turf` of the documents written before this change among the definitions, so that a `.ttufx` file that holds a shape of that kind still opens, with the shape drawn as the grey band with the fence of its definition. The kind SHALL be a defined kind and SHALL NOT be an unknown kind in the sense of "Files that are refused": the file SHALL open, with no alert and without changing the shape. Opening the old kind SHALL NOT convert it, SHALL NOT be an undo step and SHALL NOT put anything in the history. Saving a document that still holds the old kind SHALL write the kind `turf` again, character for character, so that a file opened and saved without a gesture is written as it was, and two saves of the same document at the same time SHALL still give the same bytes. When the user chooses one of the four Turf types with the Turf toolbar (see `shape-toolbar`), the change of kind SHALL be one undo step and SHALL be written like the kind of any shape, so that the next save holds the new type and the file opens with it. The format version SHALL stay 1, and no field SHALL be added to the document or to the file for this change.

#### Scenario: A file with the old Turf kind opens
- **WHEN** the user opens a `.ttufx` file whose document holds a shape of the kind `turf`
- **THEN** the file opens in a new window, the shape is drawn as a grey band with the fence, and no alert is shown

#### Scenario: The old Turf kind is not an unknown kind
- **WHEN** the user opens a file whose document holds a shape of the kind `turf`
- **THEN** the file is not refused, and no window is left unopened

#### Scenario: Opening the old Turf converts nothing
- **WHEN** a file whose document holds a shape of the kind `turf` is opened and the user presses undo
- **THEN** nothing changes: the shape is still of the kind `turf`, and the history of the new window is empty

#### Scenario: The old Turf kind is kept on save
- **WHEN** a file whose document holds a shape of the kind `turf` is opened and saved again without touching the shape
- **THEN** the `document.json` of the new file holds the kind `turf` for that shape, and an undo does nothing

#### Scenario: A converted Turf is written with its type
- **WHEN** a file whose document holds a shape of the kind `turf` is opened, the shape is selected, the user presses the "House Turf" button, and the document is saved
- **THEN** the `document.json` of the file holds the kind of the House Turf for that shape, and opening the file again gives a House Turf

#### Scenario: Saving the old Turf is repeatable
- **WHEN** the clock is fixed and a document that holds a shape of the kind `turf` is saved twice
- **THEN** the two files are byte for byte identical, and both hold the kind `turf`
