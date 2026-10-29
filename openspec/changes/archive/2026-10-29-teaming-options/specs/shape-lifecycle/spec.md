# Spec Delta

## ADDED Requirements

### Requirement: A team stamp takes its place and its parent like an avatar

The system SHALL create a team stamp in the paint order after the shapes of its rank or a lower one and before the shapes of a higher one, and SHALL give it the parent that its place calls for, by the rules of "Created shapes take their place in the paint order", "Membership of a created shape" and "The parent of a shape is recomputed when a move ends" above, since its definition says that it is contained and contains nothing (see `teaming-options` and `shape-definitions`). The parent of a stamp SHALL be the topmost container drawn below it whose outline contains its center, or none; a stamp SHALL NOT be the parent of any shape, so that a shape created over a stamp belongs to the container below it.

#### Scenario: A team stamp goes in front of existing Crews
- **WHEN** a document holds a Value Stream Crew and a Capability Crew and the user creates a team stamp
- **THEN** the stamp is after both Crews in the paint order

#### Scenario: A Crew created later stays behind a team stamp
- **WHEN** a document holds a team stamp and the user creates a Capability Crew
- **THEN** the Capability Crew is before the stamp in the paint order

#### Scenario: A team stamp created on a Crew takes it for parent
- **WHEN** the user creates a Base, a Crew bar inside it, and a team stamp whose centre lies on the Crew bar
- **THEN** the stamp has the Crew bar as its parent, and dragging the Crew bar moves the stamp

#### Scenario: A shape created over a team stamp belongs to the container below
- **WHEN** a team stamp lies on a Crew bar and the user creates an avatar whose centre lies on the stamp
- **THEN** the avatar has the Crew bar as its parent, and not the stamp

#### Scenario: A team stamp dropped on a Crew bar changes its parent
- **WHEN** a Base holds a Crew bar and a team stamp on the Base away from the Crew bar, and the user drags the stamp onto the Crew bar
- **THEN** the stamp has the Crew bar as its parent, and dragging the Crew bar moves the stamp

#### Scenario: A team stamp dragged off a Crew bar leaves it
- **WHEN** a Crew bar holds a team stamp and the user drags the stamp outside every container
- **THEN** the stamp has no parent, and dragging the Crew bar no longer moves it
