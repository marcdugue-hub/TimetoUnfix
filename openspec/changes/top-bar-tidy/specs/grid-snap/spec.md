# Spec Delta

## MODIFIED Requirements

### Requirement: The grid and the magnet are two independent document settings

The system SHALL keep the grid and the magnet in two document settings, `grid` and `snap`, both off by default, each written in the document and in the file (see `document-file`), each with its own switch in the settings panel of the Display group, next to the rule switches (see `icon-toolbar`, "The Display group is one button that unfolds a panel of the behavior settings"). The two settings SHALL be independent: the magnet SHALL work with the grid hidden, and the grid SHALL be drawn with the magnet off. Turning either setting on or off SHALL change no shape, SHALL NOT change the other setting, and SHALL NOT add an undo step.

#### Scenario: Both settings are off in a new document
- **WHEN** the board is opened
- **THEN** the grid switch and the snap switch are off, no dot is drawn, and the document holds both settings as off

#### Scenario: The magnet works with the grid hidden
- **WHEN** the user turns the snap switch on, leaves the grid off, and drags a shape
- **THEN** the shape lands on a grid point and no dot is drawn

#### Scenario: The grid is drawn with the magnet off
- **WHEN** the user turns the grid on, leaves the snap off, and drags a shape
- **THEN** the dots are drawn and the shape stops where the pointer puts it

#### Scenario: Turning a switch moves nothing
- **WHEN** shapes are on the board and the user turns the grid on and then the snap on
- **THEN** no shape moves or changes size, and the selection is unchanged

#### Scenario: Turning the grid off hides the dots
- **WHEN** the grid is on and the user turns the grid switch off
- **THEN** no dot is drawn, and the shapes and the snap switch are unchanged

#### Scenario: With the magnet off a drag is free
- **WHEN** the snap switch is off and the user drags a shape by a distance that is not a multiple of 20 document units
- **THEN** the shape keeps the exact offset of the pointer and its top-left is not on a grid point

#### Scenario: The two settings do not change each other
- **WHEN** the user turns the grid off and then the snap off
- **THEN** each switch leaves the other one as it was
