# shape-resize Specification

## Purpose
Defines how the user resizes a shape with eight handles: which shapes can be resized, how the handles behave, the modifier keys, cancel, and the minimum size. The mechanism is generic and each kind opts in through its definition: the Post-it, every Crew, every Forum, the Turf and the Base of any type do. The behaviors follow `docs/research/tldraw-ergonomics.md` §4 and §1 (pointing before dragging).

## Requirements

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

### Requirement: Modifier keys while resizing

The system SHALL keep the aspect ratio of the shape while Shift is held and a corner handle is dragged; the dragged corner SHALL follow the pointer along the diagonal. A kind whose definition states a canonical proportion (the four free shapes of `shapes`) SHALL instead be given that proportion while Shift is held on a corner, whatever ratio its box had at the press: Shift **forces** the proportion of these kinds, the width being the larger of the width and the height that the pointer gives, the height times the proportion, and the height the width divided by the proportion (see "Shift forces the canonical proportion on a corner while resizing" in `shapes`). The system SHALL resize about the center of the shape while Alt is held, so that the opposite side moves by the same amount in the other direction. Shift and Alt together SHALL do both. Shift SHALL have no effect on an edge handle. The modifier keys SHALL be read at every pointer move, so that pressing or releasing one in the middle of the drag changes the result from then on.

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

#### Scenario: Shift forces the proportion of a free shape
- **WHEN** the user drags the bottom right handle of a 160 by 100 rectangle 40 pixels to the right and 10 down with Shift held
- **THEN** the rectangle is 200 by 200, a square, and its top left corner has not moved, while a 200 by 100 post-it dragged the same way keeps the ratio 2 to 1

### Requirement: Escape cancels a resize

The system SHALL cancel a resize in progress when the user presses Escape: the shape and every shape the resize scales return to the size and position they had before the gesture, no undo step is added, and the redo stack is kept. The pointer moves that follow, until the release, SHALL do nothing.

#### Scenario: Escape restores the size
- **WHEN** the user drags a handle to enlarge a post-it, presses Escape, then moves the pointer further
- **THEN** the post-it has its former size and position, and stays so after the release

#### Scenario: Escape restores a Turf and its tree
- **WHEN** the user resizes a Turf that holds a Crew bar that holds an avatar, presses Escape, and releases
- **THEN** the Turf, the bar and the avatar have the size and position they had before the gesture

#### Scenario: A canceled resize adds no step
- **WHEN** the user resizes a post-it, cancels with Escape, and presses undo
- **THEN** the undo reverts the gesture before the canceled one

### Requirement: The definition of a kind says whether it can be resized, and its minimum size

The system SHALL decide whether a shape can be resized from the definition of its kind and not from its name. The Post-it SHALL be resizable with a minimum size of 60 by 60 document units; every Crew, every Forum, the Turf and the Base of every type SHALL be resizable with a minimum size of 40 by 40 document units, enough to hold the pictogram. A Base that holds at least one shape — a member, a Turf, a Crew or any shape it contains, at every depth — SHALL have a minimum size of 96 by 96 document units while it holds it, so that a Base that carries a shape never becomes the marker of `base-marker`, whose ring contains nothing and which its shapes would leave; a Base that holds no shape SHALL keep the minimum of 40 by 40 and MAY be resized under the threshold, where it is a marker. The 40 by 40 SHALL be the minimum of the box shown while a handle is dragged; when the gesture ends a Base in marker mode SHALL take 64 by 64 around its center (see "A Base that ends a resize as a marker takes 64 by 64"). The same minimum SHALL apply to a Base whose width or height a composition command changes (see `selection-composition`). The minimum size of a kind whose text is allowed to grow its shape (the Post-it) SHALL be raised to the box that holds its text at the smallest font size (see `post-it`); the minimum size of the other kinds SHALL NOT depend on their label (see `shape-icons`). A Crew, a Forum or a Turf SHALL keep its orientation-independent identity when resized: a bar made taller than wide is still a bar of its kind. A Base SHALL NOT be locked to a circle: its width and its height SHALL change independently, and it SHALL stay an ellipse in whatever box it takes, with its house keeping its size and its anchor on the bottom of the outline (`shape-icons`, V5 in `unfix/02-lire-le-schema.md`); a Base drawn as a marker keeps the ring of the ellipse in its box (a circle once the gesture has ended), the house inside it and its name below (see `base-marker`).

