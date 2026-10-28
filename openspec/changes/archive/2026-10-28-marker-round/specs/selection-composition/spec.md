## ADDED Requirements

### Requirement: A composition command that takes a Base under the threshold ends it as a marker of 64 by 64

The system SHALL set, when a composition command that changes the width or the height of a Base ends ("Same width", "Same height"), every Base that is then in marker mode (see `base-marker`) to 64 by 64 document units around the center of the box the command gave it, in the same undo step as the command. The command SHALL otherwise be as it is: a Base that holds a shape SHALL stop at 96 on the side (see `shape-resize`), the threshold SHALL stay 96, and the other shapes SHALL be left as the command leaves them.

#### Scenario: Same width with a narrow reference ends 64 by 64
- **WHEN** the user presses "Same width" on an empty 416 by 400 Base with a reference Base that is 80 wide
- **THEN** the Base is 64 by 64, its center is the center of the 80 by 400 box the command gave it, and it is drawn as a marker

#### Scenario: Same height with a short reference ends 64 by 64
- **WHEN** the user presses "Same height" on an empty 416 by 400 Base with a reference Base that is 70 high
- **THEN** the Base is 64 by 64, its center is the center of the 416 by 70 box the command gave it, and it is drawn as a marker
