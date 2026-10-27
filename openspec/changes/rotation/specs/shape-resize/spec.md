# Spec Delta

## MODIFIED Requirements

### Requirement: Eight handles on a selected resizable shape

The system SHALL show eight handles around a shape when it is the only selected shape and its definition says it can be resized (see `shape-definitions`): one at each corner and one in the middle of each edge. The handles SHALL sit on the corners and on the middle of the edges of the shape in its own frame: a shape that carries an angle (see `rotation`) SHALL show them on the corners and the edges of its turned outline, at the same screen size, and a press SHALL hit them there; a shape of a kind that does not rotate SHALL show them on its box, as before. A handle SHALL be a square of 8 screen pixels whatever the zoom and SHALL be hit within 6 screen pixels of its center; a corner SHALL win over an edge when both are hit. The pointer over a handle SHALL show the resize cursor of its direction. No handle SHALL be shown for a shape that cannot be resized, for several selected shapes, for a shape that is open for editing, or during a drag. The rotation handle of a Post-it or a free text SHALL be shown next to them when its kind rotates (see "The rotation handle of a selected note" in `rotation`), and a press on it SHALL start a rotation and not a resize.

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

### Requirement: Dragging a handle resizes the shape

The system SHALL resize the shape when the user presses a handle and moves the pointer 4 screen pixels or more, as for any drag. A corner handle SHALL change the width and the height; an edge handle SHALL change one of them. The opposite corner, or the opposite edge, SHALL stay where it is. The size SHALL follow the pointer exactly at every zoom level and camera position. A press on a handle released before 4 pixels of movement SHALL change nothing. A resize SHALL NOT change the selection. The size SHALL not go below the minimum (see below): dragging a handle past the opposite edge SHALL stop the shape at its minimum and SHALL NOT flip it. For a shape that carries an angle (see `rotation`), the movement of the pointer SHALL be read in the shape's own axes: the drag SHALL be turned by the angle back into the frame of the shape before the arithmetic, the opposite corner, edge or centre SHALL stay where it is in the drawing, and the width and the height SHALL follow the pointer along the sides of the turned shape; the minimum size SHALL apply in that frame. The Base non-overlap rule SHALL NOT apply to a free shape that is resized; while its setting is on it SHALL apply to a Base that is resized (see `base-non-overlap`). While the magnet is on (see `grid-snap`), the edge or edges the handle drags SHALL land on the nearest grid point, and the opposite edges SHALL stay where they are; a resize SHALL NOT snap while Alt is held, nor while Shift is held on a corner. While the guides are on (see `alignment-guides`), the edge or edges the handle drags SHALL also snap to the alignment lines of the other shapes and the new width or height to the size of another shape, with the Alt and Shift exceptions and the tie-break of `alignment-guides`. The minimum size and the Base rules SHALL be applied after any snap, the magnet's or the guides', and SHALL win over it. The magnet and the guides SHALL NOT apply to a resize of a shape whose angle is not 0: its edges are no longer the axes of the board. The non-overlap clamps and the minimum SHALL still apply to it.

#### Scenario: The bottom right corner resizes both sides
- **WHEN** the user drags the bottom right handle of a post-it by 100 pixels to the right and 60 down at 100 % zoom
- **THEN** its width grows by 100, its height grows by 60, and its top left corner has not moved

#### Scenario: An edge handle changes one side
- **WHEN** the user drags the top handle of a post-it 40 pixels upwards
- **THEN** its height grows by 40, its top edge moved up by 40, its bottom edge and its width have not changed

#### Scenario: The left handle keeps the right edge
- **WHEN** the user drags the left handle of a post-it 30 pixels to the left
- **THEN** its width grows by 30 and its right edge has not moved

#### Scenario: The resize is exact at another zoom
- **WHEN** the camera is at 200 % and the user drags the bottom right handle 100 pixels to the right and down
- **THEN** the width and the height grow by 50 document units each

#### Scenario: A small movement is a click
- **WHEN** the user presses a handle and releases it after moving 3 pixels
- **THEN** the size of the post-it has not changed and the history holds no new step

#### Scenario: A resize does not flip the shape
- **WHEN** the user drags the right handle of a post-it far to the left of its left edge
- **THEN** the post-it is at its minimum width, its left edge has not moved, and it is not mirrored

#### Scenario: A resized post-it may overlap anything
- **WHEN** the user resizes a post-it so that it covers a Base and its members
- **THEN** the post-it takes the size asked and the Base and its members have not moved

#### Scenario: The dragged edge lands on the grid
- **WHEN** the magnet is on and the user drags the right handle of a post-it by a distance that is not a multiple of 20 document units
- **THEN** the right edge of the post-it is at a multiple of 20, and its left edge and its top edge have not moved

#### Scenario: A corner lands both dragged edges on the grid
- **WHEN** the magnet is on and the user drags the bottom right handle of a post-it
- **THEN** its right edge and its bottom edge are each at a multiple of 20, and its top left corner has not moved

#### Scenario: The opposite edge stays with the magnet
- **WHEN** the magnet is on and the user drags the left handle of a post-it
- **THEN** its left edge is at a multiple of 20 and its right edge has not moved

#### Scenario: Alt resizes without snapping
- **WHEN** the magnet is on and the user drags the right handle of a post-it 13 pixels to the right with Alt held
- **THEN** its width grows by 26, its center has not moved, and its right edge is not on a grid point

#### Scenario: Shift on a corner resizes without snapping
- **WHEN** the magnet is on and the user drags the bottom right corner of a post-it with Shift held
- **THEN** the post-it keeps its ratio, its top left corner has not moved, and its right and bottom edges are not on grid points

#### Scenario: The minimum size wins over the magnet
- **WHEN** the magnet is on and the user drags the right handle of an empty post-it far to the left of its left edge
- **THEN** the post-it is 60 wide, its left edge has not moved, and it is not flipped

#### Scenario: A resize of a turned post-it keeps its opposite corner
- **WHEN** a 200 by 200 Post-it carries the angle 45 and the user drags its bottom right handle 40 pixels along its own right side, away from its top left corner
- **THEN** its width grows by 40, its height has not changed, the top left corner of its turned outline has not moved, and its angle and its centre are unchanged
