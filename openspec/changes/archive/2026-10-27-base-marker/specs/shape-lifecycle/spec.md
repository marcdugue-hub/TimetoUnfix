# Spec Delta

## ADDED Requirements

### Requirement: The membership of a marker

The system SHALL apply the rule of "Membership of a created shape" and of "The parent of a shape is recomputed when a move ends" to a Base drawn as a marker (see `base-marker`) with the role that the mode gives it: a marker is contained, so it SHALL take the topmost container drawn below it whose outline holds its centre — a Base, a Turf, a Crew or a Forum — and it SHALL follow that container when the container moves. A marker SHALL NOT be a container, so a shape whose centre lies on a marker SHALL take the container below it as its parent. A Base SHALL take the parent its mode gives it when it becomes a marker, and its place in the paint order SHALL be the one of the marker then, in the same undo step as the size change (see `undo-redo`). A Base grown back SHALL be a container again, shall take the parent of a Base, and SHALL contain the shapes drawn on it, without taking back the shapes it had before it became a marker.

#### Scenario: A Base shrunk into a marker takes the container under it as parent
- **WHEN** an empty Base lies inside a Turf and the user shrinks it under the threshold, then drags the Turf
- **THEN** the marker has the Turf as its parent and moves with it

#### Scenario: A marker dropped on a Base follows it
- **WHEN** the user drags a marker whose centre lies on another Base and then drags that Base
- **THEN** the marker has that Base as its parent and moves with it

#### Scenario: A marker dropped on a Turf follows it
- **WHEN** the user drags a marker whose centre lies on a Turf and then drags the Turf
- **THEN** the marker has the Turf as its parent and moves with it

#### Scenario: A marker dropped on a Crew follows it
- **WHEN** the user drags a marker whose centre lies on a Governance Crew and then drags the Crew
- **THEN** the marker has the Crew as its parent and moves with it

#### Scenario: A marker dropped on a Forum follows it
- **WHEN** the user drags a marker whose centre lies on a Forum and then drags the Forum
- **THEN** the marker has the Forum as its parent and moves with it

#### Scenario: A shape created on a marker belongs to the container below
- **WHEN** a marker lies inside a Base and the user creates a Crew bar whose centre lies on the marker
- **THEN** the Crew bar has the Base as its parent and not the marker

#### Scenario: A Base grown back contains again
- **WHEN** a marker inside a Turf is grown back into a Base and the user creates a Crew bar whose centre lies on it
- **THEN** the Crew bar has the Base as its parent
