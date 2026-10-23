# Spec Delta

## MODIFIED Requirements

### Requirement: One gesture is one undo step

The system SHALL record one undo step for each completed gesture, whatever the number of shapes it changed, including the shapes carried by a Base, the members scaled by a Base resize, and any correction made by the non-overlap rule. Undo SHALL restore the exact document state from before the gesture, and redo SHALL restore the exact state from after it, without applying the non-overlap rule again.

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

### Requirement: Canceled gestures leave no step

A gesture canceled with Escape SHALL NOT add an undo step and SHALL NOT clear the redo stack.

#### Scenario: Canceled drag adds nothing to the history
- **WHEN** the user drags a Base, cancels with Escape, and presses undo
- **THEN** the undo reverts the gesture before the canceled one, not the canceled drag

#### Scenario: Canceled drag keeps the redo stack
- **WHEN** the user undoes a drag, then starts another drag and cancels it with Escape, and presses redo
- **THEN** the first drag is redone

#### Scenario: A canceled Base resize restores the members
- **WHEN** the user resizes a Base that holds two members, cancels with Escape, and presses undo
- **THEN** the Base and both members have their former size and position, and the undo reverts the gesture before the canceled one

### Requirement: Selection, camera and settings are not undo steps

Changing the selection, moving the camera, arming or disarming a creation tool, switching the interface language, and changing a document setting SHALL NOT be undo steps. Undo SHALL revert the last change to the shapes, whatever the user selected, viewed or armed since.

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

#### Scenario: Arming a tool is skipped
- **WHEN** the user drags a Base, arms a creation tool, disarms it with Escape, and presses undo once
- **THEN** the Base is back at its position from before the drag

#### Scenario: Switching the language is skipped
- **WHEN** the user drags a Base, switches the interface language, and presses undo once
- **THEN** the Base is back at its position from before the drag and the language is unchanged
