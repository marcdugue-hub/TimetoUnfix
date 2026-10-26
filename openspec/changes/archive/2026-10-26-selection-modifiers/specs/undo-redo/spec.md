# Spec Delta

## MODIFIED Requirements

### Requirement: Canceled gestures leave no step

A gesture canceled with Escape SHALL NOT add an undo step and SHALL NOT clear the redo stack. A duplicate drag canceled with Escape (see `board-interaction`, "Alt and a drag duplicate a shape") SHALL remove the copies, give the document and the selection back as they were before the press, and add no step.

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
#### Scenario: A canceled duplicate drag adds no step and keeps the redo stack
- **WHEN** the user drags a Base, undoes the drag, then holds Alt, presses on a Crew bar and drags it, cancels with Escape, and presses redo
- **THEN** no copy exists, the Crew bar is where it was, and the first drag is redone


### Requirement: Duplicating, pasting and cutting are undo steps

The system SHALL record one undo step for each completed duplicate, paste and cut, whatever the number of shapes it adds or removes, including every shape carried by a copied container at every depth of the containment tree. Undo SHALL remove the shapes that a duplicate or a paste added, or bring back the shapes that a cut removed, as one step, at their former places in the paint order and with their ids; redo SHALL do the opposite, applying the recorded states directly without placing the shapes again. A duplicate made by the Alt drag of `board-interaction` SHALL be one step from the insertion of the copies to the drop, so that undo removes the copies and gives the originals back unchanged, and redo puts the copies back where the drag ended, at their former places in the paint order, without placing them again. Shapes that an undo removes SHALL leave the selection; undo and redo SHALL select nothing. Copying, changing the clipboard, and selecting with a rectangle or a lasso SHALL NOT be undo steps: undo SHALL revert the last change to the shapes, whatever was copied or selected since. A duplicate, a paste or a cut that does nothing (nothing selected, a clipboard that is not a copy, a drag in progress) SHALL add no step and SHALL NOT clear the redo stack.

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

#### Scenario: Undo of a duplicate drag removes the copies
- **WHEN** the user holds Alt, drags a Crew bar 200 pixels, releases, and presses undo once
- **THEN** the copy is gone, the original is where it was, the copies have left the selection, and the history holds no other step

#### Scenario: Redo of a duplicate drag gives the copies back at the drop place
- **WHEN** the user holds Alt, drags a Crew bar 200 pixels, releases, undoes, and redoes
- **THEN** the copy is back with the same id, where the drag ended, in the same place in the paint order

### Requirement: Grouping, ungrouping and the normalization of the groups are undo steps

The system SHALL record one undo step for each Group command and one for each Ungroup command that changed the document (see `groups`), whatever the number of groups and shapes it changed. Undo SHALL restore exactly the groups the document had before the command — their ids, their parents and the group of every shape — and redo SHALL restore exactly those the command made, without applying any rule again. The normalization that keeps a group at two children, when it follows a deletion, a cut, a paste or a duplicate, SHALL belong to the single step of that gesture, so that one undo gives the groups and the shapes back together. A Group or an Ungroup that does nothing SHALL add no step and SHALL NOT clear the redo stack. The one Group/Ungroup button of the composition palette (see `selection-composition`) SHALL be one of these commands: a press on it SHALL record the same single step as the shortcut of the same name. Undo and redo SHALL NOT change the selection, and a shape that an undo removes SHALL leave the selection as for any other gesture.

#### Scenario: Undo of a group gives the free shapes back
- **WHEN** the user groups two Crew bars and presses undo once
- **THEN** the document holds no group, both bars belong to no group, and one redo gives the same group back with its two bars

#### Scenario: Undo of an ungroup restores the group
- **WHEN** the user ungroups a group of two Crew bars and presses undo once
- **THEN** the group is back with the same id and the two bars belong to it, and one redo removes it again

#### Scenario: Undo of an ungroup of a descended inner group restores it
- **WHEN** an outer group holds an inner group of two bars and two other shapes, the user clicks a bar twice so that the inner group is selected, presses the ungroup shortcut, then presses undo once and then redo once
- **THEN** the undo gives the inner group back with the same id as a child of the outer group with its two bars, and the redo frees the two bars into the outer group again

#### Scenario: Undo of a deletion restores the group it dissolved
- **WHEN** the user deletes one of the two bars of a group and presses undo once
- **THEN** the bar and the group are back, with the same id and the two bars, and one redo deletes the bar and the group again

#### Scenario: Undo of a cut restores the group it dissolved
- **WHEN** the user cuts one of the two bars of a group and presses undo once
- **THEN** the bar and the group are back with the same id, and the clipboard is unchanged by the undo

#### Scenario: Undo of a paste removes the pasted groups
- **WHEN** the user pastes a copy of a group and presses undo once
- **THEN** the pasted shapes and the pasted group are gone, the original group is unchanged, and one redo gives them back with the same ids

#### Scenario: A group command that does nothing keeps the redo stack
- **WHEN** the user groups two bars, undoes the group, presses the group shortcut with one shape selected, and then presses redo
- **THEN** the group is done again
#### Scenario: Undo and redo of the palette button
- **WHEN** the user groups two Crew bars with the one button of the composition palette, presses undo once, and then redo once
- **THEN** the undo gives the two free bars back and the redo gives the same group back with its two bars

