# Spec Delta

## MODIFIED Requirements

### Requirement: Same width and same height copy one side of the reference

The system SHALL set the width of every other selected shape to the width of the reference when the user presses "Same width", and its height when the user presses "Same height", keeping the top-left corner of the shape and changing nothing else: no other coordinate, no size on the other axis, no kind, no label, no parent and no place in the paint order. A shape that cannot be resized SHALL be left as it is and SHALL NOT take the size of the reference. A group SHALL be left as it is by the two commands, because a group has no resize: its shapes SHALL keep their size and place. A shape SHALL never go below the minimum size of its kind; a kind whose text grows its shape (the Post-it, the free text) SHALL keep the height its text needs at its width, which the page measures and hands to the core as data. A container whose width or height the command changes SHALL scale the shapes it holds as a resize with a handle does, at every depth (see `shape-resize`).

#### Scenario: Same width takes the width of the reference
- **WHEN** the user selects a bar that is 100 wide and Shift-clicks a bar that is 200 wide, then presses "Same width"
- **THEN** the second bar is 100 wide, its top-left corner has not moved, and the first bar has not changed

#### Scenario: Same height takes the height of the reference
- **WHEN** the user selects a bar that is 44 high and Shift-clicks a Turf that is 200 high, then presses "Same height"
- **THEN** the Turf is 44 high, its top-left corner has not moved, and the bar has not changed

#### Scenario: Same width on a Turf scales its Crews
- **WHEN** the user selects a bar that is 100 wide and Shift-clicks a Turf that is 200 wide and holds a Crew bar that is 120 wide, then presses "Same width"
- **THEN** the Turf is 100 wide, its top-left corner has not moved, and the Crew bar is 60 wide at the same relative place in the Turf

#### Scenario: An avatar is left as it is by same width
- **WHEN** the user selects a bar and Shift-clicks an avatar, then presses "Same width"
- **THEN** the avatar has the size it had and the bar has not changed

#### Scenario: A shape stops at the minimum width of its kind
- **WHEN** the user selects a bar that is 20 wide and Shift-clicks a bar that is 200 wide, then presses "Same width"
- **THEN** the second bar is 40 wide, the minimum of a Crew, and the first bar has not changed

#### Scenario: A Post-it keeps the height its text needs
- **WHEN** the user selects a bar that is 44 high and Shift-clicks a Post-it whose text needs more height, then presses "Same height"
- **THEN** the Post-it is as high as its text needs at its width, and not 44

#### Scenario: A group is left as it is by same width and same height
- **WHEN** the user selects a bar and Shift-clicks a group, then presses "Same width" and "Same height"
- **THEN** every shape of the group keeps its size and its place, and the bar has not changed
