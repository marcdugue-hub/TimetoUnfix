# Spec Delta

## ADDED Requirements

### Requirement: Resizing a Base across the threshold is one undo step

The system SHALL record one undo step for a resize of a Base that crosses the threshold of `base-marker`, whatever the gesture changed besides the size: the mode, the place of the shape in the paint order and its parent SHALL belong to that single step. Undo SHALL give back the exact box, the former place in the paint order and the former parent, and redo SHALL give back the new ones, without applying the non-overlap rule or the parent rule again. A resize canceled with Escape SHALL restore all three, add no step and keep the redo stack, as any resize does (see `shape-resize`).

#### Scenario: Undo of a resize across the threshold gives the Base its place back
- **WHEN** a Base drawn behind a Crew bar is shrunk under the threshold, so that the marker is drawn in front of the bar, and the user presses undo once
- **THEN** the Base is at its former size and is behind the Crew bar again, and one redo gives the marker and its place in front back

#### Scenario: Undo of a shrink gives the former parent back
- **WHEN** an empty Base that lies on a Turf is shrunk under the threshold, and the user presses undo once and then drags the Turf
- **THEN** the Base has no parent again and does not move with the Turf, and one redo makes the marker follow the Turf again

#### Scenario: A resize across the threshold canceled with Escape adds no step
- **WHEN** the user shrinks a Base under the threshold, presses Escape, releases, and presses undo once
- **THEN** the Base has its former size, the undo reverts the gesture before the canceled one, and the redo stack is unchanged

### Requirement: Reducing and enlarging a Base are undo steps

The system SHALL record one undo step for a press on the marker button of the Base toolbar (see `base-marker`), whether it reduces a Base to a marker or enlarges a marker back into a Base, with everything the command changed — the size, the place in the paint order and the parent. Undo SHALL restore the box and the place the shape had before the press, and redo SHALL restore those it had after it, without applying any rule again. Showing the toolbar and the state of its buttons SHALL NOT be undo steps, and a marker button that the toolbar does not offer SHALL add no step.

#### Scenario: Undo of a reduce gives the Base back
- **WHEN** an empty Base is reduced to a marker with its toolbar and the user presses undo once
- **THEN** the Base is 416 by 400, is drawn as a Base again and is back at its place in the paint order, and one redo gives the 64 by 64 marker back

#### Scenario: Undo of an enlarge gives the marker back
- **WHEN** a marker is enlarged with its toolbar and the user presses undo once, then redo once
- **THEN** the undo gives the 64 by 64 marker back, and the redo gives the 416 by 400 Base back
