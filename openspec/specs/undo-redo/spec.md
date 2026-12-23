# undo-redo Specification

## Purpose

Defines when a user action is one undoable step, which actions are not steps at all, and how undo and redo are triggered. Reliable undo and redo is a headline requirement of the product (`docs/prd.md`, section 5).

## Requirements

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

Changing the selection, selecting every shape with the select-all shortcut (see `board-interaction`),
moving the camera, arming or disarming a creation tool, switching the interface language, changing a
document setting, and writing the title, the author or the description of the document in its
Properties dialog (see `document-properties`) SHALL NOT be undo steps. The text sizes of the document,
although they are written with its settings (see `document-file`), are the one exception: a change of
them SHALL be an undo step (see "Changing the text sizes of the document is one undo step"), because it
changes how the shapes are drawn and the heights of the Post-its and the free texts. Switching the language writes
the language of the document (see `i18n` and `document-file`), which is a setting of the document and
not a change to its shapes: it SHALL leave the undo stack and the redo stack as they are, and undo
SHALL still revert the last change to the shapes whatever language the document now records. Writing
the properties SHALL leave the undo stack and the redo stack as they are, so that undo still reverts
the last change to the shapes whatever the dialog wrote. Undo SHALL revert the last change to the
shapes, whatever the user selected, viewed or armed since. A command of `agent-commands` that sets a
property, the language, the frame ratio or the transition of the document is the other exception: it
is part of the one undo step of that command (see "A command is one undo step"), while the same
change made with the controls of the interface stays outside the history.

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
- **THEN** the Base is back at its position from before the drag and the document still records the language that was chosen

#### Scenario: Switching the language keeps the redo stack
- **WHEN** the user drags a Base, undoes the drag, switches the interface language, and presses redo once
- **THEN** the Base is back where the drag left it and the document records the language that was chosen

#### Scenario: Select all is not an undo step
- **WHEN** the user drags a Base, presses the select-all shortcut, and presses undo once
- **THEN** the Base is back at its position from before the drag

#### Scenario: Editing the properties is not an undo step
- **WHEN** the user drags a Base, sets a title, an author and a description in the Properties dialog, presses Apply, and presses undo once
- **THEN** the Base is back at its position from before the drag, the three properties still hold what the dialog wrote, and one step is left to redo

### Requirement: Creating and deleting shapes are undo steps

The system SHALL record one undo step for each completed creation and each completed deletion. Undoing a creation SHALL remove the shape; redoing it SHALL bring back the same shape with the same id at the same place in the paint order. Undoing a deletion SHALL bring back every deleted shape, including every shape deleted with a container at every depth of the containment tree, at their former places in the paint order, with the same ids and the same parents, as one step. Undo and redo SHALL apply the recorded states directly, without applying the non-overlap rule again. A shape that an undo removes SHALL leave the selection; undo and redo SHALL not select anything.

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

#### Scenario: Undo of a Crew deletion restores its avatars
- **WHEN** the user deletes a Crew bar that holds two avatars and presses undo once
- **THEN** the Crew bar and both avatars are back with their former ids, positions and parents, and the history holds no other step

#### Scenario: Redo of a deletion deletes again
- **WHEN** the user deletes a shape, undoes, and redoes
- **THEN** the shape is gone again

#### Scenario: A created Base placed beside another is restored as placed
- **WHEN** the user creates a Base on top of another Base so that it is placed beside it, undoes, and redoes
- **THEN** the Base is back at the place where it was put, not at the click point

#### Scenario: Creation and deletion are mixed with moves
- **WHEN** the user creates a Crew bar, drags it, deletes it, and presses undo three times
- **THEN** the shape comes back, returns to its created position, and then disappears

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

### Requirement: Changing the type or the fill of a Base is one undo step

The system SHALL record one undo step for each change of the type of a Base and one for each change of its fill, made with the toolbar of the selected Base (see `base-toolbar`). Undo SHALL restore the type, or the fill, that the Base had before the gesture, and redo SHALL restore the one it had after it, without changing the id, the position, the size, the label, the parent, the members or the place in the paint order of the Base, and without moving any shape. A change of type and a change of fill SHALL be two steps. Pressing the button of the type the Base already has, or of the fill it already has, SHALL add no step and SHALL NOT clear the redo stack. Selecting a Base, showing its toolbar and the state of its buttons SHALL NOT be undo steps.

#### Scenario: Undo gives back the previous type
- **WHEN** the user changes a Fully Integrated Base to a Loosely Aligned Base and presses undo once
- **THEN** the Base is a Fully Integrated Base again, with the same id, position, size and label

#### Scenario: Redo gives back the new type
- **WHEN** the user changes the type of a Base to Strongly Aligned, undoes, and redoes
- **THEN** the Base is a Strongly Aligned Base again

#### Scenario: Undo gives back the previous fill
- **WHEN** the user gives a Base the fill `#bfbfbf` and presses undo once
- **THEN** the Base has no fill and nothing is drawn inside its outline

#### Scenario: Redo gives back the new fill
- **WHEN** the user gives a Base the fill `#bfbfbf`, undoes, and redoes
- **THEN** the Base is filled with `#bfbfbf` again

#### Scenario: A type change and a fill change are two steps
- **WHEN** the user changes the type of a Base, then gives it a fill, and presses undo twice
- **THEN** the first undo removes the fill and the second gives back the first type

#### Scenario: Undo of a type change keeps the members and the place in the paint order
- **WHEN** a Base holding a Governance Crew is changed to another type and the user presses undo once
- **THEN** the Base has its first type again, the Crew is still its member at the same place, and the Base is still before it in the paint order

#### Scenario: The current type is no step
- **WHEN** the user creates a Base, presses the button of its current type, and presses undo once
- **THEN** the Base is gone: the undo reverted the creation, not a second step

#### Scenario: The current fill is no step
- **WHEN** the user creates a Base, presses the "No fill" button, and presses undo once
- **THEN** the Base is gone: the undo reverted the creation, not a second step

#### Scenario: Selecting a Base and its toolbar are not steps
- **WHEN** the user creates a Base, selects it, presses a type button and a fill button, clicks the empty canvas, and presses undo twice
- **THEN** the first undo removes the fill, the second gives back the first type, and the click and the toolbar were not steps

#### Scenario: A no-step type press keeps the redo stack
- **WHEN** the user changes the type of a Base, undoes it, presses the button of the type the Base now has, and presses redo
- **THEN** the type change is done again

### Requirement: A composition command is one undo step

The system SHALL record one undo step for each composition command (see `selection-composition`) that changed the document, whatever the number of shapes it moved, resized or carried and whatever corrections the non-overlap rule made on the way. Undo SHALL restore the exact positions and sizes of every shape the command changed, and redo SHALL restore them exactly, without applying the non-overlap rule again. A command that changes nothing SHALL add no step and SHALL NOT clear the redo stack. A command SHALL NOT change the selection, and showing the palette or pressing a button of it SHALL NOT be an undo step of its own.

#### Scenario: Undo of same width gives the widths back
- **WHEN** the user selects a 100 wide bar and a 200 wide bar and presses "Same width", then presses undo once
- **THEN** the second bar is 200 wide again, and one redo makes it 100 wide

#### Scenario: Undo of same height gives the heights back
- **WHEN** the user selects a 44 high bar and a 200 high bar and presses "Same height", then presses undo once
- **THEN** the second bar is 200 high again, and one redo makes it 44 high

#### Scenario: Undo of align left restores the positions
- **WHEN** the user presses "Align left" on a selection and presses undo once
- **THEN** every shape the command moved is back at its former position, and one redo aligns them again

#### Scenario: Undo of align center restores the positions
- **WHEN** the user presses "Align center" on a selection and presses undo once
- **THEN** every shape the command moved is back at its former position, and one redo aligns them again

#### Scenario: Undo of align right restores the positions
- **WHEN** the user presses "Align right" on a selection and presses undo once
- **THEN** every shape the command moved is back at its former position, and one redo aligns them again

#### Scenario: Undo of align top restores the positions
- **WHEN** the user presses "Align top" on a selection and presses undo once
- **THEN** every shape the command moved is back at its former position, and one redo aligns them again

#### Scenario: Undo of align middle restores the positions
- **WHEN** the user presses "Align middle" on a selection and presses undo once
- **THEN** every shape the command moved is back at its former position, and one redo aligns them again

#### Scenario: Undo of align bottom restores the positions
- **WHEN** the user presses "Align bottom" on a selection and presses undo once
- **THEN** every shape the command moved is back at its former position, and one redo aligns them again

#### Scenario: Undo restores the members carried by a Base
- **WHEN** the user aligns a Base that holds a Crew bar and presses undo once
- **THEN** the Base and the Crew bar are at their former positions, and one redo puts both of them back

#### Scenario: A command that changes nothing adds no step
- **WHEN** the user drags a bar, then selects two bars already aligned left, presses "Align left", and presses undo once
- **THEN** the dragged bar is back at its position from before the drag

#### Scenario: A command that changes nothing keeps the redo stack
- **WHEN** the user aligns a selection, undoes it, presses a command that changes nothing, and presses redo
- **THEN** the alignment is done again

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

### Requirement: Changing the disc color is one undo step

The system SHALL record one undo step for each change of the disc color of a shape made with a toolbar (see `shape-toolbar` and `base-toolbar`), whether it sets a color or removes it by choosing White. Undo SHALL restore the disc color the shape had before the gesture, or the absence of a color, and redo SHALL restore the one it had after it, without changing the id, the kind, the fill, the position, the size, the label, the parent, the members or the place in the paint order of the shape, and without moving any shape. Pressing the swatch of the color the shape already has, White included, SHALL add no step and SHALL NOT clear the redo stack. Selecting a shape, showing its toolbar and opening or closing the grid of disc colors SHALL NOT be undo steps. A change of the disc color and a change of the fill of a Base SHALL be two steps.

#### Scenario: Undo gives back the previous disc color
- **WHEN** the user gives a Turf the disc color Violet and presses undo once
- **THEN** the disc is white again and the document holds no disc color for the Turf

#### Scenario: Redo gives back the new disc color
- **WHEN** the user gives a Turf the disc color Violet, undoes, and redoes
- **THEN** the disc is drawn `#6c3faf` again

#### Scenario: Undo of White gives the color back
- **WHEN** a shape with the disc color Violet receives the color White and the user presses undo once
- **THEN** the disc is violet again, and one redo makes it white

#### Scenario: The current disc color is no step
- **WHEN** the user creates a Crew bar, gives it the disc color Violet, presses the Violet swatch again, and presses undo once
- **THEN** the disc is white: the undo reverted the choice of Violet, not a second step

#### Scenario: A disc color and a fill are two steps
- **WHEN** the user gives a Base the disc color Violet, then the fill `#bfbfbf`, and presses undo twice
- **THEN** the first undo removes the fill and the second gives the white disc back

#### Scenario: Selecting a shape and the palette are not steps
- **WHEN** the user creates a Turf, selects it, opens the grid of disc colors, closes it with Escape, and presses undo once
- **THEN** the Turf is gone: the selection and the grid were not steps

#### Scenario: A no-step color press keeps the redo stack
- **WHEN** the user gives a Turf the disc color Violet, undoes it, presses the White swatch, and presses redo
- **THEN** the disc is violet again

#### Scenario: Undo of a disc color keeps the members and the place in the paint order
- **WHEN** a Base holding a Governance Crew receives the disc color Black and the user presses undo once
- **THEN** the disc is white again, the Crew is still its member at the same place and is still in front of the Base in the paint order

### Requirement: Changing the font or the text color is one undo step

