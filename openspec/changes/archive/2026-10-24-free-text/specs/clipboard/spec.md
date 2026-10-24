# Spec Delta

## ADDED Requirements

### Requirement: A copy keeps the layout mode of a free text

The system SHALL keep the layout mode of a free text in every copy, duplicate and paste: a fitted free text SHALL stay fitted, with its box, its text and its drawn font size, and an auto free text SHALL stay auto. The mode SHALL be part of the shape a copy carries, like its text and its fill, and a copy SHALL NOT change the mode of its original.

#### Scenario: A duplicate of a fitted free text is fitted
- **WHEN** the user selects a fitted free text and presses the duplicate shortcut
- **THEN** the copy has the same size, the same text, the same drawn font size and is in the fit mode

#### Scenario: A pasted free text keeps its mode
- **WHEN** the user copies a fitted free text and pastes it on the board
- **THEN** the pasted free text has the same height, the same font size and is in the fit mode

#### Scenario: An auto free text copied stays auto
- **WHEN** the user copies an auto free text holding a short sentence, pastes it, types more text in the copy and leaves
- **THEN** the copy is still in the auto mode and its height follows the wrapped text
