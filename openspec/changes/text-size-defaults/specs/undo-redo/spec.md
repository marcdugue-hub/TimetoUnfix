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
shapes, whatever the user selected, viewed or armed since.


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


## ADDED Requirements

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
