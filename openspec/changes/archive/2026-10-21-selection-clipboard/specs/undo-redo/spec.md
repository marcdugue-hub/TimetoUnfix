# Spec Delta

## ADDED Requirements

### Requirement: Duplicating, pasting and cutting are undo steps

The system SHALL record one undo step for each completed duplicate, paste and cut, whatever the number of shapes it adds or removes, including the members carried by a Base. Undo SHALL remove the shapes that a duplicate or a paste added, or bring back the shapes that a cut removed, as one step, at their former places in the paint order and with their ids; redo SHALL do the opposite, applying the recorded states directly without placing the shapes again. Shapes that an undo removes SHALL leave the selection; undo and redo SHALL select nothing. Copying, changing the clipboard, and selecting with a rectangle or a lasso SHALL NOT be undo steps: undo SHALL revert the last change to the shapes, whatever was copied or selected since. A duplicate, a paste or a cut that does nothing (nothing selected, a clipboard that is not a copy, a drag in progress) SHALL add no step and SHALL NOT clear the redo stack.

#### Scenario: Undo of a duplicate removes the copies
- **WHEN** the user duplicates two Crew bars and presses undo once
- **THEN** both copies are gone, the originals are unchanged, and nothing is selected

#### Scenario: Undo of a paste removes the pasted shapes
- **WHEN** the user pastes a Base with two members and presses undo once
- **THEN** the Base and both members are gone from the document and from the drawing

#### Scenario: Undo of a cut brings the shapes back
- **WHEN** the user cuts a Crew bar and presses undo once
- **THEN** the Crew bar is back with its former id and place in the paint order

#### Scenario: Redo of a duplicate gives the same copies
- **WHEN** the user duplicates a shape, undoes, and redoes
- **THEN** the copy is back with the same id, position and place in the paint order

#### Scenario: A copy is skipped by undo
- **WHEN** the user drags a Base, selects it, copies it, and presses undo once
- **THEN** the Base is back at its position from before the drag

#### Scenario: A rectangle selection is skipped by undo
- **WHEN** the user drags a Base, drags a rectangle over a Crew bar, and presses undo once
- **THEN** the Base is back at its position from before the drag

#### Scenario: A lasso selection is skipped by undo
- **WHEN** the user drags a Base, draws a lasso around a Crew bar, and presses undo once
- **THEN** the Base is back at its position from before the drag

#### Scenario: A paste that does nothing keeps the redo stack
- **WHEN** the user drags a Base, undoes the drag, presses the paste shortcut with a sentence on the clipboard, and then presses redo
- **THEN** the drag is done again

#### Scenario: Duplicating, pasting and moving undo in reverse order
- **WHEN** the user duplicates a Crew bar, drags the copy, pastes a Crew bar, and presses undo three times
- **THEN** the pasted bar disappears, then the copy returns to its first place, then the copy disappears