#### Scenario: Which kinds are resizable
- **WHEN** the user selects in turn a Base, a Turf, a Value Stream Crew, a Capability Crew, a Forum and a post-it
- **THEN** handles are shown for every one of them

#### Scenario: The minimum size of a post-it is 60 by 60
- **WHEN** the user drags the bottom right handle of an empty post-it far towards its top left corner
- **THEN** the post-it is 60 by 60

#### Scenario: The minimum size of a Crew is 40 by 40
- **WHEN** the user drags the bottom right handle of a Platform Crew far towards its top left corner
- **THEN** the Crew is 40 by 40

#### Scenario: The minimum size of a Base is 40 by 40
- **WHEN** the user presses the bottom right handle of a Base and moves the pointer far towards its top left corner, without releasing
- **THEN** the box shown is 40 by 40, its top left corner has not moved, and it is not flipped

#### Scenario: The label does not raise the minimum of a Crew
- **WHEN** a Governance Crew holds a label of 30 words and the user drags its bottom right handle far towards its top left corner
- **THEN** the Crew is 40 by 40

#### Scenario: A Base is not locked to a circle
- **WHEN** the user drags the right handle of a 416 by 400 Base 200 pixels to the right
- **THEN** the Base is 616 by 400 and is still an ellipse in that box

#### Scenario: The house keeps its size and anchor when the Base is resized
- **WHEN** the user resizes a Base with its bottom right handle
- **THEN** its house has the same size as before and is still centered on the bottom of the outline

#### Scenario: A resized Crew keeps its kind
- **WHEN** the user resizes a Value Stream Crew until it is taller than wide
- **THEN** it keeps its fill and its pictogram, and it is still a Value Stream Crew in the document

#### Scenario: Resizing a Forum is one undo step
- **WHEN** the user resizes a Business Model Forum with a handle and presses undo once
- **THEN** the Forum is back at its size before the resize

#### Scenario: A Base that holds a shape has a minimum of 96 by 96
- **WHEN** the user drags the bottom right handle of a Base that holds a Crew bar far towards its top left corner
- **THEN** the Base is 96 by 96, its top left corner has not moved, and the Crew bar is still its member

#### Scenario: A Base that holds a Turf stops at 96
- **WHEN** the user drags the right handle of a Base that holds a Turf far to the left
- **THEN** the Base is 96 wide, the Turf is still inside it, and the Base is not drawn as a marker

#### Scenario: A composition command stops a Base that holds a shape at 96
- **WHEN** the user presses "Same width" on a Base that holds a Crew bar, with a reference Base that is 80 wide
- **THEN** the Base is 96 wide and the Crew bar is still its member

### Requirement: The shapes a container holds are scaled with it

When a container is resized while the member scaling setting is on (see below), the system SHALL scale everything it holds with the same factors as its box: a factor of the new width to the old width, and a factor of the new height to the old height. A container is every kind whose definition says that it contains the shapes drawn inside it — a Base, a Turf, a Crew and a Forum (see `shape-definitions`) — and the scaling covers every shape below it, at every depth. The position of a shape below the container SHALL be taken relative to the box of the container before the gesture and scaled by those factors, and the size of a shape that can be resized (see "The definition of a kind says whether it can be resized, and its minimum size") SHALL be multiplied by them, so that a descendant keeps its place inside the container and grows or shrinks with it; a descendant that is itself a container SHALL scale as well, and its own descendants SHALL follow it. An avatar, and every other kind that cannot be resized, SHALL keep its size and only its center SHALL follow the scaling. A shape SHALL never go below the minimum size of its kind: below it the shape keeps that minimum size and its scaled center. The scaling SHALL be computed from the state at the start of the gesture at every pointer move, so that the descendants follow the pointer exactly and nothing of an earlier move sticks. The member resize clamp and the Base footprint clamp of `base-non-overlap` SHALL be computed from the scaled shapes. The same scaling SHALL apply when a composition command changes the width or the height of a container (see `selection-composition`), with a factor of 1 on the side the command does not change. The container and the shapes it scales SHALL be one gesture and one undo step (see `undo-redo`), and Escape SHALL restore all of them. A resize SHALL NOT create, delete or reparent a shape, SHALL NOT change the paint order, and SHALL NOT change the four numbers of the text box of a shape.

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

