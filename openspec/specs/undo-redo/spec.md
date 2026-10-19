# undo-redo Specification

## Purpose

Defines when a user action is one undoable step, which actions are not steps at all, and how undo and redo are triggered. Reliable undo and redo is a headline requirement of the product (`docs/prd.md`, section 5).

## Requirements

### Requirement: One gesture is one undo step

The system SHALL record one undo step for each completed gesture, whatever the number of shapes it changed, including the shapes carried by a Base and any correction made by the non-overlap rule. Undo SHALL restore the exact document state from before the gesture, and redo SHALL restore the exact state from after it, without applying the non-overlap rule again.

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

### Requirement: Redo and its shortcuts

The system SHALL offer undo with Cmd+Z on macOS and Ctrl+Z elsewhere, and redo with Cmd+Shift+Z on macOS, Ctrl+Shift+Z elsewhere, and Ctrl+Y on every platform. A new gesture SHALL clear the redo stack. Undo with nothing to undo, and redo with nothing to redo, SHALL do nothing.

#### Scenario: Redo with the platform shortcut
- **WHEN** the user drags a Base, undoes it, and presses the platform redo shortcut
- **THEN** the Base is back at its position after the drag

#### Scenario: Redo with Ctrl+Y
- **WHEN** the user drags a Base, undoes it, and presses Ctrl+Y
- **THEN** the Base is back at its position after the drag

#### Scenario: New gesture clears redo
- **WHEN** the user undoes a drag, performs a different drag, and presses redo
- **THEN** nothing changes

#### Scenario: Undo with an empty history does nothing
- **WHEN** a document has just been opened and the user presses undo
- **THEN** no shape moves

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

#### Scenario: Arming a tool is skipped
- **WHEN** the user drags a Base, arms a creation tool, disarms it with Escape, and presses undo once
- **THEN** the Base is back at its position from before the drag

#### Scenario: Switching the language is skipped
- **WHEN** the user drags a Base, switches the interface language, and presses undo once
- **THEN** the Base is back at its position from before the drag and the language is unchanged

### Requirement: Creating and deleting shapes are undo steps

The system SHALL record one undo step for each completed creation and each completed deletion. Undoing a creation SHALL remove the shape; redoing it SHALL bring back the same shape with the same id at the same place in the paint order. Undoing a deletion SHALL bring back every deleted shape, including the members deleted with a Base, at their former places in the paint order, with the same ids, as one step. Undo and redo SHALL apply the recorded states directly, without applying the non-overlap rule again. A shape that an undo removes SHALL leave the selection; undo and redo SHALL not select anything.

#### Scenario: Undo removes a created shape
- **WHEN** the user creates a Crew bar and presses undo once
- **THEN** the Crew bar is gone from the document and from the drawing, and nothing is selected

#### Scenario: Redo brings back the same created shape
- **WHEN** the user creates a Crew bar, undoes, and redoes
- **THEN** the Crew bar is back with the same id, position, size and place in the paint order

#### Scenario: Undo of a deletion restores the paint position
- **WHEN** a document holds three Crew bars, the user deletes the middle one and presses undo once
- **THEN** the middle bar is back between the other two, with its former id and position

#### Scenario: Undo of a Base deletion restores its members
- **WHEN** the user deletes a Base with two members and presses undo once
- **THEN** the Base and both members are back, in their former places in the paint order, and the history holds no other step

#### Scenario: Redo of a deletion deletes again
- **WHEN** the user deletes a shape, undoes, and redoes
- **THEN** the shape is gone again

#### Scenario: A created Base placed beside another is restored as placed
- **WHEN** the user creates a Base on top of another Base so that it is placed beside it, undoes, and redoes
- **THEN** the Base is back at the place where it was put, not at the click point

#### Scenario: Creation and deletion are mixed with moves
- **WHEN** the user creates a Crew bar, drags it, deletes it, and presses undo three times
- **THEN** the shape comes back, returns to its created position, and then disappears
