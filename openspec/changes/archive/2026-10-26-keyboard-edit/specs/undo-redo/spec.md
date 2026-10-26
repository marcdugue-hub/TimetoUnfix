# Spec Delta

## MODIFIED Requirements

### Requirement: One gesture is one undo step

The system SHALL record one undo step for each completed gesture, whatever the number of shapes it changed, including the shapes carried by a container at every depth of the containment tree, the children scaled by a Base resize, any snap made by the magnet (see `grid-snap`), any shift made by the alignment guides and any size matched to another shape (see `alignment-guides`), any correction made by the non-overlap rule, any change of parent made by the drop of a move (see `shape-lifecycle`), and each press of an arrow key, which moves the selection by one step and is a gesture of its own (see "The arrow keys move the selection" in `board-interaction`). Undo SHALL restore the exact document state from before the gesture, and redo SHALL restore the exact state from after it, without applying the non-overlap rule again.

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

#### Scenario: Undo restores a nested tree
- **WHEN** the user drags a Base that holds a Turf, a Crew bar in the Turf and an avatar in the Crew bar, and presses undo once
- **THEN** the Base, the Turf, the Crew bar and the avatar are back at their positions from before the drag

#### Scenario: Undo of a move that reparented a shape gives back the former parent
- **WHEN** the user drags a Crew bar from its Base onto another Base and presses undo once
- **THEN** the Crew bar is back at its former position and its first Base is its parent again, and one redo gives it the second Base and its dropped position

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

#### Scenario: An arrow press is one undo step
- **WHEN** the user presses ArrowRight twice with a Base selected and presses undo once
- **THEN** the Base is back at its position after the first press, and the history holds the first press left to undo

#### Scenario: Each arrow press is its own step
- **WHEN** the user presses ArrowDown three times with a Crew bar selected and presses undo three times
- **THEN** the bar passes through its position after the second press, then the first, then its place before the presses

#### Scenario: Redo of an arrow press gives the moved position back
- **WHEN** the user moves a Base with the arrow keys, undoes the presses, and presses the redo shortcut
- **THEN** the Base is back at the position the last press gave it

### Requirement: Selection, camera and settings are not undo steps

Changing the selection, selecting every shape with the select-all shortcut (see `board-interaction`), moving the camera, arming or disarming a creation tool, switching the interface language, and changing a document setting SHALL NOT be undo steps. Undo SHALL revert the last change to the shapes, whatever the user selected, viewed or armed since.

#### Scenario: Selection changes are skipped
- **WHEN** the user drags a Base, then clicks another Base, then clicks empty canvas, and presses undo once
- **THEN** the first Base is back at its position from before the drag

#### Scenario: Camera moves are skipped
- **WHEN** the user drags a Base, scrolls the canvas, zooms, and presses undo once
- **THEN** the Base is back at its position from before the drag

#### Scenario: Undo does not revert the setting
- **WHEN** the user drags a Base, turns the non-overlap switch off, and presses undo
- **THEN** the Base is back at its original position and the switch is still off

#### Scenario: The member scaling switch is not an undo step
- **WHEN** the user moves a Base, turns the member scaling switch off, and presses undo once
- **THEN** the Base is back at its original position and the member scaling switch is still off

#### Scenario: The shadows switch is not an undo step
- **WHEN** the user moves a Base, turns the shadows switch off, and presses undo once
- **THEN** the Base is back at its original position and the shadows switch is still off

#### Scenario: The grid switch is not an undo step
- **WHEN** the user moves a Base, turns the grid switch on, and presses undo once
- **THEN** the Base is back at its original position and the grid switch is still on

#### Scenario: The snap switch is not an undo step
- **WHEN** the user moves a Base, turns the snap switch on, and presses undo once
- **THEN** the Base is back at its original position and the snap switch is still on

#### Scenario: Arming a tool is skipped
- **WHEN** the user drags a Base, arms a creation tool, disarms it with Escape, and presses undo once
- **THEN** the Base is back at its position from before the drag

#### Scenario: Switching the language is skipped
- **WHEN** the user drags a Base, switches the interface language, and presses undo once
- **THEN** the Base is back at its position from before the drag and the language is unchanged

#### Scenario: Select all is not an undo step
- **WHEN** the user drags a Base, presses the select-all shortcut, and presses undo once
- **THEN** the Base is back at its position from before the drag
