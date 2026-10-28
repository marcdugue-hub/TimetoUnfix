## ADDED Requirements

### Requirement: The snap of a marker to 64 by 64 is part of the step of its gesture

The system SHALL record the snap of a Base to 64 by 64 (see "A Base that ends a resize as a marker takes 64 by 64" in `shape-resize` and "A composition command that takes a Base under the threshold ends it as a marker of 64 by 64" in `selection-composition`) in the single step of the gesture or of the command that caused it, with the size, the place in the paint order and the parent. Undo SHALL give the Base the size, the place and the parent it had before the gesture, and never the box shown at the release; redo SHALL give back the 64 by 64 marker, without applying the snap again. A gesture that ends on the box the shape already had SHALL add no step.

#### Scenario: Undo of a shrink gives the Base the size from before the gesture
- **WHEN** the user drags the right handle of an empty 416 by 400 Base far to the left and releases, then presses undo once
- **THEN** the Base is 416 by 400 and is drawn as a Base, and one redo gives the 64 by 64 marker back

#### Scenario: Undo of a marker resized again gives the 64 by 64 marker back
- **WHEN** the user drags the bottom right handle of a 64 by 64 marker out until the box shown is 90 by 80, releases, and presses undo once
- **THEN** the marker is 64 by 64 at its former center, and one redo gives the 64 by 64 marker around the center of the 90 by 80 box back

#### Scenario: Undo of a composition command that made a marker gives the Base back
- **WHEN** the user presses "Same width" on an empty 416 by 400 Base with a reference Base that is 80 wide, and presses undo once
- **THEN** the Base is 416 by 400 and is drawn as a Base, and one redo gives the 64 by 64 marker back
