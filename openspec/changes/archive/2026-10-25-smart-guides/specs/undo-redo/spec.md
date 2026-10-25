# Spec Delta

## MODIFIED Requirements

### Requirement: One gesture is one undo step

The system SHALL record one undo step for each completed gesture, whatever the number of shapes it changed, including the shapes carried by a Base, the members scaled by a Base resize, any snap made by the magnet (see `grid-snap`), any shift made by the alignment guides and any size matched to another shape (see `alignment-guides`), and any correction made by the non-overlap rule. Undo SHALL restore the exact document state from before the gesture, and redo SHALL restore the exact state from after it, without applying the non-overlap rule again.

#### Scenario: Undo restores a moved Base and its members
- **WHEN** the user drags a Base with two members and presses the undo shortcut once
- **THEN** the Base and both members are back at their positions from before the drag

#### Scenario: Undo of a stopped move restores the start
- **WHEN** the user drags a Base against another one so that it stops at contact, releases, and presses undo once
- **THEN** the Base is back at its position from before the drag

#### Scenario: Redo restores the exact stopped position
- **WHEN** the user undoes a move that stopped at contact and then redoes it
- **THEN** the Base is at the same contact position as after the original move, and the two Bases do not overlap

#### Scenario: Undo of a moved selection is one step
- **WHEN** the user drags a selection of two Bases and presses undo once
- **THEN** both Bases and their members are back at their original positions

#### Scenario: Undo restores a resized Base and its members
- **WHEN** the user resizes a Base that holds a Crew and an avatar, releases, and presses the undo shortcut once
- **THEN** the Base, the Crew and the avatar are back at their size and position from before the gesture

#### Scenario: Redo restores the scaled members
- **WHEN** the user resizes a Base with its members, undoes, and redoes
- **THEN** the Base and every member have exactly the size and position they had after the resize

#### Scenario: Several gestures undo in reverse order
- **WHEN** the user performs three separate drags and presses undo three times
- **THEN** the shapes pass through the state after the second drag, then after the first, then the original state

#### Scenario: A snapped drag is one undo step
- **WHEN** the magnet is on and the user drags a shape to a grid point and presses undo once
- **THEN** the shape is back at its position from before the drag, and one redo puts it back on the same grid point

#### Scenario: A move with guides is one undo step
- **WHEN** the guides are on and the user drags a shape onto an alignment with another shape, releases, and presses undo once
- **THEN** the shape is back at its position from before the drag, no guide is drawn, and one redo puts it back on the same alignment
