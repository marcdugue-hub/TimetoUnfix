# base-non-overlap Specification

## Purpose

Defines the default rule that two Bases never overlap, and the per-document switch that lets the user turn it off. The rule comes from a practice convention (B1 to B3 in `unfix/17-regles-implicites.md`), and the user always keeps the freedom to override it.

## Requirements

### Requirement: Bases do not overlap by default

The system SHALL stop a Base at exact contact with another Base when a move would make them overlap. The footprint of a Base is its outline plus all the shapes it contains, at every depth, including parts that overhang the outline (B2); a shape that is not a Base and has no Base ancestor owns no footprint, a marker SHALL add nothing to the footprint of the Base it belongs to, whatever its place, and neither SHALL an Investment Horizon star (see `investment-stars`), whose definition says that it takes no part in the footprint. A Base drawn as a marker SHALL NOT be a Base for this rule (see `base-marker`): it owns no footprint, no Base SHALL be stopped by it, and it SHALL NOT be stopped by any Base. When several shapes are selected, the whole selection SHALL stop together as one rigid body, with the same offset applied to all of it, and the shapes SHALL NOT slide along the edge of the obstacle. The shapes SHALL follow the pointer again as soon as the pointer moves back so that the move no longer causes an overlap. A move that causes no overlap SHALL NOT be constrained. Contact SHALL be exact in document coordinates at every zoom level. The magnet of `grid-snap` SHALL NOT override this rule: a Base stopped at contact SHALL stay at contact, even when the contact position is not a grid point. The alignment guides of `alignment-guides` SHALL NOT override it either: a stopped Base SHALL stay at contact, and the guides drawn SHALL be those of the final position, so no guide SHALL be drawn for an alignment the contact took away.

#### Scenario: Move stops at contact
- **WHEN** the user drags a Base toward another Base and keeps moving the pointer past the point of contact
- **THEN** the dragged Base stays touching the other Base without overlapping it, and no message is shown

#### Scenario: Contact is the same at every zoom level
- **WHEN** the camera is at 50 % and the user drags a Base against another one, then the same is done at 400 %
- **THEN** the gap between the two outlines is the same, within one hundredth of a document unit, at both zoom levels

#### Scenario: Footprint includes overhanging members
- **WHEN** a Base has a Crew bar member that extends beyond its outline, and the user drags that Base toward another Base
- **THEN** the dragged Base stops when the overhanging member touches the other Base, before the two outlines touch

#### Scenario: The footprint counts a grandchild that overhangs
- **WHEN** a Base holds a Turf, the Turf holds a Crew bar that extends beyond the outline of the Base, and the user drags the Base toward another Base
- **THEN** the dragged Base stops when that Crew bar touches the other Base, before the two outlines touch

#### Scenario: A member dragged alone stops at contact
- **WHEN** the user drags a member of a Base toward another Base so that the footprint of its own Base would touch the other Base
- **THEN** the member stops at contact and the other Base is not overlapped

#### Scenario: A nested shape dragged alone stops at contact
- **WHEN** a Base holds a Turf, the Turf holds a Crew bar, and the user drags that Crew bar toward another Base so that the footprint of its own Base would touch the other Base
- **THEN** the Crew bar stops at contact and the other Base is not overlapped

#### Scenario: Selection stops as one rigid body
- **WHEN** two Bases are selected and the user drags them so that one of them would hit a third Base
- **THEN** both selected Bases stop together and have moved by the same offset

#### Scenario: No sliding along the edge
- **WHEN** the user drags a Base diagonally against another Base so that the pointer would let it slide along the contact
- **THEN** the Base stays at its last contact position and does not slide

#### Scenario: Shape follows the pointer again after retreating
- **WHEN** a dragged Base is stopped at contact and the user moves the pointer back away from the obstacle without releasing
- **THEN** the Base follows the pointer again

#### Scenario: Free area stays unconstrained
- **WHEN** the user drags a Base through an area where it touches no other Base
- **THEN** the Base follows the pointer exactly

#### Scenario: Overlapping pair can be separated
- **WHEN** two Bases already overlap at the start of a drag (for example in a loaded document) and the user drags one of them away
- **THEN** the dragged Base moves freely

#### Scenario: The magnet does not move a stopped Base off the contact
- **WHEN** the magnet is on and the user drags a Base toward another Base past the point of contact
- **THEN** the two Bases stay at exact contact, with no overlap, and the stopped Base is not on a grid point

