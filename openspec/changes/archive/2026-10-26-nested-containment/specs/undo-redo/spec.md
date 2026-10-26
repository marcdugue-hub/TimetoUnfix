# Spec Delta

## MODIFIED Requirements

### Requirement: One gesture is one undo step

The system SHALL record one undo step for each completed gesture, whatever the number of shapes it changed, including the shapes carried by a container at every depth of the containment tree, the children scaled by a Base resize, any snap made by the magnet (see `grid-snap`), any shift made by the alignment guides and any size matched to another shape (see `alignment-guides`), any correction made by the non-overlap rule, and any change of parent made by the drop of a move (see `shape-lifecycle`). Undo SHALL restore the exact document state from before the gesture, and redo SHALL restore the exact state from after it, without applying the non-overlap rule again.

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
