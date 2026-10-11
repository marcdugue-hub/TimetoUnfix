# Spec Delta

## Purpose

Defines how shapes belong to a Base, how they stack inside it, and the default rule that two Bases never overlap. It is the behavior the canvas must offer before any unFIX shape library is built on it.

## ADDED Requirements

### Requirement: Membership by drop

The system SHALL make a shape a member of the Base on which the user drops it, and SHALL leave a shape that is dropped outside every Base free. Dropping a member onto another Base SHALL move its membership to that Base. A member SHALL follow its Base when the Base is moved.

#### Scenario: Drop onto a Base joins it
- **WHEN** the user drags a free shape from the canvas and drops it inside a Base
- **THEN** moving that Base afterwards moves the shape by the same offset

#### Scenario: Drop outside a Base stays free
- **WHEN** the user drops a shape on the canvas outside every Base and then moves a nearby Base
- **THEN** the shape does not move

#### Scenario: Drag to another Base changes membership
- **WHEN** the user drags a member of Base A and drops it inside Base B
- **THEN** moving Base B moves that shape and moving Base A no longer does

#### Scenario: Drag out of a Base frees the member
- **WHEN** the user drags a member of a Base and drops it outside every Base
- **THEN** moving that Base afterwards no longer moves the shape

### Requirement: Members follow Base resize

The system SHALL keep each member at the same relative position within its Base when the user resizes the Base. Member sizes SHALL NOT change.

#### Scenario: Enlarging a Base repositions members
- **WHEN** the user drags a corner handle of a Base to double its width and height
- **THEN** each member keeps its relative position within the Base and keeps its own size

### Requirement: Members are not clipped by their Base

A member SHALL stay fully visible and selectable where it extends beyond the outline of its Base, as the unFIX diagram requires (L3 in `unfix/02-lire-le-schema.md`).

#### Scenario: Overhanging member is fully visible
- **WHEN** the user drops a Crew bar wider than a Base so that both ends lie beyond the Base outline
- **THEN** the whole bar is visible, including the parts outside the outline

#### Scenario: Overhanging part is selectable
- **WHEN** the user clicks the part of a member that lies outside the outline of its Base
- **THEN** that member becomes selected

### Requirement: Default layering by shape type

Inside a Base, the system SHALL stack members by shape type, back to front, following the layering order L in `unfix/02-lire-le-schema.md`, regardless of the order in which the shapes were created or dropped.

#### Scenario: Later Forum goes behind an earlier Crew
- **WHEN** the user drops a Crew bar inside a Base and then drops a Forum overlapping it
- **THEN** the Forum is drawn behind the Crew bar

#### Scenario: Turf goes behind a Crew and in front of a Forum
- **WHEN** a Base holds a Forum, a Turf and a Crew bar that overlap one another
- **THEN** the Turf is drawn in front of the Forum and behind the Crew bar

#### Scenario: Re-parented shape is layered by type in its new Base
- **WHEN** the user drags a Crew bar from Base A and drops it onto a Forum inside Base B
- **THEN** the Crew bar is drawn in front of that Forum

### Requirement: Manual layer override

The user SHALL be able to bring a member forward or send it backward with the arrange commands, and the system SHALL keep that choice until the user changes it.

#### Scenario: Send a Crew behind a Forum
- **WHEN** the user selects a Crew bar overlapping a Forum and sends it backward until it is behind the Forum
- **THEN** the Crew bar is drawn behind the Forum

#### Scenario: Override survives moving the Base
- **WHEN** the user has sent a Crew bar behind a Forum and then moves their Base
- **THEN** the Crew bar is still drawn behind the Forum

### Requirement: Bases do not overlap by default

While the non-overlap rule is enabled, the system SHALL NOT let two Bases overlap. The footprint of a Base SHALL be its outline together with all its members, including the parts of members that extend beyond the outline (B2 in `unfix/17-regles-implicites.md`). A move, resize, paste, duplicate or creation that would make two footprints overlap SHALL stop at the last position where they do not overlap, with no warning or message. Everything moved by the same gesture SHALL stop together as one rigid body.

#### Scenario: Move stops at contact
- **WHEN** the user drags Base A toward Base B until their footprints touch and keeps dragging into B
- **THEN** Base A stays at the position where the footprints touch and the two footprints do not overlap

#### Scenario: Footprint includes overhanging members
- **WHEN** Base A holds a Crew bar that extends beyond its outline and the user drags A toward Base B
- **THEN** A stops when the end of the bar touches B, before A's outline itself reaches B

#### Scenario: Selection stops as one rigid body
- **WHEN** the user selects Base A and a free shape, then drags both toward Base B until A's footprint touches B
- **THEN** A and the free shape both stop and keep the same offset between them

#### Scenario: Resize stops at contact
- **WHEN** the user enlarges Base A with a corner handle until its footprint touches Base B and keeps dragging
- **THEN** A stops growing at contact and does not overlap B

#### Scenario: Growing a member stops at contact
- **WHEN** the user widens a Crew bar that is a member of Base A until its end touches Base B and keeps dragging
- **THEN** the bar stops growing at contact and A's footprint does not overlap B

#### Scenario: Paste never produces overlapping Bases
- **WHEN** the user copies Base A and pastes it while the paste position would overlap Base B
- **THEN** the pasted copy exists, no two footprints overlap, and the original Bases have not moved

#### Scenario: Free area stays unconstrained
- **WHEN** the user moves a Base with no other Base near it
- **THEN** the Base follows the pointer exactly
