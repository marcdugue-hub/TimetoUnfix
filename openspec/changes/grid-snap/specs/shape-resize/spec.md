# Spec Delta

## MODIFIED Requirements

### Requirement: Dragging a handle resizes the shape

The system SHALL resize the shape when the user presses a handle and moves the pointer 4 screen pixels or more, as for any drag. A corner handle SHALL change the width and the height; an edge handle SHALL change one of them. The opposite corner, or the opposite edge, SHALL stay where it is. The size SHALL follow the pointer exactly at every zoom level and camera position. A press on a handle released before 4 pixels of movement SHALL change nothing. A resize SHALL NOT change the selection. The size SHALL not go below the minimum (see below): dragging a handle past the opposite edge SHALL stop the shape at its minimum and SHALL NOT flip it. The Base non-overlap rule SHALL NOT apply to a free shape that is resized; while its setting is on it SHALL apply to a Base that is resized (see `base-non-overlap`). While the magnet is on (see `grid-snap`), the edge or edges the handle drags SHALL land on the nearest grid point, and the opposite edges SHALL stay where they are; a resize SHALL NOT snap while Alt is held, nor while Shift is held on a corner. The minimum size and the Base rules SHALL be applied after the snap and SHALL win over it.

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

### Requirement: The members of a Base are scaled with it

When a Base is resized while the member scaling setting is on (see below), the system SHALL scale every member of that Base with the same factors as the box of the Base: a factor of the new width to the old width, and a factor of the new height to the old height. The position of a member SHALL be taken relative to the box of the Base before the gesture and scaled by those factors, and its size SHALL be multiplied by them, so that a member keeps its place inside the Base and grows or shrinks with it. The same scaling SHALL apply when a composition command changes the width or the height of a Base (see `selection-composition`), with a factor of 1 on the side the command does not change, so that only the width, or only the height, of a member follows. An avatar, which cannot be resized (see `avatars`), SHALL keep its size and only its center SHALL follow the scale. A member SHALL never go below the minimum size of its kind: below it the member keeps that minimum size and its scaled center. The scaling SHALL be computed from the state at the start of the gesture at every pointer move, so that the members follow the pointer exactly and nothing of an earlier move sticks. The Base and its members SHALL be one gesture and one undo step (see `undo-redo`), and Escape SHALL restore all of them. A resize SHALL NOT create, delete or reparent a shape, and SHALL NOT change the paint order.

#### Scenario: Members grow with the Base
- **WHEN** the user drags the bottom right handle of a Base that holds a Platform Crew by 100 pixels to the right and 50 down at 100 % zoom
- **THEN** the Crew is wider and taller, its left and top edges have moved by the same factors as the Base box, and it is still a member of the Base

#### Scenario: Members keep their position relative to the Base
- **WHEN** the user doubles the width of a Base that holds a Crew bar inside it, aligned on its left side
- **THEN** the Crew starts at the same relative place inside the Base, and its width is doubled

#### Scenario: Shrinking the Base shrinks its members
- **WHEN** the user drags the bottom right handle of a Base that holds a Capability Crew towards the top left
- **THEN** the Crew is smaller than before and still lies inside the Base

#### Scenario: An avatar keeps its size and follows by its center
- **WHEN** the user doubles the width and the height of a Base that holds a 20 by 20 avatar
- **THEN** the avatar is still 20 by 20 and the distance from its center to the center of the Base is doubled

#### Scenario: A member stops at its minimum size
- **WHEN** the user shrinks a Base that holds a Crew bar far below the size of the Crew
- **THEN** the Crew is 40 by 40 and its center is at the scaled position

#### Scenario: Escape restores the Base and its members
- **WHEN** the user resizes a Base that holds a Crew, presses Escape, and releases
- **THEN** the Base and the Crew have the size and position they had before the gesture

#### Scenario: Members of another Base do not move
- **WHEN** the user resizes a Base while another Base holds members
- **THEN** the members of the other Base have not moved and have not changed size

#### Scenario: Same width scales the members of a Base horizontally
- **WHEN** the user presses "Same width" on a Base that is twice as wide as the reference and holds a Crew bar
- **THEN** the Crew bar is half as wide, its height has not changed, and its left edge has moved by the same factor as the Base

#### Scenario: With the member scaling off a composed resize keeps the members still
- **WHEN** the user turns the member scaling switch off and presses "Same width" on a Base that holds a Crew bar
- **THEN** the Base is as wide as the reference and the Crew bar has not moved and has not changed size

#### Scenario: The members scale with the snapped box
- **WHEN** the magnet is on and the user resizes a Base that holds a Crew with its bottom right handle
- **THEN** the Crew is scaled by the factors of the Base box after the snap, and it is not snapped on its own
