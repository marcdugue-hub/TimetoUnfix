# Spec Delta

## ADDED Requirements

### Requirement: A copy keeps the color of a Post-it

The system SHALL keep the color of a Post-it (see `post-it`) in every duplicate, copy and paste,
like its text, its font, its text color and its angle. A Post-it with a color SHALL give
copies with the same color, a Post-it in the default yellow SHALL give copies in the default
yellow, and the text of the clipboard SHALL hold the color of each copied Post-it. Pasting SHALL
give each pasted Post-it the color it was copied with, in the window it is pasted into, SHALL NOT
change the color of the shapes already in the document, and SHALL NOT give a color to a shape that
is not a Post-it. A copy SHALL NOT change the color of its original.

#### Scenario: A duplicate keeps the color
- **WHEN** the user selects a Post-it drawn Green and presses the duplicate shortcut
- **THEN** the copy is drawn green too and the document holds the color for it

#### Scenario: The copy holds the color
- **WHEN** the user selects a Post-it drawn Blue and presses the copy shortcut
- **THEN** the text on the clipboard holds the color of the Post-it

#### Scenario: A pasted Post-it keeps the color
- **WHEN** the clipboard holds a copy of a Post-it drawn Pink and the user presses the paste shortcut on the board
- **THEN** the pasted Post-it is drawn `#ffd1dc` and the document holds the color for it

#### Scenario: A copy does not change the original
- **WHEN** the user duplicates a Post-it with no color and gives the copy the Grey color
- **THEN** the original still holds no color and is drawn in the default yellow of its kind
