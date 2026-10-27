# Spec Delta

## ADDED Requirements

### Requirement: A copy keeps the angle

The system SHALL keep the angle of a shape (see `rotation`) in every duplicate, copy and paste, like its text, its size and its fill: a shape that carries an angle SHALL give copies with the same angle and the same turned drawing, a shape with none SHALL give copies with none, and the text of the clipboard SHALL hold the angle of each copied shape. A copy SHALL keep the angle of a Post-it or of a free text without changing its kind, and a shape of a kind that does not rotate SHALL copy as it is, upright. Pasting SHALL give each pasted shape the angle it was copied with, SHALL NOT change the angle of the shapes already in the document and SHALL keep the placement rule of the paste, which is computed from the centre of the pasted group and never from its bounding box. A copy SHALL NOT change the angle or the position of its original.

#### Scenario: A duplicate keeps the angle
- **WHEN** the user selects a Post-it that carries the angle 30 and presses the duplicate shortcut
- **THEN** the copy carries the angle 30, is drawn turned by 30 degrees like its original, and is 24 document units to the right and 24 down from it

#### Scenario: A pasted shape keeps the angle
- **WHEN** the user copies a Post-it that carries the angle 30 and pastes it with the pointer over the board
- **THEN** the pasted Post-it carries the angle 30, its centre is the document point under the pointer, and the angle of the original is unchanged
