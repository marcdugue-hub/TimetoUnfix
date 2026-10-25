# Spec Delta

## MODIFIED Requirements

### Requirement: Moving a Base with its members

The system SHALL move every member of a Base by the same offset as the Base when the Base moves, whether the drag starts on its outline or anywhere inside it. Moving a member alone SHALL NOT move its Base or the other members. When several shapes are selected, pressing on any of them and dragging SHALL move the whole selection by the same offset. While the magnet is on (see `grid-snap`), the top-left corner of the bounding box of the moved set SHALL land on the nearest grid point, and the whole set SHALL move by the same offset, so that the members of a Base, the shapes of a selection and the shapes of a group SHALL NOT be snapped on their own. While the guides are on (see `alignment-guides`), the moved set SHALL also shift, on each axis independently, onto the alignment lines of the other shapes, by the same offset for every shape of the set, so that a member, a shape of a selection and a shape of a group SHALL NOT be aligned on their own.

#### Scenario: Members follow their Base
- **WHEN** the user drags a Base that has two members
- **THEN** the Base and both members have moved by the same offset

#### Scenario: A drag from inside a Base moves it with its members
- **WHEN** the user presses inside a Base that has two members, at a point covered by no member, and drags 40 pixels
- **THEN** the Base and both members have moved by the same offset

#### Scenario: A member moves alone
- **WHEN** the user drags a member of a Base
- **THEN** only that member moves and the Base and the other members stay in place

#### Scenario: A selection moves as a whole
- **WHEN** two Bases are selected and the user drags one of them
- **THEN** both Bases and their members move by the same offset

#### Scenario: The magnet lands a moved shape on the grid
- **WHEN** the magnet is on and the user drags a Crew bar by a distance that is not a multiple of 20 document units
- **THEN** the top-left corner of the Crew bar is at a multiple of 20 on both axes

#### Scenario: The magnet uses the top-left of a Base and its members
- **WHEN** the magnet is on, a Base at an off-grid place holds a member that overhangs its top left, and the user drags the Base
- **THEN** the top-left corner of the bounding box of the Base and its member is at a multiple of 20 on both axes, they moved by the same offset, and the Base is not snapped on its own

#### Scenario: A selection snaps as one block
- **WHEN** the magnet is on and two off-grid shapes are selected with Shift and the user drags one of them
- **THEN** the top-left corner of their bounding box is at a multiple of 20 on both axes, and both shapes moved by the same offset

#### Scenario: A group snaps as one block
- **WHEN** the magnet is on and the user drags a group of two off-grid shapes
- **THEN** the top-left corner of the bounding box of the group is at a multiple of 20 on both axes, and both shapes moved by the same offset