The system SHALL record one undo step for each change of the font of a shape and one for each change of its text color, made with a sub-menu (see `text-style`, `base-toolbar`, `shape-toolbar`, `post-it`, `free-text`, `avatars` and `rich-text`), whether it sets a value or removes it by choosing System or Automatic. Undo SHALL restore the font, or the text color, that the shape had before the gesture, or its absence, and redo SHALL restore the one it had after it, without changing the id, the kind, the fill, the disc color, the position, the size, the text, the parent, the members or the place in the paint order of the shape, and without moving any shape. A change of font and a change of text color SHALL be two steps, and a change of font and a change of the text SHALL be two steps. Pressing the entry or the swatch of the value the shape already has SHALL add no step and SHALL NOT clear the redo stack. Selecting a shape, showing its toolbar and opening or closing a menu SHALL NOT be undo steps. A change made while the text is open for editing SHALL be its own step, recorded when it is made: the undo and redo shortcuts SHALL still act on the typing of the session only while it is open (see "Editing text and resizing are undo steps"), and once the session is closed one undo SHALL give the text back and the next SHALL give the former font or color back.

#### Scenario: Undo gives back the previous font
- **WHEN** the user gives a Post-it the font Caveat and presses undo once
- **THEN** the Post-it is drawn in the system font again and the document holds no font for it

#### Scenario: Redo gives back the new font
- **WHEN** the user gives a Post-it the font Caveat, undoes, and redoes
- **THEN** the Post-it is drawn in Caveat again

#### Scenario: Undo gives back the previous text color
- **WHEN** the user gives a Turf the text color Violet and presses undo once
- **THEN** its label is drawn in the kind color again and the document holds no text color for the Turf

#### Scenario: Redo gives back the new text color
- **WHEN** the user gives a Turf the text color Violet, undoes, and redoes
- **THEN** its label is drawn `#6c3faf` again

#### Scenario: Undo of Automatic gives the color back
- **WHEN** a shape whose text color is Violet receives the Automatic swatch and the user presses undo once
- **THEN** its text is drawn Violet again, and one redo makes it Automatic

#### Scenario: A font change and a text color change are two steps
- **WHEN** the user gives a Post-it the font Caveat, then the text color Violet, and presses undo twice
- **THEN** the first undo removes the color and the second gives the system font back

#### Scenario: The current font is no step
- **WHEN** the user creates a Post-it, gives it the font Caveat, presses the Caveat entry again, and presses undo once
- **THEN** the Post-it is drawn in the system font again: the undo reverted the choice of Caveat, not a second step

#### Scenario: The current text color is no step
- **WHEN** the user creates a Crew bar, gives it the text color Violet, presses the Violet swatch again, and presses undo once
- **THEN** the label is drawn in the kind color again: the undo reverted the choice of Violet, not a second step

#### Scenario: Opening a menu is no step
- **WHEN** the user creates a Turf, selects it, opens the font menu, closes it with Escape, opens the text color menu and closes it with Escape, and presses undo once
- **THEN** the Turf is gone: the selection and the menus were not steps

#### Scenario: A font change during an edit session is its own step
- **WHEN** the user opens a Post-it holding "Plan", chooses the font Caveat, leaves the edit mode, and presses undo once, then once more
- **THEN** the first undo gives the text back as it was and the second gives the system font back

#### Scenario: The undo shortcut acts on the typing while a style change is in the history
- **WHEN** the user opens a Post-it holding "a", chooses the font Caveat, types "bc", and presses the undo shortcut once
- **THEN** the Post-it shows "a" and is still open, and the font is still Caveat

#### Scenario: Undo of a style change keeps the other fields and the paint order
- **WHEN** a Base holding a Governance Crew with the label "Ops" receives the font Caveat and the text color Violet, and the user presses undo twice
- **THEN** the label is back in the system font and the kind color, the Crew is still the member of the Base at the same place, and the Base is still before it in the paint order

#### Scenario: A no-step style press keeps the redo stack
- **WHEN** the user gives a Post-it the font Caveat, undoes it, presses the System entry, and presses redo
- **THEN** the Post-it is drawn in Caveat again

### Requirement: Moving, resizing and resetting a text box are undo steps

The system SHALL record one undo step for each completed drag of a text box — a move or a resize, whatever the number of steps the pointer took — and one undo step for each reset of a text box made with the button of a toolbar (see `text-box`), and SHALL NOT record a step for selecting a text box, for showing its outline and its handles, for a press on the text that selects it, or for opening and closing the toolbars. Undo SHALL restore the four numbers of the text box from before the gesture, or their absence, and redo SHALL restore those from after it, without changing the id, the kind, the position, the size, the text, the font, the text color, the disc color, the fill, the parent, the members or the place in the paint order of the shape, and without moving or resizing any shape. A drag canceled with Escape SHALL add no step and SHALL keep the redo stack. A text box gesture and a move of its shape SHALL be two steps, undone one after the other. Undo and redo SHALL NOT change the selection of the text box.

#### Scenario: Selecting the text box is not a step
- **WHEN** the user creates a Base, types "Payments", leaves the edit mode, selects its text box, clicks the empty canvas, and presses undo once then once more
- **THEN** the first undo empties the label and the second removes the Base: the selection of the text box was not a step

#### Scenario: A canceled text box drag keeps the redo stack
- **WHEN** the user moves the label box of a Crew, undoes it, starts another drag of the box and cancels it with Escape, and presses redo
- **THEN** the first move is done again

#### Scenario: Undo of a reset gives the text box back
- **WHEN** a Base has a text box, the user resets it, and presses undo once then redo once
- **THEN** the undo gives the box and its place back, and the redo removes it again

#### Scenario: Undo of a text box gesture keeps the other fields and the paint order
- **WHEN** a Base holding a Governance Crew receives a moved label box and the user presses undo once
- **THEN** the label is back in the default area, the Crew is still the member of the Base at the same place, and the Base is still before it in the paint order

#### Scenario: A text box gesture and a shape move are two steps
- **WHEN** the user moves the label box of a Crew, then drags the Crew, and presses undo twice
- **THEN** the first undo puts the Crew back at its former place with its box, and the second puts the label box back at its default area

### Requirement: Rotating a shape is one undo step

The system SHALL record one undo step for each rotation gesture (see `rotation`) that changed the angle of the shape, whatever the number of pointer moves it took, and SHALL add no step for a press on the handle released before it became a drag, for a rotation that leaves the angle where it was — a double click on the handle of a shape that is already upright, or a drag that brings the shape back to its angle — and for the selection of the handle. Undo SHALL restore the exact angle and position the shape had before the gesture, and redo SHALL restore exactly the angle and position it had after it, without moving the centre of the shape away from where the gesture put it. A rotation canceled with Escape SHALL add no step and SHALL keep the redo stack. Undo and redo SHALL NOT change the selection, the camera or a document setting, and they SHALL NOT touch the other fields of the shape: the angle and the position are the only ones a rotation changes.

#### Scenario: Undo gives the former angle back
- **WHEN** the user turns a Post-it from upright to 30 degrees, releases, and presses the undo shortcut once
- **THEN** the Post-it has no angle, it is drawn upright, its centre is where it was before the gesture, and one redo gives it the angle 30 and the position of the gesture back

#### Scenario: A canceled rotation adds no step and keeps the redo stack
- **WHEN** the user turns a Post-it, undoes the rotation, starts another rotation and cancels it with Escape, then presses redo
- **THEN** no angle is added by the canceled gesture, the Post-it is drawn upright, and the first rotation is done again with its angle and position

### Requirement: Changing the color of a Post-it is one undo step

The system SHALL record one undo step for each change of the color of a Post-it made with the Color
sub-menu of its toolbar (see `post-it`). Undo SHALL give the Post-it the color it had before the
gesture, or none when it had none, and redo SHALL give it the one it had after it, without changing
its id, position, size, angle, text, font, text color, parent or place in the paint order, and
without moving or resizing any shape. Pressing the swatch of the color the Post-it already shows,
which is Yellow for a Post-it in the default, SHALL add no step and SHALL NOT clear the redo stack.
Showing the toolbar, opening the color palette, and closing it with Escape or with a press outside
it SHALL NOT be steps.

#### Scenario: Undo gives back the previous color
- **WHEN** the user gives a Post-it the Pink color and presses undo once
- **THEN** the Post-it is drawn in the default yellow of its kind again and the document holds no color for it

#### Scenario: Redo gives back the new color
- **WHEN** the user gives a Post-it the Green color, undoes it, and presses redo
- **THEN** the Post-it is drawn green again and holds the color

#### Scenario: The current color is no step
- **WHEN** the user creates a Post-it, leaves the edit mode, opens its color palette, presses Yellow, and presses undo once
- **THEN** the Post-it is gone: the undo reverted the creation, not a second step for the color

#### Scenario: A color and a text style are separate steps
- **WHEN** the user gives a Post-it the Green color, then the font Caveat, and presses undo twice
- **THEN** the first undo gives the system font back and the second gives the previous color back

#### Scenario: Undo of a color moves nothing
- **WHEN** a Post-it lies at a known place with a text and the user gives it the Blue color, then presses undo once
- **THEN** the Post-it is drawn in the default yellow again, at the same place, with the same size and the same text, and no other shape moved

### Requirement: The document knows whether it has changed since it was saved