#### Scenario: A grandchild scales with its container
- **WHEN** a Base holds a Turf, the Turf holds a Crew bar, and the user doubles the width and the height of the Base
- **THEN** the Turf is twice as wide and twice as high at the same relative place in the Base, and the Crew bar is twice as wide and twice as high at the same relative place in the Turf

#### Scenario: Resizing a Turf scales its Crews and moves their avatars
- **WHEN** the user doubles the width and the height of a Turf that holds a Crew bar that holds a 20 by 20 avatar
- **THEN** the bar is twice as wide and twice as high at the same relative place in the Turf, the avatar is still 20 by 20, and the distance from its center to the center of the Turf is doubled

#### Scenario: A Crew resized alone scales its avatars
- **WHEN** the user drags the bottom right handle of a Crew bar that holds a 20 by 20 avatar and doubles both sides of the bar
- **THEN** the bar is twice as wide and twice as high, the avatar is still 20 by 20, and the distance from its center to the center of the bar is doubled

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

### Requirement: The member scaling is a document setting

The system SHALL keep the member scaling in a document setting of its own, on by default, written in the document and in the file (see `document-file`). The user SHALL turn it on and off with the third switch of the settings panel of the Display group (see `icon-toolbar`, "The Display group is one button that unfolds a panel of the behavior settings"). The switch SHALL act at once, SHALL NOT be an undo step, and SHALL NOT change either non-overlap setting. When the setting is off, resizing a container SHALL NOT move or resize the shapes it holds: only the container changes. Turning the setting on SHALL move nothing until the next resize. A file written before the setting existed SHALL open with it on.

#### Scenario: The member scaling is on by default
- **WHEN** a new document is opened
- **THEN** the member scaling switch is on and resizing a Base scales its members

#### Scenario: Turning it off keeps the members still
- **WHEN** the user turns the member scaling switch off and resizes a Base that holds a Crew
- **THEN** the Base takes the size asked and the Crew has not moved and has not changed size

#### Scenario: With the setting off a resized Turf leaves its tree still
- **WHEN** the user turns the member scaling switch off and resizes a Turf that holds a Crew bar that holds an avatar
- **THEN** the Turf takes the size asked, and the bar and the avatar have not moved and have not changed size

#### Scenario: Turning it on moves nothing
- **WHEN** the user resizes a Base with the member scaling off, then turns the switch on
- **THEN** neither the Base nor its members move, and the next resize scales the members

#### Scenario: The setting does not change the non-overlap switches
- **WHEN** the user turns the member scaling switch off
- **THEN** the Base non-overlap switch and the member resize switch are unchanged

### Requirement: The handles of a free text change its width or enter its fit mode

The system SHALL show the eight handles of `shape-resize` on a selected free text and SHALL treat them with the same threshold, modifier keys, Escape and arithmetic as for every resizable kind. The minimum size of a free text SHALL be 40 units wide and one line (20.8 units) high. The left and right middle handles SHALL change the width only and SHALL keep the layout mode (see `free-text`): in the auto mode the height is the wrapped text and follows the width, and in the fit mode the height is kept and the font is fitted again. The top, bottom and corner handles SHALL put the free text in the fit mode as the drag starts, and the box SHALL take the size the drag gives, its height raised to the text at the font size of 8 when the text needs it and never lowered. The change of mode SHALL be part of the same gesture, the same Escape and the same undo step as the resize. A free text whose height is the wrapped text SHALL NOT be described as fitted by a width drag.

#### Scenario: A selected free text shows eight handles
- **WHEN** the user selects a free text
- **THEN** eight handles are shown, four at the corners and four in the middle of the edges, each 8 screen pixels wide

#### Scenario: The width handle keeps the auto mode
- **WHEN** the user drags the right handle of an auto free text 100 pixels to the left and releases
- **THEN** its width is 100, its font size is still 16, and a text typed afterwards wraps and grows its height with no height handle dragged