#### Scenario: The contact wins over a guide
- **WHEN** the guides are on and the user drags a Base toward another Base so that the pointer would both overlap it and put one of the Base's edges within the threshold of one of its edges
- **THEN** the Base stops at exact contact with the other Base, no overlap, and no guide is drawn

#### Scenario: A marker may overlap another Base
- **WHEN** the rule is on and the user drags a marker across the outline of another Base and releases
- **THEN** the marker follows the pointer without stopping, the other Base has not moved, and no message is shown

#### Scenario: A marker adds nothing to the footprint of its Base
- **WHEN** a marker overhangs the outline of its Base and the user drags that Base toward another Base
- **THEN** the Base stops when its outline touches the other Base, as if the marker were not there

#### Scenario: A star adds nothing to the footprint of its Base
- **WHEN** a star overhangs the outline of its Base and the user drags that Base toward another Base
- **THEN** the Base stops when its outline touches the other Base, as if the star were not there

### Requirement: The non-overlap rule is a document setting

The system SHALL offer a switch that disables the non-overlap rule for the current document, enabled by default. The setting SHALL be part of the document state, so that it travels with the document. When the rule is disabled, Bases SHALL be able to overlap freely. Enabling the rule again SHALL move nothing: it applies to later gestures only.

#### Scenario: Rule is enabled by default
- **WHEN** a new document is opened
- **THEN** the non-overlap switch is on and a Base cannot be dragged over another one

#### Scenario: Disabling lets Bases overlap
- **WHEN** the user turns the non-overlap switch off and drags a Base over another Base
- **THEN** the Base follows the pointer and the two Bases overlap

#### Scenario: Enabling again moves nothing
- **WHEN** two Bases overlap with the rule off and the user turns the switch on
- **THEN** neither Base moves

#### Scenario: Setting is stored in the document
- **WHEN** the user turns the switch off
- **THEN** the document state reports the rule as disabled

### Requirement: A created Base is placed beside the Bases it would overlap

The system SHALL, when the non-overlap rule is enabled and the user creates a Base whose footprint would overlap the footprint of another Base, place the new Base to the right of the Bases it would overlap, with its top edge on the top edge of the footprint of the first Base it would overlap — the Base drawn first among those it overlaps — and with a gap of 16 document units between its footprint and theirs. The footprint of an existing Base is its outline plus all the shapes it contains, at every depth, including parts that overhang (B2 in `unfix/17-regles-implicites.md`). When that place would bring the new Base closer than the gap to another Base, the new Base SHALL move further right along the same top line, to the first place where no Base is closer than the gap, and SHALL keep the top edge it was given. The group of shapes moved as one rigid body — a pasted or a duplicated group that holds a Base, see `clipboard` — SHALL follow the same rule, with the top edge of the whole group on the top edge of the footprint of the first Base it would overlap. No existing shape SHALL move. When the rule is disabled, or the click point is free, the Base SHALL be created centered on the click. A shape that is not a Base SHALL always be created centered on the click, over a Base or not, because only Bases are subject to the rule. The gap applies to creation only: dragging keeps stopping at exact contact. The magnet of `grid-snap` SHALL NOT override this placement: the created Base SHALL keep the gap and its top edge and MAY be off the grid.

#### Scenario: A Base created in free space is centered on the click
- **WHEN** the user arms the Base tool and clicks a point where the new Base would touch no other Base
- **THEN** the new Base is centered on the click

#### Scenario: A Base created over another is placed beside it
- **WHEN** the user arms the Base tool and clicks a point inside another Base
- **THEN** the new Base stands to the right of that Base, with a gap of 16 document units from its outline, its top edge on the top edge of that Base's footprint, and the other Base has not moved

#### Scenario: The gap is the padding
- **WHEN** the user clicks inside another Base, level with its center and to the right of it, so that the new Base is placed beside it
- **THEN** the gap between the two outlines is at least 16 and less than 17 document units

#### Scenario: The new Base is pushed away from the Base it would overlap
- **WHEN** the user clicks inside another Base, to the left of its center
- **THEN** the new Base is placed to the right of that Base, never to its left

#### Scenario: Several Bases in the way
- **WHEN** two Bases stand side by side, and the user arms the Base tool and clicks inside the left one, near the edge the two share, so that the new Base would overlap both
- **THEN** the new Base stands to the right of the second Base, with the gap, and its top edge is on the top edge of the footprint of the left Base it overlapped first

