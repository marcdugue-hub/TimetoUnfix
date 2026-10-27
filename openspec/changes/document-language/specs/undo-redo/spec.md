# Spec Delta

## MODIFIED Requirements

### Requirement: Selection, camera and settings are not undo steps

Changing the selection, selecting every shape with the select-all shortcut (see `board-interaction`),
moving the camera, arming or disarming a creation tool, switching the interface language, changing a
document setting, and writing the title, the author or the description of the document in its
Properties dialog (see `document-properties`) SHALL NOT be undo steps. Switching the language writes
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
