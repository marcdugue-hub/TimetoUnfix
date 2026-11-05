## ADDED Requirements

### Requirement: A window opened without a file starts on one Strongly Aligned Base

The system SHALL start a window that is opened without a file (the first launch, a new empty window, a click on the Dock icon of a macOS application that has no window, and the web build) on a document holding exactly one shape: a Strongly Aligned Base (the `baseStronglyAligned` row of the table of definitions, not the Fully Integrated `base` row; its long-dash outline is the one of `unfix/02-lire-le-schema.md`, V8), at the default size of that row (416 by 400), with no parent, no member and no label. The document SHALL hold no other shape, no member of another Base, and the former two-Base demonstration content SHALL NOT be present; its undo history SHALL be empty. The starting document SHALL record no language, so its window speaks English (see `i18n`). A window opened on a file SHALL show exactly the document of that file and SHALL NOT receive the starting Base. When the page is opened with the test hook (`?e2e=1`) and without the opt-in for the production start (`&starter=1`), it SHALL start on an empty document with the default camera.

#### Scenario: A fresh window holds one Strongly Aligned Base

- **WHEN** a window is opened without a file
- **THEN** the board shows exactly one Base of the Strongly Aligned type (long-dash outline), of 416 by 400, in view in the visible board area, with no member and no label, and the undo history is empty

#### Scenario: Opening a file does not add the Base

- **WHEN** the user opens a file that holds two shapes in a window that started on the starting document
- **THEN** the new window shows exactly those two shapes, with no starting Base of any type, and its undo history is empty

#### Scenario: The test hook mode starts on an empty document

- **WHEN** the page is opened with `?e2e=1` alone
- **THEN** the board holds no shape and the camera is at its default position

## MODIFIED Requirements

### Requirement: The starting Base is initial state, never an undo step

The starting Base SHALL be part of the document without adding an undo step: undo at start SHALL do nothing. The Base SHALL be editable, deletable and saved like any other shape: deleting it SHALL be one undo step, and undo SHALL bring it back with the same identity, position and size. Save SHALL write it into the file, and a window opened on that file SHALL read it back as the same shape. The starting Base SHALL NOT disturb the numbering of identities: the next shape that the user creates SHALL be numbered exactly as after any first shape of the document.

#### Scenario: Undo at start does nothing

- **WHEN** the board has just started on the starting document and the user presses the undo shortcut
- **THEN** the Base is still there at the same position, the document and the camera are unchanged, and the undo history is still empty

#### Scenario: A deleted starting Base comes back by undo

- **WHEN** the user clicks the outline of the starting Base, presses Delete and then presses the undo shortcut
- **THEN** the same Base is back, with the same identity, position and size, and it is again the only shape of the document

#### Scenario: The next shape is numbered as after any first shape

- **WHEN** the board has just started on the starting document, the user arms the Base tile of the palette and clicks an empty place of the board
- **THEN** the new Base is the second shape of the document, its identity is the one that follows the starting Base (`baseStronglyAligned-1` after `baseStronglyAligned-0`), and the starting Base is unchanged

#### Scenario: The starting Base is saved like any other shape

- **WHEN** the user chooses Save on the starting document
- **THEN** the file holds exactly the starting Base, with its identity, position and size

## REMOVED Requirements

### Requirement: A window opened without a file starts on one Base
**Reason**: The starting Base is now a Strongly Aligned Base instead of a Fully Integrated one, so the requirement and its scenarios are renamed.
**Migration**: Read "A window opened without a file starts on one Strongly Aligned Base"; the other behavior of the requirement is unchanged.