#### Scenario: Overhanging members count
- **WHEN** a Base has a Crew bar member that extends beyond its outline, and the user creates a Base at a point that is outside the outline but inside the overhanging part
- **THEN** the new Base stands to the right of the member, with the gap from the member and from the outline

#### Scenario: The top line counts an overhanging member
- **WHEN** a Base holds a Crew bar that extends above its outline, and the user creates a Base inside the outline
- **THEN** the new Base's top edge is on the top edge of the bar, above the top of the outline, and its gap from the Base is the padding

#### Scenario: A nested overhang counts for a created Base
- **WHEN** a Base holds a Turf whose Crew bar extends beyond the outline, and the user creates a Base inside that overhanging part
- **THEN** the new Base keeps the gap from the Crew bar

#### Scenario: With the rule off a Base is created where clicked
- **WHEN** the user turns the non-overlap switch off, arms the Base tool and clicks inside another Base
- **THEN** the new Base is centered on the click and overlaps the other Base

#### Scenario: Other shapes may overlap a Base
- **WHEN** the rule is on and the user creates a Crew bar and a Turf by clicking inside a Base
- **THEN** both are centered on their clicks

#### Scenario: Dragging still stops at contact
- **WHEN** the user drags a Base against another one after creating Bases
- **THEN** the dragged Base stops at exact contact, with no padding

#### Scenario: The placement wins over the magnet
- **WHEN** the magnet is on and the user creates a Base at a point inside another Base
- **THEN** the new Base keeps the gap of the creation padding from the other Base and its top edge is on the top edge of its footprint, even though that place is off the grid

### Requirement: Resizing a member respects the footprint

The system SHALL stop a shape that has a Base ancestor — a Crew, a Forum, a Turf or any other kind contained in a Base, directly or through other containers — that is resized at exact contact with another Base when the resize would make the footprint of its own Base (the outline plus all the shapes it contains, B2 in `unfix/17-regles-implicites.md`) overlap that other Base. The shape SHALL stop growing with no message and no sliding, and SHALL follow the pointer again as soon as the pointer moves back so that the resize no longer causes an overlap. A resize that causes no overlap SHALL NOT be constrained. A shape that has no Base ancestor and is resized (the Turf outside every Base, the Post-it, the free text) SHALL NOT be constrained. Contact SHALL be exact in document coordinates at every zoom level. This requirement applies only while the member resize setting is on (see below), whatever the state of the Base non-overlap setting.

#### Scenario: A Crew stops growing at contact with another Base
- **WHEN** a Platform Crew is a member of a Base and the user drags its right handle toward another Base, past the point of contact
- **THEN** the Crew stops at contact with the other Base without overlapping it, and no message is shown

#### Scenario: A Crew follows the pointer again after retreating
- **WHEN** the user drags the right handle of a Crew past the point of contact and then moves the pointer back
- **THEN** the Crew follows the pointer again as soon as it no longer causes an overlap

#### Scenario: A resize that overlaps nothing is free
- **WHEN** the user resizes a Crew inside its Base, away from any other Base
- **THEN** the Crew takes the size asked

#### Scenario: A Forum stops at contact too
- **WHEN** a Forum is a member of a Base and the user drags its top handle toward another Base, past the point of contact
- **THEN** the Forum stops at contact with the other Base without overlapping it

#### Scenario: A Turf contained by a Base stops at contact
- **WHEN** a Turf belongs to a Base and the user drags its right handle toward another Base, past the point of contact
- **THEN** the Turf stops at contact with the other Base without overlapping it

#### Scenario: A Turf may be resized over a Base
- **WHEN** the user resizes a Turf that has no Base ancestor so that it covers two Bases
- **THEN** the Turf takes the size asked and the Bases have not moved

#### Scenario: Escape cancels a stopped resize
- **WHEN** the user drags the handle of a Crew past the point of contact, presses Escape, and releases
- **THEN** the Crew is back at the size it had before the gesture

### Requirement: Resizing a Base respects the footprint

