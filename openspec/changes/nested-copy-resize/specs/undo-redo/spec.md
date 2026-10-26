# Spec Delta

## MODIFIED Requirements

### Requirement: Editing text and resizing are undo steps

The system SHALL record one undo step for each edit session of a shape's text that changed the shape, and one undo step for each completed resize, whatever the number of shapes the resize moved or scaled. An edit session runs from the moment a shape is open for editing to the moment it is closed: all the typing, the formatting and the growth in height of the session are one step, whatever their number. Undo SHALL restore the text and the size from before the session, and redo SHALL restore those of after it. A session that leaves the text and the size as they were SHALL add no step and SHALL NOT clear the redo stack. Opening and closing the edit mode are not steps by themselves. While a shape is open for editing, the undo and redo shortcuts SHALL act on the typing of that session only, SHALL NOT touch the history of the document, and SHALL do nothing once the typing of the session is all undone. Creating a post-it and typing in it SHALL be two steps, the creation and the edit session.

#### Scenario: One edit session is one step
- **WHEN** the user opens a post-it, types a sentence, makes a word bold, leaves the edit mode, and presses undo once
- **THEN** the post-it has the text it had before the session

#### Scenario: Redo gives back the whole session
- **WHEN** the user edits a post-it, leaves, undoes, and redoes
- **THEN** the post-it has again the text and the formatting of the end of the session

#### Scenario: An edit session that changes nothing is not a step
- **WHEN** the user moves a post-it, opens another one, types nothing, leaves, and presses undo once
- **THEN** the move is undone

#### Scenario: An edit session that changes nothing keeps the redo stack
- **WHEN** the user moves a post-it, undoes the move, opens a post-it, types nothing and leaves, and then presses redo
- **THEN** the move is done again

#### Scenario: Undo inside the session acts on the typing
- **WHEN** the user opens a post-it holding "a", types "bc", and presses the undo shortcut once
- **THEN** the post-it shows "a" and is still open, and the history of the document has not changed

#### Scenario: Redo inside the session acts on the typing
- **WHEN** the user types "bc" in an open post-it, undoes, and presses the redo shortcut
- **THEN** the post-it shows "abc" again and the history of the document has not changed

#### Scenario: Undo with nothing left to undo in the session does nothing
- **WHEN** the user moved a post-it, opens another one, types nothing and presses the undo shortcut
- **THEN** the move is not undone, and the post-it is still open

#### Scenario: A session that is all undone adds no step
- **WHEN** the user types "bc" in an open post-it, undoes the typing with the shortcut, and leaves the edit mode
- **THEN** the history of the document has no new step

#### Scenario: Creating and typing are two steps
- **WHEN** the user creates a post-it, types "Plan", leaves the edit mode, and presses undo once, then once more
- **THEN** the first undo leaves an empty post-it and the second removes the post-it

#### Scenario: A resize is one step
- **WHEN** the user drags a handle of a post-it and presses undo once
- **THEN** the post-it has its size and position from before the drag, and redo gives back the exact size of the drag

#### Scenario: A nested resize is one step
- **WHEN** the user resizes a Turf that holds a Crew bar that holds an avatar and presses undo once
- **THEN** the Turf, the bar and the avatar have the size and position they had before the gesture, and the history holds no other step

#### Scenario: Redo restores the scaled tree
- **WHEN** the user resizes a Turf with its Crew bar and its avatar, undoes, and redoes
- **THEN** the Turf, the bar and the avatar have exactly the size and position they had after the resize

#### Scenario: A text edit and a resize are separate steps
- **WHEN** the user types in a post-it, leaves, resizes it, and presses undo once
- **THEN** the size is back and the text is still there

### Requirement: Duplicating, pasting and cutting are undo steps

The system SHALL record one undo step for each completed duplicate, paste and cut, whatever the number of shapes it adds or removes, including every shape carried by a copied container at every depth of the containment tree. Undo SHALL remove the shapes that a duplicate or a paste added, or bring back the shapes that a cut removed, as one step, at their former places in the paint order and with their ids; redo SHALL do the opposite, applying the recorded states directly without placing the shapes again. Shapes that an undo removes SHALL leave the selection; undo and redo SHALL select nothing. Copying, changing the clipboard, and selecting with a rectangle or a lasso SHALL NOT be undo steps: undo SHALL revert the last change to the shapes, whatever was copied or selected since. A duplicate, a paste or a cut that does nothing (nothing selected, a clipboard that is not a copy, a drag in progress) SHALL add no step and SHALL NOT clear the redo stack.

#### Scenario: Undo of a duplicate removes the copies
- **WHEN** the user duplicates two Crew bars and presses undo once
- **THEN** both copies are gone, the originals are unchanged, and nothing is selected

#### Scenario: Undo of a duplicate of a Turf removes its whole tree
- **WHEN** the user duplicates a Turf that holds a Crew bar that holds an avatar and presses undo once
- **THEN** the new Turf, the new bar and the new avatar are gone, the originals are unchanged, and the history holds no other step

#### Scenario: Undo of a paste removes the pasted shapes
- **WHEN** the user pastes a Base with two members and presses undo once
- **THEN** the Base and both members are gone from the document and from the drawing

#### Scenario: Undo of a paste of a Turf removes its whole tree
- **WHEN** the user pastes a copy of a Turf that holds a Crew bar that holds an avatar and presses undo once
- **THEN** the pasted Turf, bar and avatar are gone and the history holds no other step

#### Scenario: Undo of a cut brings the shapes back
- **WHEN** the user cuts a Crew bar and presses undo once
- **THEN** the Crew bar is back with its former id and place in the paint order

#### Scenario: Undo of a cut of a Turf brings its whole tree back with the same ids
- **WHEN** the user cuts a Turf that holds a Crew bar that holds an avatar and presses undo once
- **THEN** the Turf, the bar and the avatar are back with their former ids and parents and their former places in the paint order, and the history holds no other step

#### Scenario: Redo of a duplicate gives the same copies
- **WHEN** the user duplicates a shape, undoes, and redoes
- **THEN** the copy is back with the same id, position and place in the paint order

#### Scenario: Redo of a paste of a Turf gives the same tree back
- **WHEN** the user pastes a copy of a Turf with its bar and its avatar, undoes, and redoes
- **THEN** the three pasted shapes are back with the same ids, parents and positions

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

#### Scenario: A canceled Turf resize restores its tree
- **WHEN** the user resizes a Turf that holds a Crew bar that holds an avatar, cancels with Escape, and presses undo
- **THEN** the Turf, the bar and the avatar have their former size and position, and the undo reverts the gesture before the canceled one