The system SHALL record whether the document is modified since it was last saved or opened. The
document SHALL be modified once a history step has been recorded, once a setting of the document has
changed — the seven switches of `base-non-overlap`, `shape-resize`, `shape-shadows`, `grid-snap` and
`alignment-guides`, the frame ratio of `frames` and `document-properties`, the transition of `presentation`, and the language of `i18n` — and once one of the three properties of
`document-properties` has changed; a change that gives a setting or a property the value it already
has SHALL NOT modify it. The document SHALL stop being modified when it returns to the state it had
at its last save or open: a Save, a Save As and an Open SHALL mark the state they leave, and an undo
or a redo that brings the history back to that state SHALL leave the document unmodified, because
the history keeps a saved revision marker; an undo that goes past that state, and any step recorded
after it, SHALL modify the document again. The state SHALL NOT be an undo step, SHALL NOT clear the
redo stack, SHALL NOT be written in the document or in the `.ttufx` file, and SHALL NOT be a change
of the shapes: undo and redo SHALL keep their rules whatever the state is. The web build SHALL show
the state in its `document.title` with the dot of `desktop-shell` ("A modified window shows it in
its title"), which SHALL NOT change the title the document holds. The state SHALL reach the shell of
the desktop app through the host adapter, which SHALL keep writing no path and no word of the
interface.

#### Scenario: A change marks the document as modified
- **WHEN** the user drags a Base on a stage whose document is not modified
- **THEN** the document is modified and the page title of the web build starts with the dot

#### Scenario: Saving clears the modified state
- **WHEN** the user draws a shape and saves
- **THEN** the document is no longer modified and the page title of the web build has no dot

#### Scenario: Save As clears the modified state
- **WHEN** the user changes a document that was saved and presses the save-as shortcut
- **THEN** the document is no longer modified and the page title of the web build has no dot

#### Scenario: Opening a file starts unmodified
- **WHEN** a window opens the file of a document that was saved after changes
- **THEN** its document is not modified, the page title of the new window has no dot, and the page title of the window where the user asked is unchanged

#### Scenario: Undoing back to the saved state clears the marker
- **WHEN** the user saves a document, drags a Base, and presses the undo shortcut once
- **THEN** the Base is back at its saved position and the document is no longer modified

#### Scenario: Undoing past the saved state marks the document again
- **WHEN** the user drags a Base, saves, drags the Base again, and presses the undo shortcut twice
- **THEN** the first undo leaves the document unmodified and the second, which goes back to the state before the save, leaves it modified

#### Scenario: Redo marks the document again
- **WHEN** the user saves a document, drags a Base, undoes the drag, and presses the redo shortcut
- **THEN** the document is modified again

#### Scenario: A change of a setting marks the document
- **WHEN** the user turns the grid switch on in a document that is not modified
- **THEN** the document is modified and one undo does not clear the marker, because the switch is not an undo step

#### Scenario: A setting brought back to its saved value leaves no marker
- **WHEN** the user turns the grid switch on and then off again in a document that is not modified
- **THEN** the document is not modified and the page title has no dot

#### Scenario: A change of the language marks the document
- **WHEN** the user switches the language of a document that is not modified, and then switches it back to the language the document recorded at its last save or open
- **THEN** the document is modified after the first switch and unmodified after the second

#### Scenario: A change of the properties marks the document
- **WHEN** the user sets the Title of a document that is not modified in the Properties dialog and presses Apply
- **THEN** the document is modified, and it is unmodified again once the Title is erased and applied

#### Scenario: A change of the frame ratio marks the document
- **WHEN** the user applies the frame ratio 4:3 in the Properties dialog of a document that is not modified, and then applies 16:9 again
- **THEN** the document is modified after the first Apply and unmodified after the second

#### Scenario: A change of the transition marks the document
- **WHEN** the user chooses "Cut" in the Presentation panel of a document that is not modified, and then chooses "Animated" again
- **THEN** the document is modified after the first choice and unmodified after the second, and the history holds no new step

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

### Requirement: Leaving a Crew or a Forum in place is part of the step of the move

The system SHALL record, in the same undo step as the move, the new parent of every Crew and Forum that a moved Crew or a moved Forum leaves in place (see "A Crew or a Forum leaves the Crews and Forums it holds in place" in `board-interaction`), whether the move is a drag, a drag of a group, one press of an arrow key or an alignment command. Undo SHALL give those shapes their former parent back, with the moved shapes at their former positions, and redo SHALL give the new parents back without moving the shapes that stayed. A move that changes nothing SHALL record no step and detach nothing.

#### Scenario: Undo of a drag gives the inner Crew its parent back
- **WHEN** the user drags a Crew bar away from the inner Crew bar it holds and presses undo once
- **THEN** the Crew bar is back at its position, the inner Crew bar has the Crew bar as its parent again, nothing has moved, and the history holds no other step

#### Scenario: Redo of a drag detaches the inner Crew again
- **WHEN** the user drags a Crew bar away from the inner Crew bar it holds, presses undo once and redo once
- **THEN** the Crew bar is at its new position, the inner Crew bar has not moved and has the parent it got at the drop

#### Scenario: Undo of an arrow key press gives the parent back
- **WHEN** a Crew bar that holds an inner Crew bar is moved by an arrow key press of ten document units, then the user presses undo once
- **THEN** the Crew bar is back at its position and the inner Crew bar has the Crew bar as its parent again

#### Scenario: A drag that detaches nothing is one step
- **WHEN** the user drags a Crew bar that holds an avatar and presses undo once
- **THEN** the Crew bar and the avatar are back at their positions and the history holds no other step

### Requirement: Inserting, moving and deleting the legend are undo steps

The system SHALL record one undo step for the insertion of the legend by the Legend button (see "The Legend button inserts the legend or finds it" in `legend`), one for each move of the legend, and one for its deletion. Undoing the insertion SHALL remove the legend, redoing it SHALL bring back the same shape with the same id, the same place and the same place in the paint order, and a shape that an undo removes SHALL leave the selection, like any shape (see "Creating and deleting shapes are undo steps"). Undoing a deletion SHALL bring the legend back with the id and the place it had. The rows of the legend and its size are derived from the document: a change of them SHALL NOT be a step of its own, SHALL be part of the step of the gesture that changed the document, and SHALL follow every undo and redo, so that after an undo or a redo the legend lists exactly the symbols of the document at that moment, and the size of the legend is the size of those rows. A second press on the Legend button, which selects the legend and moves the camera, SHALL be neither an undo step nor a change of the redo stack, as a selection and a camera move are not (see "Selection, camera and settings are not undo steps"). Pressing the Legend button while a legend exists SHALL leave the document as it is and SHALL NOT mark it as changed.

#### Scenario: Undo removes the inserted legend
- **WHEN** the user presses the Legend button and then undo once
- **THEN** the document holds no legend, and nothing is selected

#### Scenario: Redo brings back the same legend
- **WHEN** the user presses the Legend button, presses undo and then redo
- **THEN** the legend is back with the same id, the same place and the same size

#### Scenario: A second press adds no step
- **WHEN** the user presses the Legend button twice and then undo once
- **THEN** the legend is removed by that single undo, and the history holds no other step

#### Scenario: A second press keeps the redo stack
- **WHEN** the user presses the Legend button, creates a Crew bar, presses undo once, and presses the Legend button again
- **THEN** the redo shortcut is still available and brings the Crew bar back

#### Scenario: A change of rows is part of its gesture
- **WHEN** the legend is on the board, the user creates a Market Forum, presses undo once, then redo once, then undo twice
- **THEN** the first undo removes the Forum and its row and keeps the legend, the redo gives both back, and the second undo removes the Forum and its row, then the legend

#### Scenario: Undo of a type change restores the row
- **WHEN** a document holds one Strongly Aligned Base and a legend, the user changes the Base to a Fully Segregated Base and presses undo once
- **THEN** the legend holds the row "Strongly Aligned Base" again, and it has the size it had before the change

#### Scenario: Undo of a deletion brings the legend back
- **WHEN** the user deletes the legend and presses undo once
- **THEN** the legend is back with its former id and place, and the history holds no other step

#### Scenario: The second press leaves the document unchanged
- **WHEN** the user saves a document with a legend, then presses the Legend button again
- **THEN** the document is not marked as changed since the save

### Requirement: Importing images is one undo step

The system SHALL record one undo step for an import of images, whether it comes from the Import image button or from a drop (see `image-import`), whatever the number of files that were imported. Undoing it SHALL remove every image that the import added, redoing it SHALL bring back the same shapes with the same ids, the same places, the same sizes and the same places in the paint order, and a shape that an undo removes SHALL leave the selection, like any shape (see "Creating and deleting shapes are undo steps"). The asset of an undone image stays in the session, so that a redo or a paste can bring the image back; it is not written in a file as long as no shape uses it (see `document-file`). An import in which every file is refused, and a chooser that is canceled, SHALL add no step and SHALL keep the redo stack. Deleting, moving, resizing, copying and pasting an image are steps like those of any shape.

#### Scenario: Undo removes the imported image
- **WHEN** the user imports a PNG and presses undo once
- **THEN** the document holds no image and nothing is selected

#### Scenario: Redo brings back the same image
- **WHEN** the user imports a PNG, presses undo and then redo
- **THEN** the image is back with the same id, the same place, the same size and the same picture, and it is selected as an inserted shape is

#### Scenario: Importing a JPEG is one step
- **WHEN** the user imports a JPEG, presses undo once, then redo once
- **THEN** the JPEG image is gone after the undo and back after the redo

#### Scenario: Importing an SVG is one step
- **WHEN** the user imports an SVG, presses undo once, then redo once
- **THEN** the SVG image is gone after the undo and back after the redo

#### Scenario: Several files are one step
- **WHEN** the user imports a PNG, a JPEG and an SVG in one import and presses undo once
- **THEN** the three images are gone and the history holds no other step of the import

#### Scenario: A drop is one step
- **WHEN** the user drops two image files on the board and presses undo once
- **THEN** both images are gone

#### Scenario: A refused import adds no step
- **WHEN** the user creates a Crew bar, chooses a text file named `notes.png` in the Import image chooser, and presses undo once
- **THEN** the Crew bar is gone, and no step of an import was in the history

#### Scenario: A canceled chooser keeps the redo stack
- **WHEN** the user creates a Crew bar, presses undo, presses the Import image button and cancels the chooser
- **THEN** the redo shortcut is still available and brings the Crew bar back

#### Scenario: An import after an undo clears the redo stack
- **WHEN** the user creates a Crew bar, presses undo, and imports a PNG
- **THEN** the redo shortcut brings back nothing

#### Scenario: Undo of an import restores the saved state
- **WHEN** the user saves a document, imports a PNG, and presses undo once
- **THEN** the document is not marked as changed since the save

#### Scenario: Undo of the deletion of an image brings the image back
- **WHEN** the user imports a PNG, deletes it and presses undo once
- **THEN** the image is back with its former id, place and size, and it shows its picture

### Requirement: Pasting a picture or a text is one undo step

The system SHALL record one undo step for each paste of a picture and each paste of a text that this application did not copy (see `image-import`, "A picture on the system clipboard is pasted as an image", and `clipboard`, "Pasting what this application did not copy"), whatever the number of pictures the clipboard holds. Undoing it SHALL remove every image or the free Text that the paste added, redoing it SHALL bring back the same shapes with the same ids, places, sizes and places in the paint order, without placing them again, and a shape that an undo removes SHALL leave the selection, like any shape (see "Creating and deleting shapes are undo steps"). The asset of an undone image stays in the session, so that a redo can bring the image back; it is not written in a file as long as no shape uses it (see `document-file`). A paste that adds nothing (a clipboard that holds nothing the board can use, a blank text, a refused picture, a paste while a text is open, in the laser mode or during a gesture) SHALL add no step and SHALL NOT clear the redo stack. A text cut at 10 000 characters is still one step.

#### Scenario: Undo of a pasted picture removes the image
- **WHEN** the user pastes a PNG and presses undo once
- **THEN** the document holds no image, nothing is selected, and the history holds no other step of the paste

#### Scenario: Redo of a pasted picture brings back the same image
- **WHEN** the user pastes a PNG, presses undo and then redo
- **THEN** the image is back with the same id, the same place, the same size and the same picture

#### Scenario: Several pasted pictures are one step
- **WHEN** the clipboard holds a PNG and a JPEG, the user pastes and presses undo once
- **THEN** both images are gone

#### Scenario: Undo of a pasted text removes the free Text
- **WHEN** the user pastes the text "Plan" and presses undo once
- **THEN** the document holds no free Text, nothing is selected, and the history holds no other step of the paste

#### Scenario: Redo of a pasted text brings back the same free Text
- **WHEN** the user pastes the text "Plan", presses undo and then redo
- **THEN** the free Text is back with the same id, the same place, the same size and the text "Plan"

#### Scenario: A cut text is one step
- **WHEN** the user pastes a text of 12 000 characters and presses undo once
- **THEN** the free Text is gone and the history holds no other step of the paste

#### Scenario: A refused pasted picture adds no step
- **WHEN** the user creates a Crew bar, pastes a text file declared as `image/png`, and presses undo once
- **THEN** the Crew bar is gone, and no step of a paste was in the history

#### Scenario: A paste that adds nothing keeps the redo stack
- **WHEN** the user creates a Crew bar, presses undo, and pastes a blank text
- **THEN** the redo shortcut is still available and brings the Crew bar back

#### Scenario: A paste after an undo clears the redo stack
- **WHEN** the user creates a Crew bar, presses undo, and pastes the text "Plan"
- **THEN** the redo shortcut brings back nothing

#### Scenario: Undo of a paste restores the saved state
- **WHEN** the user saves a document, pastes a PNG, and presses undo once
- **THEN** the document is not marked as changed since the save

### Requirement: Changing the vertical alignment is one undo step

The system SHALL record one undo step for each change of the vertical alignment of a shape made with the buttons of the text toolbar (see `rich-text` and `text-style`), whether it sets a value or removes it by choosing the default of the kind. Undo SHALL restore the alignment the shape had before the gesture, or its absence, and redo SHALL restore the one it had after it, without changing the id, the kind, the fill, the disc color, the font, the text color, the position, the size, the text, the text box, the parent, the members or the place in the paint order of the shape, and without moving any other shape. A change of alignment and a change of font, of text color or of text SHALL be separate steps. Pressing the button of the alignment the shape already has SHALL add no step and SHALL NOT clear the redo stack. Showing the toolbar SHALL NOT be an undo step. The rule of the font and the text color applies without difference: a change made while the text is open for editing SHALL be its own step, recorded when it is made, the undo and redo shortcuts SHALL still act on the typing of the session only while it is open (see "Editing text and resizing are undo steps"), and once the session is closed one undo SHALL give the text back and the next SHALL give the former alignment back.

#### Scenario: Undo gives back the previous alignment
- **WHEN** the user gives a Turf holding "Field" the bottom alignment, leaves the edit mode, and presses undo once
- **THEN** the label is drawn at the top again and the document holds no vertical alignment for the Turf

#### Scenario: Redo gives back the new alignment
- **WHEN** the user gives a Turf the bottom alignment, undoes, and redoes
- **THEN** the label is drawn at the bottom again

#### Scenario: One click is one step among several choices
- **WHEN** the user presses the middle button then the bottom button of a Turf, leaves the edit mode, and presses undo once
- **THEN** the label is drawn in the middle again, and one more undo gives the top back

#### Scenario: The current alignment is no step
- **WHEN** the user creates a Crew bar, gives it the bottom alignment, presses the bottom button again, and presses undo once
- **THEN** the label is drawn at the top again: the undo reverted the choice of bottom, not a second step

#### Scenario: Showing the toolbar is no step
- **WHEN** the user creates a Turf, types "Plan" in its label, leaves the edit mode, opens the label again so that the toolbar shows, leaves the edit mode without changing anything, and presses undo once, then once more
- **THEN** the first undo takes the text "Plan" away and the second removes the Turf: opening the label again and showing the toolbar added no step

#### Scenario: An alignment during an edit session is its own step
- **WHEN** the user opens a Turf holding "Plan", chooses the bottom alignment, leaves the edit mode, and presses undo once, then once more
- **THEN** the first undo gives the text back as it was and the second gives the top alignment back

#### Scenario: The undo shortcut acts on the typing while an alignment change is in the history
- **WHEN** the user opens a Turf holding "a", chooses the bottom alignment, types "bc", and presses the undo shortcut once
- **THEN** the Turf shows "a" and is still open, and the alignment is still bottom

#### Scenario: An alignment change is separate from a font change
- **WHEN** the user gives a Turf the font Caveat, then the bottom alignment, and presses undo twice
- **THEN** the first undo gives the top alignment back and the second gives the system font back

#### Scenario: Undo of an alignment keeps the other fields and the paint order
- **WHEN** a Base holding a Governance Crew with the label "Ops" gives the Crew the bottom alignment, and the user presses undo
- **THEN** the Crew is still the member of the Base at the same place, the Base is still before it in the paint order, and the label is at the top again

#### Scenario: A no-step press keeps the redo stack
- **WHEN** the user gives a Turf the bottom alignment, undoes it, presses the top button, and presses redo
- **THEN** the Turf is bottom-aligned again

### Requirement: Creating, renaming, deleting, duplicating and reordering a page are undo steps

The system SHALL record one undo step for each of the operations `createPage`, `renamePage`, `deletePage`, `duplicatePage` and `reorderPage` (see `pages`), in the one history of the document, and nothing else: an operation that changes nothing (a rename to the same name, a reorder to the same position, a refused deletion of the last page, an unknown page) SHALL record no step and SHALL NOT clear the redo stack. Undo of a creation or of a duplication SHALL remove the page with all its shapes and groups, and redo SHALL bring back the same page with the same id, name, position, shape ids and group ids. Undo of a deletion SHALL bring back the page at its former position with its name, its id, its shapes, their ids, their paint order and their groups; redo SHALL delete it again. Undo of a rename and of a reorder SHALL give back the former name and the former position. When undo or redo removes the current page, the current page SHALL become the page that was right before it in the list or, when it was the first, the page right after it; when undo or redo brings a page back by a creation, a duplication or a deletion, that page SHALL become the current page. A new step SHALL clear the redo stack like any step. One user gesture on a page, however many shapes it holds, SHALL be one step.

#### Scenario: Undo removes a created page
- **WHEN** the user creates a page and presses undo once
- **THEN** the document holds the pages it held before, the page that was current before is current, and nothing else changed

#### Scenario: Redo gives back a created page
- **WHEN** the user creates a page, presses undo and then redo
- **THEN** the page is back with the same id and name, and it is the current page

#### Scenario: Undo gives back a name
- **WHEN** the user renames the first page "Target" and presses undo once
- **THEN** the page is named "Page 1" again

#### Scenario: Redo applies a rename again
- **WHEN** the user renames the first page "Target", presses undo and then redo
- **THEN** the page is named "Target"

#### Scenario: Undo of a deletion gives back the page with its content
- **WHEN** the second page holds a Base, a Crew bar inside it and a group of two bars, and the user deletes the page and presses undo once
- **THEN** the page is back at its position with its name and id, the shapes have the same ids, places and paint order, the group has the same id, and it is the current page

#### Scenario: Redo deletes the page again
- **WHEN** the user deletes the second page, presses undo and then redo
- **THEN** the document holds no second page, and the first page is current

#### Scenario: Undo of a duplicate removes the whole copy in one step
- **WHEN** the user duplicates a page of five shapes and presses undo once
- **THEN** the copy is gone with its five shapes, and the history holds no other step to undo for it

#### Scenario: Redo of a duplicate gives back the same ids
- **WHEN** the user duplicates a page, presses undo and then redo
- **THEN** the copy is back with the same page id and the same shape ids as the first time

#### Scenario: Undo gives back an order
- **WHEN** the user moves the third page to the front and presses undo once
- **THEN** the pages are in their former order

#### Scenario: Redo applies a reorder again
- **WHEN** the user moves the third page to the front, presses undo and then redo
- **THEN** the third page is the first

#### Scenario: A refused deletion is no step
- **WHEN** a document holds one page, the user draws a shape, deletes the page (which is refused), and presses undo once
- **THEN** the shape is gone and the page is still there, which shows that the refused deletion added no step

#### Scenario: A rename to the same name is no step
- **WHEN** the user renames a page with the name it already has, after undoing a step
- **THEN** the redo stack is still available and brings the undone step back

#### Scenario: Undo of the creation removes the current page
- **WHEN** the user creates two pages, so that the third page is current, and presses undo once
- **THEN** the second page is current

#### Scenario: A page step clears the redo stack
- **WHEN** the user draws a shape, presses undo, creates a page, and presses redo
- **THEN** redo does nothing and the shape is not back

### Requirement: Switching the current page is not an undo step

The system SHALL NOT record an undo step for a switch of the current page (see "Switching the current page" in `pages`), SHALL NOT clear the redo stack by it and SHALL NOT change the length of the history, as the selection, the camera and the settings are not steps (see "Selection, camera and settings are not undo steps"). The history SHALL record no switch of page: only the steps that change the document.

#### Scenario: A switch adds no step
- **WHEN** the user draws a shape, switches to another page and back, and presses undo once
- **THEN** the shape is gone, which shows that the switches added no step

#### Scenario: A switch keeps the redo stack
- **WHEN** the user draws a shape, presses undo, switches to another page, switches back, and presses redo
- **THEN** the shape is back

### Requirement: An undo or a redo of a step of another page makes that page current

The system SHALL record, with every step that changes the shapes or the groups of a page, the page it belongs to. An undo or a redo of a step that belongs to a page other than the current page SHALL make that page the current page before applying the step, SHALL give back the selection and the camera that page remembered, and SHALL then leave the selection of that page as the step leaves it (a shape that the step removes leaves the selection), exactly as an undo or a redo does on the current page. An undo or a redo of a step that belongs to the current page SHALL NOT switch page. The history is one for the whole document: undo SHALL revert the last step in the order the steps were made, whatever the page, and SHALL never skip a step because it is on another page. The page switch made by an undo or a redo is not a step.

#### Scenario: Undo of a step on another page switches to it
- **WHEN** the user moves a Base on the first page, switches to the second page, and presses undo once
- **THEN** the first page is current, the Base is back at its position from before the move, and the second page was left as it was

#### Scenario: Redo of a step on another page switches to it
- **WHEN** the user moves a Base on the first page, presses undo, switches to the second page, and presses redo once
- **THEN** the first page is current and the Base is at its moved position

#### Scenario: The selection of that page is given back
- **WHEN** the user selects a Base on the first page and moves it, switches to the second page, selects a shape there, and presses undo once
- **THEN** the first page is current, the Base is selected, and nothing else is selected

#### Scenario: A step on the current page does not switch
- **WHEN** the user moves a Base on the second page and presses undo once
- **THEN** the second page is still current and the Base is back

#### Scenario: Undo follows the order of the gestures across pages
- **WHEN** the user moves a Base on the first page, then moves a Base on the second page, and presses undo twice
- **THEN** the first undo puts the Base of the second page back, the page being the second, and the second undo puts the Base of the first page back and makes the first page current

#### Scenario: The camera of that page is given back
- **WHEN** the user zooms the first page, moves a Base on it, switches to the second page, zooms there differently, and presses undo once
- **THEN** the first page is current with the zoom it had when the user left it

#### Scenario: A creation undone from another page
- **WHEN** the user draws a Crew bar on the first page, switches to the second page, and presses undo once
- **THEN** the first page is current and the Crew bar is gone

### Requirement: Page operations mark the document as modified

The system SHALL mark the document as modified by every page operation that records an undo step (create, rename, delete, duplicate, reorder), by the same history marker as any step (see "The document knows whether it has changed since it was saved"), and SHALL NOT mark it by a switch of page. An undo or a redo that brings the history back to the state of the last Save or Open SHALL leave the document unmodified, whatever the page it makes current. Saving, opening and Save As keep their rules.

#### Scenario: Creating a page marks the document
- **WHEN** the user creates a page in a document that is not modified
- **THEN** the document is modified

#### Scenario: Renaming, deleting, duplicating and reordering mark the document
- **WHEN** the user saves a document of three pages and renames a page, saves again and deletes a page, saves again and duplicates a page, saves again and reorders the pages
- **THEN** the document is modified after each of the four operations

#### Scenario: Switching a page does not mark the document
- **WHEN** the user switches page in a document that is not modified
- **THEN** the document is not modified and the page title of the web build has no dot

#### Scenario: Undoing back to the saved state clears the marker
- **WHEN** the user saves a document, creates a page, and presses undo once
- **THEN** the document is no longer modified

#### Scenario: Undoing past the saved state marks the document again
- **WHEN** the user creates a page, saves, deletes the page, and presses undo twice
- **THEN** the first undo leaves the document unmodified and the second, which removes the page created before the save, leaves it modified

#### Scenario: A rename to the same name leaves the marker
- **WHEN** the user saves a document and renames a page with the name it has
- **THEN** the document is not modified

### Requirement: Changing the stacking order is one undo step

The system SHALL record one undo step for each command of `stacking-order` (bring to front, bring forward, send backward, send to back) that changed the order of the document, whatever the number of free elements it moved and whether it came from its key or from the context menu. Undo SHALL give back the exact order from before the command, and redo SHALL give back the exact order the command made. A command that changes nothing — a selection already in place, a selection with no free element, nothing selected — SHALL add no step and SHALL NOT clear the redo stack. A command SHALL NOT change the selection, and opening or closing the context menu SHALL NOT be an undo step. A step that changed the order SHALL mark the document as modified, like any other step (see "The document knows whether it has changed since it was saved").

#### Scenario: Undo of bring to front gives the order back
- **WHEN** the free stack holds a Post-it, an image and a free text in that order, the user selects the Post-it, presses `]`, then presses undo once
- **THEN** the order is the Post-it, the image and the free text again, and one redo puts the Post-it last again

#### Scenario: Undo of bring forward gives the order back
- **WHEN** a Post-it lies under an image that overlaps it, the user selects the Post-it, presses Alt+], then presses undo once
- **THEN** the Post-it is before the image again, and one redo puts it after the image again

