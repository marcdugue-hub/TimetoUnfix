# Spec Delta

## ADDED Requirements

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

## MODIFIED Requirements

### Requirement: The member scaling is a document setting

The system SHALL keep the member scaling in a document setting of its own, on by default, written in the document and in the file (see `document-file`). The user SHALL turn it on and off with the third switch of the toolbar (see `icon-toolbar`). The switch SHALL act at once, SHALL NOT be an undo step, and SHALL NOT change either non-overlap setting. When the setting is off, resizing a container SHALL NOT move or resize the shapes it holds: only the container changes. Turning the setting on SHALL move nothing until the next resize. A file written before the setting existed SHALL open with it on.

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
- **THEN** the Base is 40 by 40, the four fractions of its text box are unchanged, the box lies inside the Base and the label does not draw outside the box

#### Scenario: The fit follows the scaled box
- **WHEN** the user doubles the width of a Governance Crew whose label box holds a sentence of 10 words
- **THEN** the drawn font size of the label is larger than before the resize, and the whole text lies inside the box

## REMOVED Requirements

### Requirement: The members of a Base are scaled with it

**Reason**: The rule that spread a resize over the shapes a container holds stopped at the direct children of a Base, so a resized Turf left its Crews and their avatars behind. It is replaced by "The shapes a container holds are scaled with it", which reads the containment of `nested-containment` and covers every container and every depth.

**Migration**: The shapes a container holds are scaled with the same factors as its box, at every depth, when the member scaling setting is on; the setting, the switch and the file are unchanged. A document that relied on the grandchildren staying still, saved before this change, opens as it was and starts following its container at the next resize.