#### Scenario: The height handle enters the fit mode
- **WHEN** the user drags the bottom handle of a free text 80 pixels down and releases
- **THEN** its height grows by 80 and its font size is fitted to the new box, larger than 16

#### Scenario: Shift keeps the ratio and enters the fit mode
- **WHEN** the user drags the bottom right handle of a 200 by 20.8 free text 100 pixels to the right and 41.6 down with Shift held
- **THEN** the free text keeps the ratio of 200 to 20.8 and it is in the fit mode

#### Scenario: Alt resizes a free text about its center
- **WHEN** the user drags the right handle of a 200 wide auto free text 40 pixels to the right with Alt held
- **THEN** its width grows by 80, its center has not moved, and its font size is still 16

#### Scenario: Escape cancels a free text resize and its mode
- **WHEN** the user drags the bottom handle of a free text, presses Escape, and then releases the pointer
- **THEN** the free text has the size and the font size it had before the drag, and its text wraps its height again as in the auto mode

#### Scenario: A free text stops at 40 wide
- **WHEN** the user drags the right handle of a free text far to the left of its left edge
- **THEN** the free text is 40 wide, its left edge has not moved, and it is not mirrored

#### Scenario: A small movement on a handle is a click
- **WHEN** the user presses the bottom handle of a free text and releases it after moving 3 pixels
- **THEN** the size and the layout mode of the free text have not changed and the history holds no new step

### Requirement: The text box of a shape scales with the shape

A text box held in fractions of its shape (see `text-box`) SHALL follow the shape when the shape is resized: the box SHALL keep its fractions, the opposite edge of the shape SHALL stay where it is, and the box SHALL have the same relative place and the same relative size in the new box, so that the text is fitted again at the new size and lies inside the box. The same SHALL hold for the shapes a container scales with it (see "The shapes a container holds are scaled with it"), at every depth: the text box of a scaled shape SHALL keep its fractions of that shape, whatever scaling the resize gives the shape. An avatar keeps its size when it is not resized, and its name box is held in document units, so its name box SHALL keep its offset from the disc when the avatar moves, when a container that holds it is resized and when the camera moves. A shape resized down to its minimum size SHALL still hold its text box inside it, and a resized shape SHALL NOT lose, gain or move the text box of another shape. A resize of a shape SHALL NOT change the four numbers of its text box, and one undo of the resize SHALL give the shape its former size, with its text box unchanged.

#### Scenario: The label box of a resized Base scales
- **WHEN** the user moves the label box of a Base and then doubles the width of the Base with its right handle
- **THEN** the distance from the left edge of the Base to the left edge of the box is doubled, the box is twice as wide, the top edge of the Base has not moved, and the label is fitted again

#### Scenario: A member's label box scales with its Base
- **WHEN** a Base holds a Governance Crew whose label box was moved and the user doubles the width of the Base
- **THEN** the Crew is twice as wide and its label box is twice as wide at the same relative place in the Crew, and its label is fitted again

#### Scenario: The avatar name keeps its place when its Base is resized
- **WHEN** a Base holds an avatar whose name box was moved and the user doubles the width and the height of the Base
- **THEN** the avatar is still 20 by 20 and its name box is still at the same offset from its disc

#### Scenario: The name box follows an avatar scaled by a Turf
- **WHEN** a Turf holds a Crew bar that holds a named avatar and the user doubles the width and the height of the Turf
- **THEN** the avatar is still 20 by 20 and its name box is still at the same offset from its disc

#### Scenario: A shape narrowed keeps its box inside
- **WHEN** the user drags the bottom right handle of a Base that holds a long label far towards its top left corner
- **THEN** the Base is 64 by 64, the four fractions of its text box are unchanged, the box lies inside the Base and the label does not draw outside the box

#### Scenario: The fit follows the scaled box
- **WHEN** the user doubles the width of a Governance Crew whose label box holds a sentence of 10 words
- **THEN** the drawn font size of the label is larger than before the resize, and the whole text lies inside the box

### Requirement: A Base that ends a resize as a marker takes 64 by 64

