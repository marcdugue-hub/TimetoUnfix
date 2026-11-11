## MODIFIED Requirements

### Requirement: Eight handles on a selected resizable shape

The system SHALL show eight handles around a shape when it is the only selected shape and its definition says it can be resized (see `shape-definitions`): one at each corner and one in the middle of each edge, except a frame (see `frames`), which SHALL show its four corner handles only, since its ratio is the frame ratio of the document and a corner keeps it. The handles SHALL sit on the corners and on the middle of the edges of the shape in its own frame: a shape that carries an angle (see `rotation`) SHALL show them on the corners and the edges of its turned outline, at the same screen size, and a press SHALL hit them there; a shape of a kind that does not rotate SHALL show them on its box, as before. A handle SHALL be a square of 8 screen pixels whatever the zoom and SHALL be hit within 6 screen pixels of its center; a corner SHALL win over an edge when both are hit. The pointer over a handle SHALL show the resize cursor of its direction. No handle SHALL be shown for a shape that cannot be resized, for several selected shapes, for a shape that is open for editing, or during a drag. The rotation handle of a Post-it or a free text SHALL be shown next to them when its kind rotates (see "The rotation handle of a selected note" in `rotation`), and a press on it SHALL start a rotation and not a resize.

#### Scenario: A selected post-it shows eight handles
- **WHEN** the user selects a post-it
- **THEN** eight handles are shown, four at the corners and four in the middle of the edges, each 8 screen pixels wide

#### Scenario: A selected Crew shows eight handles
- **WHEN** the user selects a Governance Crew
- **THEN** eight handles are shown, each 8 screen pixels wide

#### Scenario: A selected Base of each type shows eight handles
- **WHEN** the user selects in turn a Base of each of the four types
- **THEN** eight handles are shown each time, four at the corners and four in the middle of the edges, each 8 screen pixels wide

#### Scenario: Handles keep their size at every zoom
- **WHEN** the user zooms from 100 % to 400 % on a selected post-it
- **THEN** the handles are still 8 screen pixels wide and are still at the corners and the middle of the edges

#### Scenario: Shapes that cannot be resized show none
- **WHEN** the user selects in turn an avatar
- **THEN** no handle is shown

#### Scenario: Several shapes show none
- **WHEN** the user selects two post-its with Shift
- **THEN** no handle is shown

#### Scenario: An open post-it shows none
- **WHEN** the user opens a selected post-it for editing
- **THEN** no handle is shown, and they are back after the user leaves the edit mode

#### Scenario: An open Crew shows none
- **WHEN** the user opens a selected Forum for editing
- **THEN** no handle is shown, and they are back after the user leaves the edit mode

#### Scenario: The cursor shows the direction
- **WHEN** the pointer is over the top left handle, then over the right handle
- **THEN** the cursors are the diagonal resize cursor of the top left and the horizontal resize cursor

#### Scenario: A corner wins over an edge on a small post-it
- **WHEN** a post-it is at its smallest on the screen and the user presses where a corner handle and an edge handle are both hit
- **THEN** the corner handle is the one that is dragged

#### Scenario: A turned post-it shows its handles on its turned corners
- **WHEN** a Post-it carries the angle 45 and is the only selected shape
- **THEN** each of the eight handles sits on a corner or on the middle of an edge of the turned outline, at 8 screen pixels wide, and the rotation handle is shown outside its turned bottom-left corner

#### Scenario: A frame shows its four corners only
- **WHEN** the user selects a frame by its border
- **THEN** four handles are shown, at the corners, each 8 screen pixels wide, and a press in the middle of an edge of the frame starts no resize
