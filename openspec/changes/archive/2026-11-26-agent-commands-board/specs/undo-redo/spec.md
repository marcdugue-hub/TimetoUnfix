# Spec Delta

## MODIFIED Requirements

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
