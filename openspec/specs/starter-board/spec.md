# starter-board Specification

## Purpose

Defines the document and the view a window shows when it is opened without a file: one Strongly Aligned Base, framed in the visible board area, part of the initial state rather than an undo step. It also defines the two exceptions: a window opened on a file gets no starting Base, and the test hook mode keeps its empty start.

## Requirements

### Requirement: The starting Base is framed in the visible board area

The system SHALL place the camera once, when the starting document is loaded, so that the starting Base is centred in the visible board area at 100 % zoom when the Base fits there with a margin of 32 screen pixels on each side. When it does not fit at 100 %, the system SHALL reduce the zoom so that the whole Base fits with a margin of 32 screen pixels on each side, and SHALL keep the Base centred; the zoom SHALL stay within the 5 % .. 800 % bounds of the camera, which win if the area is too small for the margin. The visible board area SHALL be the area of the board to the right of the palette column, not the whole page. The camera SHALL be placed once: resizing the window afterwards SHALL move neither the camera nor the document. A window opened on a file SHALL keep the camera that the open gives it.

#### Scenario: The Base is centred at 100 %

- **WHEN** a window wide and tall enough to hold the starting Base with a 32-pixel margin on each side is opened without a file
- **THEN** the camera zoom is 100 % and the centre of the Base is at the centre of the visible board area

#### Scenario: A small window fits the Base with the margin

- **WHEN** a window too small to hold the starting Base at 100 % with the margin is opened without a file
- **THEN** the zoom is reduced so that the whole Base is drawn inside the visible board area with at least 32 screen pixels on each side and the Base is centred

#### Scenario: Resizing the window moves nothing

- **WHEN** the starting board is shown and the user resizes the window
- **THEN** the camera and the document are exactly as they were before the resize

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
