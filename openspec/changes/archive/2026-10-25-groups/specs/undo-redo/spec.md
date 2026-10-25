# Spec Delta

## ADDED Requirements

### Requirement: Grouping, ungrouping and the normalization of the groups are undo steps

The system SHALL record one undo step for each Group command and one for each Ungroup command that changed the document (see `groups`), whatever the number of groups and shapes it changed. Undo SHALL restore exactly the groups the document had before the command — their ids, their parents and the group of every shape — and redo SHALL restore exactly those the command made, without applying any rule again. The normalization that keeps a group at two children, when it follows a deletion, a cut, a paste or a duplicate, SHALL belong to the single step of that gesture, so that one undo gives the groups and the shapes back together. A Group or an Ungroup that does nothing SHALL add no step and SHALL NOT clear the redo stack. Undo and redo SHALL NOT change the selection, and a shape that an undo removes SHALL leave the selection as for any other gesture.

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
