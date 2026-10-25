# Spec Delta

## ADDED Requirements

### Requirement: A copy keeps the disc color

The system SHALL keep the disc color of a shape (see `shape-toolbar` and `base-toolbar`) in every duplicate, copy and paste, like its text and its fill. A shape with a disc color SHALL give copies with the same color, a shape with none SHALL give copies with none, and the text of the clipboard SHALL hold the disc color of each copied shape. Pasting SHALL give each pasted shape the disc color it was copied with, SHALL NOT change the disc color of the shapes already in the document, and SHALL NOT give a disc color to a shape whose kind has no pictogram. A copy SHALL NOT change the disc color of its original.

#### Scenario: A duplicate keeps the disc color
- **WHEN** the user selects a Base whose disc color is Plum and presses the duplicate shortcut
- **THEN** the new Base is drawn with a plum disc and holds the color `#7a487c`

#### Scenario: The copy holds the disc color
- **WHEN** the user selects a Turf whose disc color is Plum and presses the copy shortcut
- **THEN** the text on the clipboard holds the color `#7a487c` for the Turf

#### Scenario: A pasted shape keeps the disc color
- **WHEN** the clipboard holds a copy of a Governance Crew with a plum disc and the user presses the paste shortcut on the board
- **THEN** the pasted Crew is drawn with a plum disc and holds the color

#### Scenario: A copy does not change the original
- **WHEN** the user duplicates a Crew bar with no disc color and gives the copy the disc color Black
- **THEN** the original still has no disc color and a white disc

#### Scenario: A shape with no disc color copies as none
- **WHEN** the user copies a Base with no disc color, pastes it, and opens the grid of disc colors on the pasted Base
- **THEN** the pasted Base has a white disc and the White swatch is the only one pressed, as on the original
