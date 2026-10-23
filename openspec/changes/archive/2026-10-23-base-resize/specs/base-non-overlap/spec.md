# Spec Delta

## ADDED Requirements

### Requirement: Resizing a Base respects the footprint

While the Base non-overlap setting is on, the system SHALL stop a Base being resized at exact contact with the footprint of another Base (the outline plus all its members, including the parts that overhang, B2 in `unfix/17-regles-implicites.md`). The footprint of the Base being resized SHALL be the one it has after its members are scaled (see `shape-resize`), or its current one when the member scaling is off. The Base SHALL stop growing with no message and SHALL NOT slide along the contact; it SHALL follow the pointer again as soon as the pointer moves back so that the resize no longer causes an overlap. A resize that causes no overlap SHALL NOT be constrained. Two Bases whose footprints already overlap when the gesture starts SHALL NOT constrain each other for that gesture, so that the user can always get out of an overlap. Contact SHALL be exact in document coordinates at every zoom level. With the Base non-overlap setting off, a Base SHALL be resized freely. This requirement SHALL depend on the Base non-overlap setting alone: it applies whatever the state of the member scaling setting.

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