The system SHALL set, when a resize gesture ends (the release of a handle drag), the box of every Base that is in marker mode (see `base-marker`) and whose box the gesture changed to 64 by 64 document units around the center of the box it had at the release: the resized Base, and a Base scaled with a container that was resized (see "The shapes a container holds are scaled with it"). The box shown while the handle is dragged SHALL follow the pointer as before, down to the minimum of the kind, and MAY be an oval; only the final box SHALL reach the history, the clipboard and the file. A marker resized again SHALL end 64 by 64 around its center for as long as the box at the release is under 96 on either side; a Base whose box at the release reaches 96 on both sides SHALL be a Base at the size reached, and nothing is snapped. The snap SHALL be part of the step, the place and the parent of the gesture (see `undo-redo`); Escape SHALL cancel the gesture and SHALL snap nothing; a gesture that ends on the box the shape already had SHALL add no step. The snap SHALL apply after the magnet, the guides and the clamps of the gesture, and SHALL NOT be constrained by the non-overlap rule, since a marker owns no footprint (see `base-non-overlap`).

#### Scenario: Shrinking an empty Base on one side only ends as a 64 by 64 circle
- **WHEN** the user drags the right handle of an empty 416 by 400 Base far to the left and releases
- **THEN** the Base is 64 by 64, it is drawn as a marker, and the center of the box it had at the release has not moved

#### Scenario: Shrinking on both sides ends 64 by 64 around the center
- **WHEN** the user drags the bottom right handle of an empty Base until the box shown is 50 by 70 and releases
- **THEN** the Base is 64 by 64 and its center is the center of the 50 by 70 box

#### Scenario: The box shown during the drag may be an oval
- **WHEN** the user drags the right handle of an empty Base until its width is 60 and holds the pointer
- **THEN** the box shown is 60 wide and as high as the Base was, and the ring is drawn in that box

#### Scenario: A marker resized again ends 64 by 64
- **WHEN** the user drags the bottom right handle of a 64 by 64 marker out until the box shown is 90 by 80 and releases
- **THEN** the shape is 64 by 64 around the center of the 90 by 80 box and it is still a marker

#### Scenario: Growing a marker past 96 on both sides makes a Base
- **WHEN** the user drags the bottom right handle of a 64 by 64 marker out until the box shown is 120 by 110 and releases
- **THEN** the shape is 120 by 110 and it is drawn as a Base

#### Scenario: A marker kept on one side under the threshold ends 64 by 64
- **WHEN** the user drags the bottom right handle of a 64 by 64 marker out until the box shown is 200 by 90 and releases
- **THEN** the shape is 64 by 64 around the center of the 200 by 90 box and it is still a marker

#### Scenario: Escape snaps nothing
- **WHEN** the user shrinks an empty Base under the threshold, presses Escape and releases
- **THEN** the Base has the size it had before the gesture and no step was added

### Requirement: An image keeps the ratio of its picture when it is resized

The system SHALL let the user resize an image with the eight handles of this spec under one rule: the box of an image keeps the ratio it has when the gesture begins, width over height, which is the ratio of its picture unless an earlier resize changed it (it never does, since the ratio is kept). A corner handle SHALL keep the opposite corner in place and give the box the size asked along its diagonal, with the ratio kept; a left or right edge handle SHALL keep the opposite edge in place, give the box the width asked and grow the height equally on both sides of its vertical center; a top or bottom edge handle SHALL keep the opposite edge in place, give the box the height asked and grow the width equally on both sides of its horizontal center. The ratio is kept with or without Shift, and Alt SHALL still resize about the center. The minimum size SHALL be 24 on the shorter side, so that the longer side is at least 24 times the ratio of the picture; there SHALL be no maximum. The resize SHALL be one undo step and Escape SHALL cancel it like any resize. The size commands of `selection-composition` (same width, same height) SHALL leave an image as they leave an avatar or a star, so that no command changes its ratio. The picture SHALL fill the box. An image SHALL keep its size when the Base that holds it is scaled by a resize of that Base, as an avatar does, and SHALL stay a member of that Base. The rule is read from the definition of the kind and not from its name (see `shape-definitions`).

