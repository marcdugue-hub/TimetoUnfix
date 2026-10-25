# Spec Delta

## MODIFIED Requirements

### Requirement: Dragging a handle resizes the shape

The system SHALL resize the shape when the user presses a handle and moves the pointer 4 screen pixels or more, as for any drag. A corner handle SHALL change the width and the height; an edge handle SHALL change one of them. The opposite corner, or the opposite edge, SHALL stay where it is. The size SHALL follow the pointer exactly at every zoom level and camera position. A press on a handle released before 4 pixels of movement SHALL change nothing. A resize SHALL NOT change the selection. The size SHALL not go below the minimum (see below): dragging a handle past the opposite edge SHALL stop the shape at its minimum and SHALL NOT flip it. The Base non-overlap rule SHALL NOT apply to a free shape that is resized; while its setting is on it SHALL apply to a Base that is resized (see `base-non-overlap`). While the magnet is on (see `grid-snap`), the edge or edges the handle drags SHALL land on the nearest grid point, and the opposite edges SHALL stay where they are; a resize SHALL NOT snap while Alt is held, nor while Shift is held on a corner. While the guides are on (see `alignment-guides`), the edge or edges the handle drags SHALL also snap to the alignment lines of the other shapes and the new width or height to the size of another shape, with the Alt and Shift exceptions and the tie-break of `alignment-guides`. The minimum size and the Base rules SHALL be applied after any snap, the magnet's or the guides', and SHALL win over it.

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
