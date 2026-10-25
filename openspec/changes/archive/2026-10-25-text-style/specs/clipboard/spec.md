# Spec Delta

## ADDED Requirements

### Requirement: A copy keeps the font and the text color

The system SHALL keep the font and the text color of a shape (see `text-style`) in every duplicate, copy and paste, like its text and its fill: a shape with a font and a color SHALL give copies with the same font and the same color, a shape with neither SHALL give copies with neither, and the text of the clipboard SHALL hold the font and the text color of each copied shape. Pasting SHALL give each pasted shape the font and the color it was copied with, SHALL NOT change the font or the color of the shapes already in the document, and SHALL NOT take the style out of the text of the copy. A copy SHALL NOT change the font or the color of its original.

#### Scenario: A duplicate keeps the font and the color
- **WHEN** the user selects a Post-it in Caveat with the text color Plum and presses the duplicate shortcut
- **THEN** the copy is drawn in Caveat and `#7a487c` and holds the font `caveat` and the color `#7a487c`

#### Scenario: The copy holds the font and the color
- **WHEN** the user selects a Governance Crew with the font Lora and the text color Plum and presses the copy shortcut
- **THEN** the text on the clipboard holds the font `lora` and the color `#7a487c` for the Crew

#### Scenario: A pasted shape keeps the font and the color
- **WHEN** the clipboard holds a copy of a Base with the font Caveat and the text color Plum and the user presses the paste shortcut on the board
- **THEN** the pasted Base's label is drawn in Caveat and `#7a487c`

#### Scenario: A copy does not change the original
- **WHEN** the user duplicates a Crew bar with no font and no text color and gives the copy the font Caveat and the color Black
- **THEN** the original still has no font and no text color and is drawn in the system font and its kind color

#### Scenario: A shape with no style copies as none
- **WHEN** the user copies a Post-it with no font and no text color and pastes it
- **THEN** the pasted Post-it is drawn in the system font and `#1f1f1f`, and the document holds no font and no text color for it