#### Scenario: A corner handle keeps the ratio
- **WHEN** the user drags the bottom right handle of an image of 200 by 100 by 40 pixels to the right and 10 down at 100 % zoom
- **THEN** the image is twice as wide as high, its top left corner has not moved, and its width is larger than 200

#### Scenario: A side handle keeps the ratio
- **WHEN** the user drags the right handle of an image of 200 by 100 by 20 pixels to the right
- **THEN** the image is 220 wide and 110 high, its left edge has not moved and its vertical center has not moved

#### Scenario: A top or bottom handle keeps the ratio
- **WHEN** the user drags the bottom handle of an image of 200 by 100 by 10 pixels down
- **THEN** the image is 220 wide and 110 high, its top edge has not moved and its horizontal center has not moved

#### Scenario: Shift changes nothing
- **WHEN** the user drags the bottom right handle of an image of 200 by 100 with Shift held, and then again without it
- **THEN** the two results are equal

#### Scenario: Alt resizes about the center and keeps the ratio
- **WHEN** the user drags the bottom right handle of an image of 200 by 100 by 40 pixels to the right with Alt held
- **THEN** the center of the image has not moved and the image is twice as wide as high

#### Scenario: An image stops at 24 on its shorter side
- **WHEN** the user drags the bottom right handle of an image of 200 by 100 far towards its top left corner
- **THEN** the image is 48 by 24 and its top left corner has not moved

#### Scenario: A square image stops at 24 by 24
- **WHEN** the user drags the bottom right handle of an image of 100 by 100 far towards its top left corner
- **THEN** the image is 24 by 24

#### Scenario: Resizing an image is one undo step
- **WHEN** the user enlarges an image with a handle, presses undo once, then redo once
- **THEN** the image is back at its former size after the undo and at the enlarged size after the redo

#### Scenario: Escape cancels the resize of an image
- **WHEN** the user presses a handle of an image, moves the pointer, and presses Escape
- **THEN** the image has its former size and the history holds no new step

#### Scenario: A size command leaves an image as it is
- **WHEN** the user selects a Crew bar and Shift-clicks an image of 200 by 100, then presses "Same width"
- **THEN** the image is still 200 by 100 and the Crew bar has not changed

#### Scenario: An image keeps its size when its Base is resized
- **WHEN** a Base holds an image of 200 by 100 and the user enlarges the Base with a corner handle
- **THEN** the image is still 200 by 100 and is still a member of the Base

#### Scenario: The picture fills the resized box
- **WHEN** the user enlarges an image with a handle
- **THEN** the picture is drawn on the whole box of the image with the ratio of the box

### Requirement: The resize handles keep their place beside the connection handles

The system SHALL keep the eight resize handles of a selected resizable shape on its corners and on the middles of its edges, with their size, their hit zone and their meaning, when the shape also shows the four connection handles of `connectors` (see "A selected element shows four connection handles"): the connection handles are separate, 14 screen pixels outside the middles of the sides, and they SHALL NOT move or replace a resize handle (decision 0022). A press on a resize handle SHALL resize the shape as before and SHALL draw no connector; a press on a connection handle SHALL draw a connector and SHALL NOT resize the shape.

#### Scenario: The resize handles stay on the box beside the connection handles
- **WHEN** a rectangle of 160 by 100 at (100, 100) is the only selected shape at 100 % zoom
- **THEN** the eight resize handles are drawn on its corners and on the middles of its edges, each 8 screen pixels wide, and the four connection handles are drawn 14 screen pixels outside the middles of its sides

#### Scenario: A press on a resize handle resizes and draws nothing
- **WHEN** a rectangle of 160 by 100 at (100, 100) is the only selected shape at 100 % zoom with the magnet off, and the user drags its right resize handle 40 pixels to the right
- **THEN** the rectangle is 200 wide, its left edge has not moved, and the document holds no connector

#### Scenario: A press on a connection handle draws and does not resize
- **WHEN** the same rectangle is the only selected shape and the user drags its right connection handle 100 pixels to the right and releases
- **THEN** the document holds a connector attached to the right anchor of the rectangle, and the rectangle is still 160 by 100 at (100, 100)
