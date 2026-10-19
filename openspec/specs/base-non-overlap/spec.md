# base-non-overlap Specification

## Purpose

Defines the default rule that two Bases never overlap, and the per-document switch that lets the user turn it off. The rule comes from a practice convention (B1 to B3 in `unfix/17-regles-implicites.md`), and the user always keeps the freedom to override it.

## Requirements

### Requirement: Bases do not overlap by default

The system SHALL stop a Base at exact contact with another Base when a move would make them overlap. The footprint of a Base is its outline plus all its members, including parts that overhang the outline (B2). When several shapes are selected, the whole selection SHALL stop together as one rigid body, with the same offset applied to all of it, and the shapes SHALL NOT slide along the edge of the obstacle. The shapes SHALL follow the pointer again as soon as the pointer moves back so that the move no longer causes an overlap. A move that causes no overlap SHALL NOT be constrained. Contact SHALL be exact in document coordinates at every zoom level.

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
