# Spec Delta

## ADDED Requirements

### Requirement: A lifecycle badge takes its place and its parent like an avatar

The system SHALL create a lifecycle badge in the paint order after the shapes of its rank or a lower one and before the shapes of a higher one, and SHALL give it the parent that its place calls for, by the rules of "Created shapes take their place in the paint order", "Membership of a created shape" and "The parent of a shape is recomputed when a move ends" above, since its definition says that it is contained and contains nothing (see `lifecycle-badges` and `shape-definitions`). The parent of a badge SHALL be the topmost container drawn below it whose outline contains its center, or none; a badge SHALL NOT be the parent of any shape, so that a shape created over a badge belongs to the container below it.

#### Scenario: A lifecycle badge goes in front of existing Crews
- **WHEN** a document holds a Value Stream Crew and a Capability Crew and the user creates a lifecycle badge
- **THEN** the badge is after both Crews in the paint order

#### Scenario: A Crew created later stays behind a lifecycle badge
- **WHEN** a document holds a lifecycle badge and the user creates a Capability Crew
- **THEN** the Capability Crew is before the badge in the paint order

#### Scenario: A lifecycle badge created on a Turf takes it for parent
- **WHEN** the user creates a Base, a Turf inside it, and a lifecycle badge whose center lies on the Turf
- **THEN** the badge has the Turf as its parent, and dragging the Turf moves the badge

#### Scenario: A shape created over a lifecycle badge belongs to the container below
- **WHEN** a lifecycle badge lies on a Crew bar and the user creates an avatar whose center lies on the badge
- **THEN** the avatar has the Crew bar as its parent, and not the badge

#### Scenario: A lifecycle badge dropped on a Turf changes its parent
- **WHEN** a Base holds a Turf and a lifecycle badge on the Base away from the Turf, and the user drags the badge onto the Turf
- **THEN** the badge has the Turf as its parent, and dragging the Turf moves the badge

#### Scenario: A lifecycle badge dragged off a Turf leaves it
- **WHEN** a Turf holds a lifecycle badge and the user drags the badge outside every container
- **THEN** the badge has no parent, and dragging the Turf no longer moves it
