# Spec Delta

## ADDED Requirements

### Requirement: A command is one undo step

The system SHALL record one undo step for each command of `agent-commands` that changed the document, whatever the number of elements it created, changed or deleted, the growth of its texts by the page included. Undo SHALL give back the exact document from before the command and redo the exact document from after it, with the same ids and places in the paint order, without applying any rule again. A command SHALL not change the selection, except that a deleted element leaves it.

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
