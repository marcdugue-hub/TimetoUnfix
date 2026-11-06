## ADDED Requirements

### Requirement: A copy keeps the vertical alignment

The system SHALL keep the vertical alignment of a shape (see `text-style`) in every duplicate, copy and paste, like its text, its font, its text color and its text box: a shape with a vertical alignment SHALL give copies with the same alignment, a shape with none SHALL give copies with none, and the text of the clipboard SHALL hold the alignment of each copied shape. A copy of a Base SHALL carry the alignment of its members, whether or not the members themselves are copied. Pasting SHALL give each pasted shape the alignment it was copied with, SHALL NOT change the alignment of the shapes already in the document and SHALL NOT give an alignment to a shape of a kind that offers none. A copy SHALL NOT change the alignment of its original, and a copy carries a pasted label to the same place in its frame as the original.

#### Scenario: A duplicate keeps the vertical alignment
- **WHEN** the user selects a Turf holding "Field" with the bottom alignment and presses the duplicate shortcut
- **THEN** the new Turf draws its label at the bottom of its area and the document holds the bottom alignment for it

#### Scenario: The copy holds the vertical alignment
- **WHEN** the user selects a Governance Crew with the middle alignment and presses the copy shortcut
- **THEN** the text on the clipboard holds the middle alignment of the Crew

#### Scenario: A pasted shape keeps the vertical alignment
- **WHEN** the clipboard holds a copy of a Regional Forum with the bottom alignment and the user presses the paste shortcut on the board
- **THEN** the pasted Forum draws its label at the same place in its frame as the original

#### Scenario: A copy of a Base member keeps its alignment
- **WHEN** the user duplicates a Base that holds a Crew with the middle alignment
- **THEN** the copied Crew has the middle alignment

#### Scenario: A copy does not change the original
- **WHEN** the user duplicates a Turf with no vertical alignment and gives the copy the bottom alignment
- **THEN** the original has no vertical alignment and keeps its label at the top

#### Scenario: A shape with the default copies as the default
- **WHEN** the user copies a Base with no vertical alignment and pastes it
- **THEN** the pasted Base has no vertical alignment and draws its label at the top