While the Base non-overlap setting is on, the system SHALL stop a Base being resized at exact contact with the footprint of another Base (the outline plus all the shapes it contains, at every depth, including the parts that overhang, B2 in `unfix/17-regles-implicites.md`). The footprint of the Base being resized SHALL be the one it has after its children are scaled (see `shape-resize`), or its current one when the member scaling is off. The Base SHALL stop growing with no message and SHALL NOT slide along the contact; it SHALL follow the pointer again as soon as the pointer moves back so that the resize no longer causes an overlap. A resize that causes no overlap SHALL NOT be constrained. Two Bases whose footprints already overlap when the gesture starts SHALL NOT constrain each other for that gesture, so that the user can always get out of an overlap. Contact SHALL be exact in document coordinates at every zoom level. With the Base non-overlap setting off, a Base SHALL be resized freely. This requirement SHALL depend on the Base non-overlap setting alone: it applies whatever the state of the member scaling setting. The magnet of `grid-snap` SHALL NOT override this stop: a Base resized at contact SHALL keep that contact. The alignment guides of `alignment-guides` SHALL NOT override it either: a Base stopped at contact SHALL keep that contact, and the guides and size markers drawn SHALL be those of the final box.

#### Scenario: A Base stops growing at contact with another Base
- **WHEN** the user drags the right handle of a Base toward another Base, past the point of contact
- **THEN** the Base stops touching the other Base without overlapping it, and no message is shown

#### Scenario: The footprint after scaling counts
- **WHEN** a Base holds a Crew bar that overhangs its outline, and the user drags the right handle of the Base toward another Base so that the scaled bar would reach it first
- **THEN** the Base stops when the scaled Crew touches the other Base, before the two outlines touch

#### Scenario: A Base resize contact is the same at every zoom level
- **WHEN** the camera is at 50 % and the user resizes a Base against another one, then the same is done at 400 %
- **THEN** the right edge of the resized Base is at the same document coordinate, within one hundredth of a document unit, at both zoom levels

#### Scenario: A stopped Base resize does not slide
- **WHEN** the user drags a handle of a Base diagonally against another Base so that the pointer would let it slide along the contact
- **THEN** the Base stays at its last contact size and does not slide

#### Scenario: A Base follows the pointer again after retreating
- **WHEN** a resized Base is stopped at contact and the user moves the pointer back so that the resize no longer causes an overlap, without releasing
- **THEN** the Base follows the pointer again

#### Scenario: A Base resize that overlaps nothing is free
- **WHEN** the user resizes a Base away from any other Base
- **THEN** the Base takes the size asked

#### Scenario: A Base stops at contact with the member scaling off
- **WHEN** the user turns the member scaling switch off and drags the right handle of a Base that holds a Crew past the contact with another Base
- **THEN** the Base stops at contact, using the footprint its members have at their current size

#### Scenario: With the rule off a Base is resized freely
- **WHEN** the user turns the Base non-overlap switch off and resizes a Base so that its footprint covers another Base
- **THEN** the Base takes the size asked and the two Bases overlap

#### Scenario: An overlapping pair can be resized without constraint
- **WHEN** two Bases already overlap at the start of a gesture and the user resizes one of them
- **THEN** the resized Base follows the pointer freely

#### Scenario: Escape cancels a stopped Base resize
- **WHEN** the user drags the handle of a Base past the point of contact, presses Escape, and releases
- **THEN** the Base and its members are back at the size and position they had before the gesture

#### Scenario: The magnet does not pull a stopped resize off the contact
- **WHEN** the magnet is on and the user drags the right handle of a Base toward another Base past the point of contact
- **THEN** the right edge of the Base stays at exact contact with the other Base, and that edge is not on a grid point

#### Scenario: A Base resize at contact draws no guide
- **WHEN** the guides are on and the user drags the right handle of a Base toward another Base so that the pointer would both overlap it and bring the right edge within the threshold of one of its edges
- **THEN** the Base stops at exact contact with the other Base, and no guide and no size marker are drawn

### Requirement: The member resize rule is a document setting of its own

The system SHALL keep the rule of the previous requirement in a document setting, separate from the Base non-overlap setting, on by default, and stored in the document and in the file. The user SHALL turn it on and off with its own switch in the settings panel of the Display group (see `icon-toolbar`, "The Display group is one button that unfolds a panel of the behavior settings"), which SHALL act at once, SHALL NOT be an undo step, and SHALL NOT change the Base non-overlap setting. The Base non-overlap setting SHALL NOT change this one. The two settings SHALL be independent: the member resize rule is applied or not according to its own setting alone.

#### Scenario: The member resize rule is on by default
- **WHEN** the board is opened
- **THEN** the member resize switch is on and a resize past the contact stops, as above

#### Scenario: Turning it off lets a member overlap another Base
- **WHEN** the user turns the member resize switch off and drags the right handle of a Crew toward another Base, past the point of contact
- **THEN** the Crew takes the size asked and its Base overlaps the other Base