#### Scenario: Undo of send backward gives the order back
- **WHEN** an image lies over a Post-it that it overlaps, the user selects the image, presses Alt+[, then presses undo once
- **THEN** the image is after the Post-it again, and one redo puts it before the Post-it again

#### Scenario: Undo of send to back gives the order back
- **WHEN** the free stack holds a Post-it, an image and a free text in that order, the user selects the image and the free text, presses `[`, then presses undo once
- **THEN** the order is the Post-it, the image and the free text again, and one redo makes it the image, the free text and the Post-it

#### Scenario: A stacking command from the context menu is one undo step
- **WHEN** the user right clicks a selected Post-it that lies under an image, chooses Bring to front in the context menu, and presses undo once
- **THEN** the Post-it is before the image again and the history holds no other step

#### Scenario: A stacking command that changes nothing adds no step
- **WHEN** the user drags a Post-it, then selects the free element that is already on top of the free stack, presses `]`, and presses undo once
- **THEN** the dragged Post-it is back at its position from before the drag

#### Scenario: A stacking command that changes nothing keeps the redo stack
- **WHEN** the user sends a Post-it to the back, undoes it, selects only a Crew bar, presses `]`, and presses redo
- **THEN** the Post-it is sent to the back again

#### Scenario: A stacking command marks the document as modified
- **WHEN** a document is saved, then the user brings a free element to the front
- **THEN** the document is marked as modified, and undoing the command marks it as unmodified again

### Requirement: The order of the slides follows undo and redo

The system SHALL make the order of the slides (see `presentation`) part of every undo step that changes it, so that undo gives back the order exactly as it was before the step and redo the order after it, every slide at its former position: a reorder from the Presentation panel, by a drag or by Move up or Move down; the creation, the drawing, the paste, the duplicate and the copy by a drag with Alt of a frame, which add a slide at the end; the deletion and the cut of a frame, which take its slide away; and the duplicate and the deletion of a page that holds frames (see "The slides follow the operations on the pages" in `pages`). A reorder of the slides SHALL be one undo step that belongs to no page: its undo and its redo SHALL NOT switch the current page and SHALL NOT change the camera. A step that does not change the order SHALL leave it as it is when it is undone or redone. The change of the transition, going to a slide, and opening or closing the panel SHALL NOT be undo steps.

#### Scenario: Undoing the deletion of a frame gives back its place
- **WHEN** the sequence is "A", "B", "C", the user deletes the frame "B" and presses the undo shortcut, then the redo shortcut
- **THEN** the sequence is "A", "B", "C" after the undo and "A", "C" after the redo

#### Scenario: Undoing the creation of a frame takes its slide away
- **WHEN** the sequence is "A", "B" and the user creates a frame and presses the undo shortcut, then the redo shortcut
- **THEN** the sequence is "A", "B" after the undo, and after the redo it is "A", "B" and the frame, with the same id

#### Scenario: Undoing the deletion of a page gives back its slides at their places
- **WHEN** the sequence is "A" of the first page, "C" of the second page and "B" of the first page, the user deletes the second page and presses the undo shortcut
- **THEN** the second page is back and the sequence is "A", "C", "B"

#### Scenario: Undoing the duplicate of a page takes its slides away
- **WHEN** the sequence is "A" of the page "Today" and "C" of another page, the user duplicates the page "Today" and presses the undo shortcut
- **THEN** the copy of the page is gone and the sequence is "A", "C"

#### Scenario: Undoing a reorder of the slides does not switch the page
- **WHEN** the sequence is "A" of the first page and "C" of the second page, the second page is current, the user presses Move up on the row "C", switches to the first page, and presses the undo shortcut
- **THEN** the sequence is "A", "C", the first page is still current, and the camera is unchanged

### Requirement: A presentation leaves the history alone

The system SHALL leave the history untouched by a presentation (see `presentation`): starting it, moving through the slides, the transitions, the change of page they make, the laser, the highlighter and its strokes, erasing them and ending the presentation SHALL add no undo step, SHALL NOT clear the redo stack and SHALL NOT mark the document as changed. While the presentation runs, undo and redo SHALL be disabled: the undo and the redo shortcuts of the platform, and the Undo and Redo entries of the Edit menu of the desktop app, which press those shortcuts, SHALL do nothing. When the presentation ends, undo and redo SHALL work again on the steps made before it.

#### Scenario: Undo is disabled during a presentation
- **WHEN** the user moves a Crew bar, starts the presentation and presses the undo shortcut
- **THEN** the presentation still runs, and after Escape the Crew bar is still at its new place and the history holds the step of the move

#### Scenario: Redo is disabled during a presentation
- **WHEN** the user moves a Crew bar, presses the undo shortcut, starts the presentation and presses the redo shortcut
- **THEN** after Escape the Crew bar is at its former place and the history holds the move to redo

#### Scenario: A presentation adds no step and marks nothing
- **WHEN** the user saves a document of two pages that holds frames on both, starts the presentation, goes through every slide, draws with the highlighter, erases, and presses Escape
- **THEN** the history holds the same steps as before, the redo stack is unchanged, and the document is not marked as changed

#### Scenario: Undo works again after a presentation
- **WHEN** the user moves a Crew bar, starts the presentation, presses Escape and presses the undo shortcut
- **THEN** the Crew bar is back at its former place

#### Scenario: Desktop: Undo from the Edit menu does nothing during a presentation
- **WHEN** in the desktop app the user moves a Crew bar, starts the presentation and chooses Undo in the Edit menu
- **THEN** the presentation still runs, and after Escape the Crew bar is still at its new place

### Requirement: Choosing and changing document colors are undo steps

The system SHALL record one undo step for each choice of a swatch of the Document colors row of a picker (see `shape-toolbar`), whatever the number of selected shapes it colors, with undo giving every shape the color and the reference it had before the choice, or their absence, and redo those after it; choosing the slot that every shape already references SHALL add no step and SHALL NOT clear the redo stack. The system SHALL record one undo step for each Apply of the Properties dialog that changes the document colors (see "Applying the document colors is one undo step that recolors the elements" in `document-properties`): the step holds the six slots before and after the Apply and every shape of every page whose color or reference the Apply changed, so that one undo gives back the slots and those shapes together and one redo gives them back after the Apply. That step belongs to no page: its undo and its redo SHALL NOT switch the current page, the selection and the camera of each page staying as they are. The title, the author, the description, the language and the frame ratio written by the same Apply SHALL stay outside the history (see "Selection, camera and settings are not undo steps"). Opening the dialog, editing its fields, an invalid hex, Cancel, Escape and opening or closing a picker SHALL NOT be undo steps. Both steps SHALL mark the document modified by the history marker, as any step does (see "The document knows whether it has changed since it was saved").

#### Scenario: Undo and redo of a document color choice
- **WHEN** slot 2 holds `#336699`, the user gives a Post-it the text color `doc-color-2`, presses undo once and then redo once
- **THEN** the undo draws the Post-it `#1f1f1f` with no reference, and the redo draws it `#336699` with its reference to slot 2

#### Scenario: Undo of an Apply restores slots and elements together
- **WHEN** slot 2 holds `#336699`, a rectangle's stroke references it, the user sets slot 2 to `#aa3300` and presses Apply, presses undo once and then redo once
- **THEN** the undo gives slot 2 `#336699` and the rectangle the stroke `#336699`, and the redo gives both `#aa3300`, the history holding one step for the Apply

#### Scenario: Undo of an Apply does not switch page
- **WHEN** slot 2 is referenced by a shape on the first page, the user switches to the second page, sets slot 2 to `#aa3300`, presses Apply and presses undo once
- **THEN** the second page is still current and the shape of the first page holds the former hex of slot 2 again

#### Scenario: The document color controls add no step
- **WHEN** the user draws a rectangle, opens the Properties dialog, types an invalid hex in slot 1, presses Escape, opens a picker of the rectangle and closes it with Escape, and presses undo once
- **THEN** the rectangle is gone: the undo reverted its drawing, the dialog and the picker having added no step

### Requirement: Changing the background color of a page is one undo step

The system SHALL record one undo step for each change of the background color of a page from its background dialog (see "Setting the background color of a page from its menu" in `pages`), a swatch, the system color chooser or the hex field alike, in the one history of the document: undo SHALL give the page the background color and the reference to a document color it had before the change, or the default, and redo those after it. A choice that leaves the page's background color and reference as they are SHALL record no step and SHALL NOT clear the redo stack. The step SHALL belong to the page whose background it changes, whether or not that page was current when it was made: an undo or a redo of it while another page is current SHALL make that page current first, with the selection and the camera it remembered, so that the user sees what is undone, as for a step of the shapes of another page (see "An undo or a redo of a step of another page makes that page current"). Opening the menu of actions, opening and closing the background dialog, Escape, the Close button and an invalid hex SHALL NOT be undo steps. The step SHALL mark the document modified by the history marker, as any step does, and an undo back to the saved state SHALL leave it unmodified (see "The document knows whether it has changed since it was saved"). The step of an Apply of the document colors (see "Choosing and changing document colors are undo steps") SHALL also hold the background of every page that follows a changed slot, so that one undo gives back the slots, the elements and those backgrounds together and one redo gives them back after the Apply; that step still belongs to no page and switches none. Creating and duplicating a page keep their one step, which holds the background the new page takes.

#### Scenario: Undo and redo of a background
- **WHEN** the user gives the current page the background "Light blue" from its background dialog, presses undo once and then redo once
- **THEN** the undo draws the board on `#f2f2f2` and the redo on `#d6edfe`

#### Scenario: Undo of a background of another page makes that page current
- **WHEN** the user gives the second page the background "Light red" from the menu of actions of its row while the first page is current, closes the page list, and presses undo once
- **THEN** the second page is current and drawn on `#f2f2f2`, and a redo draws it on `#ffe2df` again without switching page

#### Scenario: The background dialog adds no step
- **WHEN** the user draws a rectangle, opens the background dialog of the current page, types `#zz` in the hex field and presses Enter, presses Escape, opens the dialog again and presses Close, and presses undo once
- **THEN** the rectangle is gone and the board is drawn on `#f2f2f2`: the undo reverted the drawing, the dialog having added no step

#### Scenario: Changing a background marks the document
- **WHEN** the user saves a document, gives the current page the background "Light green", and then presses undo once
- **THEN** the document is modified after the change and no longer modified after the undo

#### Scenario: Undo of an Apply gives back the backgrounds that follow the slot
- **WHEN** slot 2 holds `#336699`, the background of the first page references it, the second page is current, the user sets slot 2 to `#aa3300` in the Properties dialog, presses Apply, and presses undo once
- **THEN** the second page is still current, and switching to the first page shows the board on `#336699`

#### Scenario: Undo of a created page removes its inherited background
- **WHEN** the current page has the background `#d6edfe`, the user creates a page from the page list, presses undo once and then redo once
- **THEN** the undo leaves one page, drawn on `#d6edfe`, and the redo gives back the second page, current and drawn on `#d6edfe`

### Requirement: Changing the text size is one undo step

The system SHALL record one undo step for each change of the text size made with the text size control (see `text-style`): each press on minus, each press on plus, each typed value applied by Enter or by the loss of the focus, and each press on Auto that removes a size. A gesture on a multi-selection SHALL be one step for every element it changes. Undo SHALL restore the size that each element held before the gesture, or its absence, together with the height that the gesture gave a Post-it or a free text, and redo SHALL restore the size and the height after it, without changing the id, the kind, the position, the width, the text, the font, the text color or the place in the paint order of the element. A gesture that changes no element — the current value applied again, Auto on elements that hold no size, a press on a disabled button, an empty or invalid entry, Escape in the field — SHALL add no step and SHALL NOT clear the redo stack. Typing in the field before the value is applied SHALL NOT be a step. A change made while the text is open for editing SHALL be its own step, recorded when it is made, as for a font (see "Changing the font or the text color is one undo step").

#### Scenario: Undo and redo of a typed size
- **WHEN** a Post-it with no size is selected, the user types 24 in the size field and presses Enter, presses undo once and then redo once
- **THEN** the undo gives the Post-it no size and its fitted text back, and the redo gives it the size 24 again

#### Scenario: Each press on plus is one step
- **WHEN** a Post-it with the size 24 is selected, the user presses plus three times and then undo twice
- **THEN** the Post-it holds the size 25, and a redo gives it 26

#### Scenario: Undo and redo of minus
- **WHEN** a Governance Crew with the size 20 is selected, the user presses minus, then undo, then redo
- **THEN** the Crew holds 19, then 20, then 19

#### Scenario: Undo and redo of Auto
- **WHEN** a Post-it with the size 24 is selected, the user presses Auto, then undo, then redo
- **THEN** the Post-it holds no size, then the size 24, then no size

#### Scenario: Undo of a size on a multi-selection restores every element
- **WHEN** the user selects a Post-it with the size 20 and a Governance Crew with no size, types 30 in the field of the composition palette, presses Enter, then undo, then redo
- **THEN** after the undo the Post-it holds 20 and the Crew no size, and after the redo both hold 30

#### Scenario: Undo of a size gives back the height of a grown Post-it
- **WHEN** a Post-it 200 high holds a paragraph of 80 words, the user gives it the size 24 so that it grows, presses undo, then redo
- **THEN** the Post-it is 200 high with no size after the undo, and holds the size 24 at its grown height after the redo

#### Scenario: The current size is no step
- **WHEN** a Post-it with the size 24 is selected, the user presses undo after another change so that the redo stack holds a step, then types 24 in the field and presses Enter
- **THEN** no step was added and the redo stack still holds its step

#### Scenario: Escape in the size field is no step
- **WHEN** a Post-it with the size 24 is selected, the user types 30 in the field, presses Escape and then undo
- **THEN** the undo acts on the step that came before, and the Post-it holds 24 before and after the Escape

#### Scenario: A size change during an edit session is its own step
- **WHEN** the user types "Plan" in an open Post-it, presses plus in its formatting toolbar, leaves the edit mode, then presses undo twice
- **THEN** the first undo gives the Post-it its former size and the second gives its text back

### Requirement: Changing the text sizes of the document is one undo step

The system SHALL record one undo step for each Apply of the Properties dialog that changes the text sizes of the document (see "Applying the text sizes is one undo step that every element of the family follows" in `document-properties`): the step holds the eleven sizes before and after the Apply and the height of every Post-it and free text of every page that the Apply changed, so that one undo gives back the sizes and those heights together and one redo gives them back after the Apply. When the same Apply also changes the document colors, the two changes SHALL be one step (see "Choosing and changing document colors are undo steps"). The step belongs to no page: its undo and its redo SHALL NOT switch the current page, the selection and the camera of each page staying as they are. Undo and redo SHALL NOT change the size that an element holds of its own. Typing in the fields of the Text sizes section, the minus, plus and Auto buttons of the section before Apply, Cancel and Escape SHALL NOT be undo steps, and an Apply that leaves the eleven sizes as they were SHALL add no step and SHALL NOT clear the redo stack. The step SHALL mark the document modified by the history marker, as any step does (see "The document knows whether it has changed since it was saved").

#### Scenario: Undo and redo of a family size
- **WHEN** an avatar is named "Alice", the user sets the avatar names size to 12 in the Properties dialog, presses Apply, presses undo once and then redo once
- **THEN** the undo draws "Alice" at 8 and the redo at 12, the history holding one step for the Apply

#### Scenario: Undo of a family size does not switch page
- **WHEN** the first page holds an avatar named "Alice", the user switches to the second page, sets the avatar names size to 12, presses Apply and presses undo once
- **THEN** the second page is still current, and switching to the first page shows "Alice" drawn at 8

#### Scenario: The controls of the Text sizes section add no step
- **WHEN** the user draws a rectangle, opens the Properties dialog, presses plus in the Post-its row, types 20 in the Crew titles field, presses Cancel, and presses undo once
- **THEN** the rectangle is gone: the undo reverted its drawing, the dialog having added no step

### Requirement: A command is one undo step

The system SHALL record one undo step for each command of `agent-commands` that changed the document, whatever the number of elements it created, changed or deleted, the growth of its texts by the page included: a `createMany` of any number of items, a page command, a presentation command and a document command alike, the properties, the language, the frame ratio, the transition, the document colours and the text sizes it sets included. Undo SHALL give back the exact document from before the command and redo the exact document from after it, with the same ids and places in the paint order, without applying any rule again. A command SHALL not change the selection, except that a deleted element leaves it. A step of a page command follows the rules of "Creating, renaming, deleting, duplicating and reordering a page are undo steps" and, for a background, of "Changing the background color of a page is one undo step"; a step of a presentation or document command belongs to no page and switches none. `switchPage` changes no document and SHALL be no step, as "Switching the current page is not an undo step" says.

#### Scenario: Undo removes a whole created subtree
- **WHEN** a command creates a Base with two Crews holding three avatars each, and undo is pressed once
- **THEN** the Base, the Crews and the avatars are all gone and the history holds no other step

#### Scenario: Redo gives back the same subtree
- **WHEN** a command creates a Base with two Crews, undo is pressed once and redo once
- **THEN** the Base and the Crews are back with the same ids, boxes, parents and places in the paint order

#### Scenario: Undo of a set gives back the former kind and label
- **WHEN** a command changes the label and the kind of a Crew and undo is pressed once
- **THEN** the Crew has its former label and kind again, with the same id and box

#### Scenario: Undo of a move gives back the members
- **WHEN** a command moves a Base holding a Crew with an avatar, and undo is pressed once
- **THEN** the Base, the Crew and the avatar are back at their former places

#### Scenario: Undo of a delete gives back the tree
- **WHEN** a command deletes a Base holding a Crew with two avatars, and undo is pressed once
- **THEN** the four elements are back with their ids, parents and places in the paint order

#### Scenario: A command that changes nothing adds no step
- **WHEN** a Crew labelled "Payments" receives a `set` with the label "Payments" after a move was undone, and redo is pressed
- **THEN** the command succeeds with nothing in `changed`, the history holds no new step, and the move is done again

#### Scenario: A failed command adds no step
- **WHEN** a command fails after a Base was moved, and undo is pressed once
- **THEN** the move is undone, and nothing else

#### Scenario: A command on the board is undone with the shortcut in one step
- **WHEN** the test hook applies a command that creates the Base "Acme" with two Crews and the user presses the undo shortcut once
- **THEN** the board draws neither the Base nor the Crews and the history holds one step to redo

#### Scenario: A command on the board is redone with the shortcut
- **WHEN** the test hook applies a command that creates the Base "Acme" with two Crews, the user presses the undo shortcut once and then the redo shortcut
- **THEN** the board draws the Base and both Crews again, with the same ids and at the same places

#### Scenario: A command marks the document as modified
- **WHEN** a command creates a Base in a document that is not modified
- **THEN** the document is modified, and one undo makes it unmodified again

#### Scenario: A layout of many elements is one undo step
- **WHEN** a `createMany` creates twelve Post-its in a frame and undo is pressed once
- **THEN** the twelve Post-its are gone, the frame remains, and the history holds no other step for the command

#### Scenario: A page command is one undo step
- **WHEN** the second page "Ideas" is renamed "Board", moved to the front and given a background by one `setPage`, and undo is pressed once
- **THEN** the page is named "Ideas" again, is the second page and has its former background, and one redo gives back all three changes

#### Scenario: Undo of a page created by a command
- **WHEN** a `createPage` adds the page "Ideas", which becomes current, and undo is pressed once
- **THEN** the document holds its former pages, and the page that was current before the command is current again

#### Scenario: A document command is one undo step
- **WHEN** a `setDocument` sets the title "Retail", the transition `cut` and slot 2 of the colours, which a rectangle's stroke refers to, and undo is pressed once
- **THEN** the title, the transition, the slot and the stroke of the rectangle are all as they were before the command, and the current page is unchanged

#### Scenario: A presentation command is one undo step
- **WHEN** a `setPresentation` changes the order of three slides and the transition, and undo is pressed once
- **THEN** the order and the transition are as they were before, and the current page is unchanged

#### Scenario: Switching the page by a command is no step
- **WHEN** a Base is moved on the first page, a `switchPage` makes the second page current, and undo is pressed once
- **THEN** the first page is current again with the Base back at its former place, the switch having added no step

### Requirement: A command of an agent is one undo step in its window

A command that an agent applies through the live mode of `agent-mcp` SHALL be one undo step in the history of the window it targets, as "A command is one undo step" says, and SHALL take its place in that history among the user's gestures in the order they happened: undo and redo in that window SHALL take back and give again the agent's steps and the user's alike, one at a time. A run of several commands SHALL be as many steps as commands that changed the document. A command of an agent SHALL clear the redo stack as a gesture does, and SHALL change no other window.

#### Scenario: Desktop: undo removes the agent's Base in one step
- **WHEN** an agent creates the Base "Acme" holding two Crews with `apply_commands` in the front window, and the user presses Cmd/Ctrl+Z once
- **THEN** the window draws neither the Base nor the Crews, the history holds one step to redo, and Cmd/Ctrl+Shift+Z draws them again with the same ids

#### Scenario: Desktop: the agent's commands and the user's gestures interleave
- **WHEN** the user creates a Post-it from the palette, an agent creates a Base with `apply_commands`, the user moves the Post-it, and the user presses Cmd/Ctrl+Z three times
- **THEN** the first undo puts the Post-it back, the second removes the Base and the third removes the Post-it, and three redos give back the Post-it, the Base and the move in that order

#### Scenario: Desktop: a run of two commands is two steps
- **WHEN** an agent sends in one `apply_commands` a command that creates a Base and a command that creates a Post-it, and the user presses Cmd/Ctrl+Z once
- **THEN** the Post-it is gone and the Base is still drawn

#### Scenario: Desktop: an agent's command clears the redo stack
- **WHEN** the user creates a Post-it, presses Cmd/Ctrl+Z, an agent creates a Base, and the user presses Cmd/Ctrl+Shift+Z
- **THEN** the Post-it does not come back and the Base is still drawn

### Requirement: Undo and redo give a patch

The system SHALL hand the page, with the result of every undo and redo, the patch of what it changed (see "A recorded step gives a patch" in `board-core`): an undo gives the operations that take the step back, a redo those that do it again, each shape operation naming the page of the step, whether or not that page is current. An undo or a redo SHALL NOT put a shape that the document no longer holds after it (a shape another participant deleted stays deleted); it SHALL NOT be recorded as a step of its own.

#### Scenario: Undo of a creation gives a delete
- **WHEN** the user creates a Post-it from the palette and presses Cmd/Ctrl+Z
- **THEN** the undo gives a patch holding one operation that deletes the Post-it from the current page

#### Scenario: Redo of a creation puts the shape back at its place
- **WHEN** the user creates a Post-it over two others, presses Cmd/Ctrl+Z, then Cmd/Ctrl+Shift+Z
- **THEN** the redo gives a patch that puts the Post-it with the place 2 in the paint order

#### Scenario: Undo of a step of another page names that page
- **WHEN** the user moves a Base on the first page, switches to the second page and presses Cmd/Ctrl+Z
- **THEN** the undo gives a patch that puts the Base, at its former position, on the first page

#### Scenario: Undo of a change of a shape another participant deleted gives no put
- **WHEN** the user moves a Post-it, a remote patch deletes it, and the user presses Cmd/Ctrl+Z
- **THEN** the board does not draw the Post-it and the patch of the undo holds no operation on it

### Requirement: A remote patch is never an undo step

The system SHALL keep the undo and redo stacks of a session unchanged when a remote patch is applied, except for the own steps the patch overtook, which the next undo or redo skips (see "Undo skips a step another participant changed since"): undo and redo only take back and give again the session's own steps, and they leave the shapes the remote patches created or changed where those patches put them, even when an own step recorded before the remote patch changed the same shape.

#### Scenario: Undo after a remote patch takes back the own step only
- **GIVEN** two pages of the app open on the same board, the patches of each handed to the other through the test hook
- **WHEN** the user of the first page creates a Base, the user of the second creates a Post-it, and the user of the first presses Cmd/Ctrl+Z
- **THEN** both pages draw the Post-it and neither draws the Base, and Cmd/Ctrl+Shift+Z on the first page draws the Base again on both pages

#### Scenario: A remote patch keeps the redo stack
- **WHEN** the user creates a Post-it, presses Cmd/Ctrl+Z, a remote patch puts another Post-it, and the user presses Cmd/Ctrl+Shift+Z
- **THEN** the board draws both Post-its

### Requirement: Undo skips a step another participant changed since

The system SHALL skip, on an undo, the last own step of the session when another participant changed, after that step was recorded or last redone, something the step changed (a remote patch applied to the session, see "A remote patch applies without history" in `board-core`), and on a redo, the next step to redo when another participant changed, after that step was undone, something the step changed. A skipped step SHALL be dropped from its stack (it goes neither to the redo nor to the undo stack), SHALL change nothing in the document and SHALL give no patch; the same press SHALL then go on with the next step of the same stack, skipping it in turn when it was overtaken too, until it takes back (or gives again) one step or the stack is empty. The partial cases SHALL follow these rules: a step that changed several shapes is skipped whole when another participant changed any one of them; a step that changed shapes of a page another participant deleted is skipped; the creation or the deletion of a page is skipped when another participant changed that page (its name, place, background or deletion) or any shape or group on it; the rename, the move or the background of a page is skipped when another participant changed the same property of that page or deleted it; a step of the document level (a reorder of the slides alone, the document colours, the text sizes, the settings of a command) is skipped when another participant changed that same part of the document. A change of another shape, another page or another part of the document SHALL NOT skip a step. Alone in a document, where no remote patch is ever applied, no step SHALL be skipped.

#### Scenario: Undo skips a move of a shape another participant moved since
- **GIVEN** two pages of the app open on the same board holding one Post-it, the patches of each handed to the other through the test hook
- **WHEN** the user of the first page drags the Post-it, the user of the second page then drags it elsewhere, and the user of the first page presses Cmd/Ctrl+Z
- **THEN** both pages draw the Post-it where the second user put it, the first page gives no patch, and undo and redo are not available on the first page

#### Scenario: The same undo goes on below a skipped step
- **GIVEN** two pages of the app open on the same board holding one Post-it, the patches of each handed to the other through the test hook
- **WHEN** the user of the first page creates a Base from the palette, then drags the Post-it, the user of the second page then drags the Post-it elsewhere, and the user of the first page presses Cmd/Ctrl+Z once
- **THEN** neither page draws the Base, both pages draw the Post-it where the second user put it, and Cmd/Ctrl+Shift+Z on the first page draws the Base again on both pages

#### Scenario: A step over several shapes is skipped whole
- **GIVEN** two pages of the app open on the same board holding two Post-its, the patches of each handed to the other through the test hook
- **WHEN** the user of the first page selects both Post-its and drags them, the user of the second page then drags the second Post-it elsewhere, and the user of the first page presses Cmd/Ctrl+Z
- **THEN** both pages draw the first Post-it where the first user's drag put it and the second where the second user put it

#### Scenario: A change of another shape does not skip the step
- **GIVEN** two pages of the app open on the same board holding two Post-its, the patches of each handed to the other through the test hook
- **WHEN** the user of the first page drags the first Post-it, the user of the second page then drags the second Post-it, and the user of the first page presses Cmd/Ctrl+Z
- **THEN** both pages draw the first Post-it back at its former place and the second where the second user put it

#### Scenario: A step on a page another participant deleted is skipped
- **GIVEN** two pages of the app open on the same board of two pages, the patches of each handed to the other through the test hook
- **WHEN** the user of the first page creates a Post-it on the second page of the board, the user of the second page deletes that page of the board, and the user of the first page presses Cmd/Ctrl+Z
- **THEN** both pages hold one page of the board only, and undo is not available on the first page

#### Scenario: Undoing a page creation is skipped when another participant drew on it
- **GIVEN** two pages of the app open on the same board, the patches of each handed to the other through the test hook
- **WHEN** the user of the first page creates a page of the board, the user of the second page creates a Post-it on that page of the board, and the user of the first page presses Cmd/Ctrl+Z
- **THEN** both pages still hold the created page of the board with the Post-it on it

#### Scenario: A rename of a page another participant renamed since is skipped
- **GIVEN** two pages of the app open on the same board of two pages, the patches of each handed to the other through the test hook
- **WHEN** the user of the first page renames the second page of the board "Plan" and creates a page of the board, the user of the second page then renames those two pages "Ideas" and "Notes", and the user of the first page presses Cmd/Ctrl+Z twice
- **THEN** both pages hold the pages of the board "Page 1", "Ideas" and "Notes", and undo is not available on the first page

#### Scenario: A move or a background of a page another participant changed since is skipped
- **GIVEN** two pages of the app open on the same board of three pages "Page 1", "Page 2" and "Page 3", the patches of each handed to the other through the test hook
- **WHEN** the user of the first page moves "Page 3" up and gives "Page 1" a background, the user of the second page then moves "Page 3" up again and gives "Page 1" another background, and the user of the first page presses Cmd/Ctrl+Z twice
- **THEN** both pages hold the pages of the board in the order "Page 3", "Page 1", "Page 2" with the second user's background on "Page 1", and undo is not available on the first page

#### Scenario: Redo skips a step another participant changed since
- **GIVEN** two pages of the app open on the same board holding one Post-it, the patches of each handed to the other through the test hook
- **WHEN** the user of the first page drags the Post-it and presses Cmd/Ctrl+Z, the user of the second page then drags the Post-it elsewhere, and the user of the first page presses Cmd/Ctrl+Shift+Z
- **THEN** both pages draw the Post-it where the second user put it, and redo is not available on the first page

#### Scenario: A reorder of the slides another participant changed since is skipped
- **GIVEN** two pages of the app open on the same board holding the frames "A", "B" and "C" in that sequence, the patches of each handed to the other through the test hook
- **WHEN** the user of the first page presses Move down on the row "A" of the Presentation panel, the user of the second page then presses Move up on the row "C", and the user of the first page presses Cmd/Ctrl+Z
- **THEN** both pages show the sequence the second user's reorder left, "B", "C", "A"

### Requirement: Undo keeps the order of the slides another participant changed

The system SHALL take back (or give again) the shapes of an own step that changed both shapes and the order of the slides when another participant changed only the order of the slides since that step: the undo or the redo SHALL leave the order of the slides as the document holds it, with the frames that the step removes taken out of it and the frames that it brings back added at its end. An own step recorded after a remote change of the order of the slides SHALL record that order as its `before`, so that its undo gives it back exactly.

#### Scenario: Undo after a remote reorder of the slides keeps the remote order
- **GIVEN** two pages of the app open on the same board holding the frames "A" and "B" in that sequence, the patches of each handed to the other through the test hook
- **WHEN** the user of the second page presses Move up on the row "B" of the Presentation panel, the user of the first page then draws a frame "C" and presses Cmd/Ctrl+Z
- **THEN** both pages show the sequence "B", "A" and draw no frame "C"

#### Scenario: Undo of a frame creation overtaken by a remote reorder keeps the remote order
- **GIVEN** two pages of the app open on the same board holding the frames "A" and "B" in that sequence, the patches of each handed to the other through the test hook
- **WHEN** the user of the first page draws a frame "C", the user of the second page then presses Move up on the row "B" of the Presentation panel, and the user of the first page presses Cmd/Ctrl+Z
- **THEN** both pages show the sequence "B", "A" and draw no frame "C"

### Requirement: Locking and unlocking are undo steps

The system SHALL record one undo step for each lock and each unlock of the selection (see `shape-lock`), whether it comes from the lock button of a formatting bar, the lock bar, the context menu or the shortcut, whatever the number of elements it changed, and SHALL hand the page its patch: one `put` of each element it changed, with its lock (see "Undo and redo give a patch"). Undo SHALL give each element the lock it had before, and redo the lock it had after, without changing any other field, the selection or the paint order; the bars shown SHALL follow the lock the undo or the redo gives (the lock bar for a locked selection, the formatting bar otherwise). A lock command that would change no element SHALL add no step and SHALL NOT clear the redo stack. Undo and redo of the steps recorded before a lock SHALL NOT be stopped by it: the history is the user's own, and undoing back past the lock step unlocks the element before taking back the earlier steps.

#### Scenario: Undo unlocks and redo locks again
- **WHEN** the user selects a Post-it, presses Cmd/Ctrl+Shift+L, then Cmd/Ctrl+Z
- **THEN** the Post-it is unlocked and can be dragged, and Cmd/Ctrl+Shift+Z locks it again

#### Scenario: Locking a selection of three elements is one step
- **WHEN** the user selects a Post-it, a free text and a Base, presses Cmd/Ctrl+Shift+L and presses Cmd/Ctrl+Z once
- **THEN** none of the three is locked

#### Scenario: Undo goes back past a lock
- **WHEN** the user drags a Post-it by 100 pixels, locks it, and presses Cmd/Ctrl+Z twice
- **THEN** the Post-it is unlocked and back at its place from before the drag

#### Scenario: The lock step gives a patch with the field
- **GIVEN** two pages of the app open on the same board holding one Post-it, the patches of each handed to the other through the test hook
- **WHEN** the user of the first page selects the Post-it and presses Cmd/Ctrl+Shift+L
- **THEN** the patch of the step puts the Post-it with its lock, and the second page draws a padlock on it

#### Scenario: A lock from a bar of each family is undone and redone
- **WHEN** for each family of bars in turn — the Base toolbar, the shape toolbar of a Crew, the Post-it toolbar, the connector style bar, the frame toolbar, the star toolbar, and the lock bar of an image — the user selects its element, presses the Lock button, then Cmd/Ctrl+Z, then Cmd/Ctrl+Shift+Z
- **THEN** each press of Lock is one step: after the undo the element is unlocked and its bar is shown with the Lock button, after the redo it is locked again and the lock bar holds the Unlock button

#### Scenario: An unlock from the lock bar is undone and redone
- **WHEN** a locked Post-it is selected, the user presses the Unlock button of the lock bar, then Cmd/Ctrl+Z, then Cmd/Ctrl+Shift+Z
- **THEN** after the undo the Post-it is locked and the lock bar holds the Unlock button, and after the redo it is unlocked and the Post-it toolbar is shown

### Requirement: A read-only board records no step

While a board is read-only (an online page whose connection is lost, spec `online-client`), a gesture SHALL change nothing in the document and SHALL NOT be recorded as a step, and Undo and Redo SHALL do nothing and keep both stacks as they were.

#### Scenario: Undo while reconnecting does nothing
- **GIVEN** two participants on the same online board, the first has created a post-it, then its connection is lost
- **WHEN** the first presses Cmd/Ctrl+Z
- **THEN** the first page still shows the post-it, and once its connection is back both pages show the post-it

### Requirement: The history is empty after a resynchronisation

An online page that joins its board again after a lost connection SHALL start with empty undo and redo stacks, as after its first join: the steps recorded before the loss SHALL NOT be undone or redone on the board the server gave back.

#### Scenario: Undo after a reconnection does nothing
- **GIVEN** two participants on the same online board, the first has created a post-it, lost its connection and joined again
- **WHEN** the first presses Cmd/Ctrl+Z
- **THEN** both pages still show the post-it

### Requirement: A command chosen in a menu is the undo step of its shortcut

A command chosen in the context menu or in the board menu (see `stacking-order`) SHALL be recorded exactly as its shortcut is: Cut, Paste, Duplicate and Delete as one undo step each, which one Cmd/Ctrl+Z undoes and one Cmd/Ctrl+Shift+Z redoes; Copy, Select all, Fit to content and Zoom to 100 % as no step, keeping the redo stack. Opening and closing a menu SHALL add no step.

#### Scenario: Cut from the menu is undone in one step
- **WHEN** the user selects a Post-it, right clicks it, chooses Cut and presses Cmd/Ctrl+Z
- **THEN** the Post-it is back at its place, and Cmd/Ctrl+Shift+Z removes it again

#### Scenario: Paste from the menu is undone in one step
- **WHEN** the user copies a Post-it, right clicks an empty place, chooses Paste and presses Cmd/Ctrl+Z
- **THEN** the board holds the original Post-it alone, and Cmd/Ctrl+Shift+Z gives the pasted copy back

#### Scenario: Duplicate from the menu is undone in one step
- **WHEN** the user selects a Crew bar, right clicks it, chooses Duplicate and presses Cmd/Ctrl+Z
- **THEN** the board holds the original Crew bar alone, and Cmd/Ctrl+Shift+Z gives the copy back

#### Scenario: Delete from the menu is undone in one step
- **WHEN** the user selects two Post-its, right clicks one of them, chooses Delete and presses Cmd/Ctrl+Z
- **THEN** both Post-its are back at their places, and Cmd/Ctrl+Shift+Z removes them again

#### Scenario: The view commands of the board menu add no step
- **WHEN** the user creates a Post-it, presses Cmd/Ctrl+Z, then right clicks an empty place and chooses in turn Select all, Fit to content and Zoom to 100 %, each from a new right click
- **THEN** the history holds no new step and Cmd/Ctrl+Shift+Z gives the Post-it back

### Requirement: Flowchart symbol gestures use the edit history

The system SHALL treat each placement, drawing, move, resize, label edit, style change and removal of Start and Subprocess as one undoable gesture under the rules for free shapes. Redo SHALL restore the same result and identity.

#### Scenario: Undo and redo each flowchart placement and geometry gesture
- **WHEN** the user places Start with a click, draws Subprocess with a drag, moves each shape and resizes each shape, then undoes the six gestures and redoes them
- **THEN** each undo reverses exactly the preceding gesture, the two placements are removed in reverse order, and each redo restores its corresponding box and original shape id

#### Scenario: Undo and redo each flowchart label style and deletion gesture
- **WHEN** the user finishes editing both labels, applies one fill choice to the mixed selection and deletes both selected shapes, then undoes the four gestures and redoes them
- **THEN** the first undo restores both shapes, the next undo restores the individual pre-change fills, the next two undo one label each, and the redos restore the edits and finally remove both shapes

### Requirement: Editing the path of a connector is one undo step per gesture

The system SHALL record one undo step for each completed insertion of a knot, removal of a knot, drag of a knot or of a control handle, and Reset path, and SHALL give back the former route and manual path on undo. A drag canceled with Escape and a press without a move SHALL record no step. Choosing another path SHALL be one step whose undo gives back the former route and manual path.

#### Scenario: Inserting a knot is one undo step
- **WHEN** the user Alt-clicks the line of a selected automatic curve connector, presses undo, then redo
- **THEN** the undo gives back the automatic curve with no knot, and the redo gives back the knot and the same route as after the click

#### Scenario: Removing a knot is one undo step
- **WHEN** the user Alt Shift clicks the knot of a selected edited curve and presses undo
- **THEN** the knot and its two control handles are back where they were

#### Scenario: Dragging a knot is one undo step
- **WHEN** the user drags the knot of a selected edited curve 100 pixels to the right, releases and presses undo
- **THEN** the knot and the route are back where they were before the press, after one undo

#### Scenario: Dragging a control handle is one undo step
- **WHEN** the user drags a control handle of a selected automatic curve 60 pixels down, releases and presses undo
- **THEN** the connector is the automatic curve again and holds no manual path

#### Scenario: Reset path is one undo step
- **WHEN** the user presses Reset path on a selected edited curve and presses undo
- **THEN** the manual path and its knot are back

#### Scenario: Undoing a path choice gives the manual path back
- **WHEN** the user chooses the straight entry of the path palette for a selected edited curve and presses undo
- **THEN** the connector holds the route `curve` and its former manual path, knot included

#### Scenario: A canceled knot drag records no step
- **WHEN** the user drags the knot of a selected edited curve, presses Escape before releasing, releases and presses undo
- **THEN** the undo gives back the state before the knot was inserted, not a state of the canceled drag

### Requirement: Editing a right-angle route is one undo step per gesture

The system SHALL record one undo step for each completed insertion of a point, removal of a point, drag of a point, drag of a segment and Reset path on a right-angle connector, and SHALL give back the former route and `waypoints` on undo (none when the connector had its automatic route). A drag canceled with Escape and a press without a move SHALL record no step. Choosing another path SHALL be one step whose undo gives back the route `elbow` and the former `waypoints`.

#### Scenario: Inserting a point on a right-angle route is one undo step
- **WHEN** the user Alt-clicks the line of a selected right-angle connector that holds its automatic route, presses undo, then redo
- **THEN** the undo gives back the automatic route with no `waypoints`, and the redo gives back the inserted point and the same route as after the click

#### Scenario: Removing a point of a right-angle route is one undo step
- **WHEN** the user Alt Shift clicks an inserted point of a selected right-angle connector and presses undo
- **THEN** the point is back where it was and the route is the same as before the click

#### Scenario: Dragging a segment is one undo step
- **WHEN** the user drags the middle segment handle of a selected right-angle connector that holds its automatic route 40 pixels to the right, releases and presses undo
- **THEN** the connector holds its automatic route again and no `waypoints`, after one undo

#### Scenario: Dragging an elbow is one undo step
- **WHEN** the user drags an elbow of a selected right-angle connector 30 pixels down, releases, presses undo and then redo
- **THEN** the undo gives back the route before the press and the redo the route after the release

#### Scenario: Reset path of a right-angle route is one undo step
- **WHEN** the user presses Reset path on a selected right-angle connector that holds a manual route and presses undo
- **THEN** the manual route and its points are back

#### Scenario: Undoing a path choice gives the right-angle route back
- **WHEN** the user chooses the curve entry of the path palette for a selected right-angle connector that holds a manual route and presses undo
- **THEN** the connector holds the route `elbow` and its former `waypoints`

#### Scenario: A canceled segment drag records no step
- **WHEN** the user inserts a point on a selected right-angle connector, drags a segment handle, presses Escape before releasing, releases and presses undo
- **THEN** the undo gives back the state before the point was inserted, not a state of the canceled drag

### Requirement: Changing the tool set of a page is one undo step

The system SHALL record one undo step for each press of a switch of the Tools dialog (see "Setting the tool set of a page from its menu" in `pages`), by the pointer or by the keyboard, in the one history of the document: undo SHALL give the page both columns of the tool set it had before the press, and redo those after it, and the tools the page offers SHALL follow at once (see `icon-toolbar`, "The palette offers the families of the tool set of the current page"), an armed tool of a family that becomes hidden being disarmed. The step SHALL belong to the page whose tool set it changes, whether or not that page was current when it was made: an undo or a redo of it while another page is current SHALL make that page current first, with the selection and the camera it remembered, as for a background (see "Changing the background color of a page is one undo step"). Opening the menu of actions, opening and closing the Tools dialog, Escape and the Close button SHALL NOT be undo steps. The step SHALL mark the document modified by the history marker, as any step does, and an undo back to the saved state SHALL leave it unmodified (see "The document knows whether it has changed since it was saved"). Creating and duplicating a page keep their one step, which holds the tool set the new page takes. Online, the step is the page's own: undo SHALL skip it when another participant changed the tool set of that page (either column) or deleted that page since, as it skips any step another participant changed since (see "Undo skips a step another participant changed since").

#### Scenario: Undo and redo of a switch of the Tools dialog
- **WHEN** the user turns the Diagram switch of the Owner column off in the Tools dialog of the current page, closes the dialog and the page list, presses undo once and then redo once
- **THEN** the undo shows the Shapes group in the palette again and the redo hides it again

#### Scenario: Two presses are two steps
- **WHEN** the user turns the Diagram switch and then the unFIX switch of the Owner column off in the Tools dialog of the current page, closes the dialog and the page list, and presses undo once
- **THEN** the palette shows the Crews group and no Shapes group

#### Scenario: Undo of a tool set of another page makes that page current
- **WHEN** "Page 1" is current, the user turns the Diagram switch of the Owner column off in the Tools dialog of "Page 2", closes the dialog and the page list, and presses undo once
- **THEN** "Page 2" is current and its palette shows the Shapes group, and a redo hides the Shapes group again without switching page

#### Scenario: The Tools dialog adds no step
- **WHEN** the user draws a rectangle, opens the Tools dialog of the current page, presses Escape, opens it again and presses Close, closes the page list, and presses undo once
- **THEN** the rectangle is gone, the dialog having added no step

#### Scenario: Changing a tool set marks the document
- **WHEN** the user saves a document, turns the Common switch of the Participants column off in the Tools dialog of the current page, and then presses undo once after closing the dialog and the page list
- **THEN** the document is modified after the change and no longer modified after the undo

#### Scenario: Undo of a created page removes its inherited tool set
- **WHEN** the current page hides the Diagram family in its Owner column, the user creates a page from the page list, closes the list, presses undo once and then redo once
- **THEN** the undo leaves one page, whose palette shows no Shapes group, and the redo gives back the second page, current, whose palette shows no Shapes group

#### Scenario: A change that changes nothing adds no step
- **GIVEN** a page that offers the Diagram family in its Owner column and a redo stack of one step
- **WHEN** the core is asked to show the Diagram family in the Owner column of that page
- **THEN** no step is recorded, the redo stack still holds its step, and the document is not modified

#### Scenario: Undo skips a tool set another owner changed since
- **GIVEN** a session on a board of the page "Today" whose last own step turned the Diagram family off in the Owner column of "Today"
- **WHEN** a remote patch of another owner then hides the Common family in the Participants column of "Today", and the session undoes once
- **THEN** the undo skips the step of the tool set, gives no patch, and "Today" still hides the Diagram family in its Owner column and the Common family in its Participants column

### Requirement: Inserting a template page is one undo step

Choosing a template in the Templates menu (spec `page-template-use`) SHALL record one undo step, however many shapes and images the template holds. Undo SHALL remove the inserted page with all its content and make current the page that was current before; redo SHALL bring the page back at the end of the list, current, with the same page, shape and group ids. A refused insertion SHALL record no step and SHALL NOT clear the redo stack.

#### Scenario: Undo removes the inserted page and redo brings it back
- **GIVEN** a signed-in owner A on its online board of one page "Today", and a server whose catalogue holds `team-start`, one page "Teams" holding a Base and a Post-it
- **WHEN** A chooses "Team start" in the Templates menu, presses Cmd/Ctrl+Z, then Cmd/Ctrl+Shift+Z
- **THEN** after the undo the page list holds "Today" alone and "Today" is current; after the redo it holds "Today" then "Teams", "Teams" is current with its Base and Post-it under the same ids as after the insertion, and one more Cmd/Ctrl+Z removes "Teams" again
