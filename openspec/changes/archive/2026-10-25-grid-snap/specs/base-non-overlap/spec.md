# Spec Delta

## MODIFIED Requirements

### Requirement: Bases do not overlap by default

The system SHALL stop a Base at exact contact with another Base when a move would make them overlap. The footprint of a Base is its outline plus all its members, including parts that overhang the outline (B2). When several shapes are selected, the whole selection SHALL stop together as one rigid body, with the same offset applied to all of it, and the shapes SHALL NOT slide along the edge of the obstacle. The shapes SHALL follow the pointer again as soon as the pointer moves back so that the move no longer causes an overlap. A move that causes no overlap SHALL NOT be constrained. Contact SHALL be exact in document coordinates at every zoom level. The magnet of `grid-snap` SHALL NOT override this rule: a Base stopped at contact SHALL stay at contact, even when the contact position is not a grid point.

#### Scenario: Move stops at contact
- **WHEN** the user drags a Base toward another Base and keeps moving the pointer past the point of contact
- **THEN** the dragged Base stays touching the other Base without overlapping it, and no message is shown

#### Scenario: Contact is the same at every zoom level
- **WHEN** the camera is at 50 % and the user drags a Base against another one, then the same is done at 400 %
- **THEN** the gap between the two outlines is the same, within one hundredth of a document unit, at both zoom levels

#### Scenario: Footprint includes overhanging members
- **WHEN** a Base has a Crew bar member that extends beyond its outline, and the user drags that Base toward another Base
- **THEN** the dragged Base stops when the overhanging member touches the other Base, before the two outlines touch

#### Scenario: A member dragged alone stops at contact
- **WHEN** the user drags a member of a Base toward another Base so that the footprint of its own Base would touch the other Base
- **THEN** the member stops at contact and the other Base is not overlapped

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

### Requirement: A created Base is placed beside the Bases it would overlap

The system SHALL, when the non-overlap rule is enabled and the user creates a Base whose footprint would overlap the footprint of another Base, place the new Base beside the Bases it would overlap, with a gap of at least the creation padding (16 document units) between its footprint and theirs. The footprint of an existing Base is its outline plus all its members, including parts that overhang (B2 in `unfix/17-regles-implicites.md`). The new Base SHALL be moved away from the center of the footprint it would overlap, along the line from that center to the click, as little as it takes to be free, so that it appears close to where the user clicked. No existing shape SHALL move. When the rule is disabled, or the click point is free, the Base SHALL be created centered on the click. A shape that is not a Base SHALL always be created centered on the click, over a Base or not, because only Bases are subject to the rule. The padding applies to creation only: dragging keeps stopping at exact contact. The magnet of `grid-snap` SHALL NOT override this placement: the created Base SHALL keep the gap and MAY be off the grid.

#### Scenario: A Base created in free space is centered on the click
- **WHEN** the user arms the Base tool and clicks a point where the new Base would touch no other Base
- **THEN** the new Base is centered on the click

#### Scenario: A Base created over another is placed beside it
- **WHEN** the user arms the Base tool and clicks a point inside another Base
- **THEN** the new Base does not overlap that Base, and the other Base has not moved

#### Scenario: The gap is the padding
- **WHEN** the user clicks inside another Base, level with its center and to the right of it, so that the new Base is placed beside it
- **THEN** the gap between the two outlines is at least 16 and less than 17 document units

#### Scenario: The new Base is pushed away from the Base it would overlap
- **WHEN** the user clicks inside another Base, to the right of its center
- **THEN** the new Base is placed to the right of that Base

#### Scenario: Overhanging members count
- **WHEN** a Base has a Crew bar member that extends beyond its outline, and the user creates a Base at a point that is outside the outline but inside the overhanging part
- **THEN** the new Base does not overlap the member and keeps the gap

#### Scenario: Several Bases in the way
- **WHEN** the user clicks a point where the new Base would overlap two Bases at once
- **THEN** the new Base overlaps neither of them, and keeps the gap from both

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
- **THEN** the new Base keeps the gap of the creation padding from the other Base, even though that place is off the grid

### Requirement: Resizing a Base respects the footprint

While the Base non-overlap setting is on, the system SHALL stop a Base being resized at exact contact with the footprint of another Base (the outline plus all its members, including the parts that overhang, B2 in `unfix/17-regles-implicites.md`). The footprint of the Base being resized SHALL be the one it has after its members are scaled (see `shape-resize`), or its current one when the member scaling is off. The Base SHALL stop growing with no message and SHALL NOT slide along the contact; it SHALL follow the pointer again as soon as the pointer moves back so that the resize no longer causes an overlap. A resize that causes no overlap SHALL NOT be constrained. Two Bases whose footprints already overlap when the gesture starts SHALL NOT constrain each other for that gesture, so that the user can always get out of an overlap. Contact SHALL be exact in document coordinates at every zoom level. With the Base non-overlap setting off, a Base SHALL be resized freely. This requirement SHALL depend on the Base non-overlap setting alone: it applies whatever the state of the member scaling setting. The magnet of `grid-snap` SHALL NOT override this stop: a Base resized at contact SHALL keep that contact.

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
