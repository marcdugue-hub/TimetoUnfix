# shape-resize Specification

## Purpose
Defines how the user resizes a shape with eight handles: which shapes can be resized, how the handles behave, the modifier keys, cancel, and the minimum size. The mechanism is generic and each kind opts in through its definition: the Post-it, every Crew, every Forum and the Turf do; the Base, of any type, does not. The behaviors follow `docs/research/tldraw-ergonomics.md` §4 and §1 (pointing before dragging).

## Requirements

### Requirement: Eight handles on a selected resizable shape

The system SHALL show eight handles around a shape when it is the only selected shape and its definition says it can be resized (see `shape-definitions`): one at each corner and one in the middle of each edge. A handle SHALL be a square of 8 screen pixels whatever the zoom and SHALL be hit within 6 screen pixels of its center; a corner SHALL win over an edge when both are hit. The pointer over a handle SHALL show the resize cursor of its direction. No handle SHALL be shown for a shape that cannot be resized, for several selected shapes, for a shape that is open for editing, or during a drag.

#### Scenario: A selected post-it shows eight handles
- **WHEN** the user selects a post-it
- **THEN** eight handles are shown, four at the corners and four in the middle of the edges, each 8 screen pixels wide

#### Scenario: A selected Crew shows eight handles
- **WHEN** the user selects a Governance Crew
- **THEN** eight handles are shown, each 8 screen pixels wide

#### Scenario: Handles keep their size at every zoom
- **WHEN** the user zooms from 100 % to 400 % on a selected post-it
- **THEN** the handles are still 8 screen pixels wide and are still at the corners and the middle of the edges

#### Scenario: Shapes that cannot be resized show none
- **WHEN** the user selects in turn a Base of each of the four types
- **THEN** no handle is shown for any of them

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

### Requirement: Dragging a handle resizes the shape

The system SHALL resize the shape when the user presses a handle and moves the pointer 4 screen pixels or more, as for any drag. A corner handle SHALL change the width and the height; an edge handle SHALL change one of them. The opposite corner, or the opposite edge, SHALL stay where it is. The size SHALL follow the pointer exactly at every zoom level and camera position. A press on a handle released before 4 pixels of movement SHALL change nothing. A resize SHALL NOT change the selection. The size SHALL not go below the minimum (see below): dragging a handle past the opposite edge SHALL stop the shape at its minimum and SHALL NOT flip it. The Base non-overlap rule SHALL NOT apply to a free shape that is resized.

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

### Requirement: Modifier keys while resizing

The system SHALL keep the aspect ratio of the shape while Shift is held and a corner handle is dragged; the dragged corner SHALL follow the pointer along the diagonal. The system SHALL resize about the center of the shape while Alt is held, so that the opposite side moves by the same amount in the other direction. Shift and Alt together SHALL do both. Shift SHALL have no effect on an edge handle. The modifier keys SHALL be read at every pointer move, so that pressing or releasing one in the middle of the drag changes the result from then on.

#### Scenario: Shift keeps the ratio
- **WHEN** the user drags the bottom right handle of a 200 by 100 post-it 100 pixels to the right and 10 down with Shift held
- **THEN** the post-it keeps the ratio 2 to 1 and its top left corner has not moved

#### Scenario: Alt resizes from the center
- **WHEN** the user drags the right handle of a post-it 40 pixels to the right with Alt held
- **THEN** its width grows by 80 and its center has not moved

#### Scenario: Shift and Alt together
- **WHEN** the user drags a corner handle with Shift and Alt held
- **THEN** the ratio is kept and the center has not moved

#### Scenario: Shift has no effect on an edge
- **WHEN** the user drags the bottom handle 50 pixels down with Shift held
- **THEN** the height grows by 50 and the width has not changed

#### Scenario: A modifier pressed in the middle applies from then on
- **WHEN** the user drags a corner handle, presses Shift while still dragging, and releases the pointer
- **THEN** the final size has the ratio of the shape before the drag

### Requirement: Escape cancels a resize

The system SHALL cancel a resize in progress when the user presses Escape: the shape returns to the size and position it had before the gesture, no undo step is added, and the redo stack is kept. The pointer moves that follow, until the release, SHALL do nothing.

#### Scenario: Escape restores the size
- **WHEN** the user drags a handle to enlarge a post-it, presses Escape, then moves the pointer further
- **THEN** the post-it has its former size and position, and stays so after the release

#### Scenario: A canceled resize adds no step
- **WHEN** the user resizes a post-it, cancels with Escape, and presses undo
- **THEN** the undo reverts the gesture before the canceled one

### Requirement: The definition of a kind says whether it can be resized, and its minimum size

The system SHALL decide whether a shape can be resized from the definition of its kind and not from its name. The Post-it SHALL be resizable with a minimum size of 60 by 60 document units; every Crew, every Forum and the Turf SHALL be resizable with a minimum size of 40 by 40 document units, enough to hold the pictogram; the Base, of every type, SHALL NOT be resizable in this version. The minimum size of a kind whose text is allowed to grow its shape (the Post-it) SHALL be raised to the box that holds its text at the smallest font size (see `post-it`); the minimum size of the other kinds SHALL NOT depend on their label (see `shape-icons`). A Crew, a Forum or a Turf SHALL keep its orientation-independent identity when resized: a bar made taller than wide is still a bar of its kind.

#### Scenario: Which kinds are resizable
- **WHEN** the user selects in turn a Base, a Turf, a Value Stream Crew, a Capability Crew, a Forum and a post-it
- **THEN** handles are shown for all of them except the Base

#### Scenario: The minimum size of a post-it is 60 by 60
- **WHEN** the user drags the bottom right handle of an empty post-it far towards its top left corner
- **THEN** the post-it is 60 by 60

#### Scenario: The minimum size of a Crew is 40 by 40
- **WHEN** the user drags the bottom right handle of a Platform Crew far towards its top left corner
- **THEN** the Crew is 40 by 40

#### Scenario: The label does not raise the minimum of a Crew
- **WHEN** a Governance Crew holds a label of 30 words and the user drags its bottom right handle far towards its top left corner
- **THEN** the Crew is 40 by 40

#### Scenario: A resized Crew keeps its kind
- **WHEN** the user resizes a Value Stream Crew until it is taller than wide
- **THEN** it keeps its fill and its pictogram, and it is still a Value Stream Crew in the document

#### Scenario: Resizing a Forum is one undo step
- **WHEN** the user resizes a Business Model Forum with a handle and presses undo once
- **THEN** the Forum is back at its size before the resize
