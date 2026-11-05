# Spec Delta

## MODIFIED Requirements

### Requirement: The shadows switch turns every shadow off

The system SHALL offer a switch for the shadows in the settings panel of the Display group, next to the switches of the rules (see `icon-toolbar`, "The Display group is one button that unfolds a panel of the behavior settings"), on at start. With the switch off, no shadow SHALL be drawn anywhere on the board; with the switch back on, every shadow SHALL be drawn again. The switch SHALL change the `shadows` setting of the document (see `document-file`) and nothing else: no shape SHALL move or change, and the selection, the camera, an armed tool and an open text SHALL stay as they are.

#### Scenario: The switch is on by default
- **WHEN** the board is opened
- **THEN** the shadows switch is on and the filled shapes of the board draw their shadows

#### Scenario: The switch turns every shadow off
- **WHEN** the user presses the shadows switch and it turns off
- **THEN** no shadow is drawn for any shape of the board

#### Scenario: The switch turns every shadow back on
- **WHEN** the shadows switch is off and the user presses it again
- **THEN** every filled shape of the board draws its shadow again

#### Scenario: The switch changes nothing else
- **WHEN** a shape is selected, a tool is armed and the user presses the shadows switch
- **THEN** the shape is at its position and size, still selected, the tool is still armed, and the document differs only in its shadows setting
