# Spec Delta

## MODIFIED Requirements

### Requirement: Selection, camera and settings are not undo steps

Changing the selection, moving the camera, arming or disarming a creation tool, switching the interface language, and changing a document setting SHALL NOT be undo steps. Undo SHALL revert the last change to the shapes, whatever the user selected, viewed or armed since.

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

#### Scenario: Arming a tool is skipped
- **WHEN** the user drags a Base, arms a creation tool, disarms it with Escape, and presses undo once
- **THEN** the Base is back at its position from before the drag

#### Scenario: Switching the language is skipped
- **WHEN** the user drags a Base, switches the interface language, and presses undo once
- **THEN** the Base is back at its position from before the drag and the language is unchanged
