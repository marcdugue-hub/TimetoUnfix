# Spec Delta

## MODIFIED Requirements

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