#### Scenario: The two settings do not affect each other
- **WHEN** the user turns the member resize switch off
- **THEN** the Base non-overlap switch is unchanged, and a Base dragged toward another Base still stops at contact

#### Scenario: The member resize rule works with the Base rule off
- **WHEN** the user turns the Base non-overlap switch off and leaves the member resize switch on, and drags the right handle of a Crew past the contact with another Base
- **THEN** the Crew stops at contact

#### Scenario: The setting is not an undo step
- **WHEN** the user turns the member resize switch off and presses undo
- **THEN** the switch is still off and the undo acts on the step before the switch

#### Scenario: The setting travels with the file
- **WHEN** the user turns the member resize switch off, saves, and a fresh page opens the file
- **THEN** the member resize switch is off in the fresh page

### Requirement: A composition command stops Bases at contact

While the Base non-overlap setting is on, the Bases that a composition command (see `selection-composition`) moves or resizes SHALL stop at exact contact with the Bases that the command leaves in place or has already placed, instead of overlapping them. The reference SHALL stay where it is. The other Bases SHALL be processed one by one, from the nearest to the farthest from the reference, each one stopping at the first contact it meets on its way from where it is to the place or the size the command gives it, and the result SHALL NOT need to be exactly aligned. No message SHALL be shown. The footprint of a Base is its outline plus all the shapes it contains, at every depth, including the parts that overhang (B2 in `unfix/17-regles-implicites.md`); the footprint of a Base whose size the command changes is the one it has after its children are scaled. A Base whose footprint already overlaps another Base when the command starts SHALL NOT be constrained by it for that command. With the setting off, every shape SHALL take exactly the place and the size the command gives.

#### Scenario: An alignment stops a Base at contact
- **WHEN** the user aligns a Base left on the reference while another Base that is not selected stands between them
- **THEN** the moving Base stays touching the Base in its way without overlapping it, and no message is shown

#### Scenario: The Bases are placed from the nearest to the farthest
- **WHEN** two Bases on the same side of the reference are aligned left on it, the nearer one first
- **THEN** the nearer Base stops at contact with the reference and the farther one stops at contact with the nearer one

#### Scenario: The footprint of a stopped Base counts its members
- **WHEN** a Base holding a Crew bar that overhangs its outline is aligned toward another Base, member first
- **THEN** the Base stops when the overhanging Crew bar touches the other Base, before the two outlines touch

#### Scenario: With the rule off an alignment is exact
- **WHEN** the user turns the Base non-overlap switch off and aligns a Base on the reference through another Base
- **THEN** the moving Base takes the place the command gives and the two Bases overlap

#### Scenario: Same width stops a Base at contact
- **WHEN** the user presses "Same width" on a Base that would grow into another Base while the rule is on
- **THEN** the Base stops touching the other Base without overlapping it, and no message is shown

#### Scenario: A Base stopped by same width uses the members at their current size
- **WHEN** the member scaling switch is off and a Base holding an overhanging Crew bar is grown by "Same width" toward another Base
- **THEN** the Base stops at contact using the footprint its members have at their current size

#### Scenario: Bases that already overlap are not constrained
- **WHEN** two Bases whose footprints already overlap are selected and one is moved by a command
- **THEN** it takes the place the command gives, freely

### Requirement: A member resized by a composition command respects the member resize rule

While the member resize setting is on (see "The member resize rule is a document setting of its own"), a shape that has a Base ancestor, and whose Base is not selected, whose size a composition command (see `selection-composition`) changes — "same width" or "same height" — SHALL stop at exact contact with the footprint of another Base, as if its handle had been dragged: its size SHALL stop at the first contact, with no message and no sliding. With the setting off, the shape SHALL take exactly the size the command gives. This requirement SHALL depend on the member resize setting alone, whatever the state of the Base non-overlap setting.

#### Scenario: A member resized by same width stops at another Base
- **WHEN** the user presses "Same width" on a Crew bar that is a member of a Base, so that it would grow into another Base, while the member resize switch is on
- **THEN** the Crew bar stops touching the other Base without overlapping it, and no message is shown

#### Scenario: With the member resize setting off it takes the size
- **WHEN** the user turns the member resize switch off and presses "Same width" on a member that would grow into another Base
- **THEN** the member takes the width the command gives and its Base overlaps the other Base
