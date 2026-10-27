# Spec Delta

## MODIFIED Requirements

### Requirement: A copy keeps the text box

The system SHALL keep the text box of a shape (see `text-box`) in every duplicate, copy and paste, like its text, its fill, its font and its text color: a shape with a text box SHALL give copies with the same box, a shape with none SHALL give copies with none — a copy of a shape with no box hugs its own text where it is pasted (see "A shape without a text box hugs its text" in `text-box`) — and the text of the clipboard SHALL hold the box of each copied shape. A copy of a Base SHALL carry the text boxes of its members, whether or not the members themselves are copied, and a copy placed at another place SHALL keep the box as a fraction of its shape or as an offset from its disc, so that the text keeps its place in the shape. Pasting SHALL give each pasted shape the box it was copied with, SHALL NOT change the box of the shapes already in the document and SHALL NOT give a text box to a Post-it or a free text. A copy SHALL NOT change the box of its original.

#### Scenario: A duplicate keeps the text box
- **WHEN** the user selects a Base whose label box was moved and resized and presses the duplicate shortcut
- **THEN** the new Base draws its label in the same box, and the document holds the same four numbers for it

#### Scenario: The copy holds the text box
- **WHEN** the user selects a Governance Crew whose label box was moved and presses the copy shortcut
- **THEN** the text on the clipboard holds the four numbers of its text box

#### Scenario: A pasted shape keeps the text box
- **WHEN** the clipboard holds a copy of a Turf whose label box was moved and the user presses the paste shortcut on the board
- **THEN** the pasted Turf draws its label in the same box as the original

#### Scenario: A copy of a Base member keeps its text box
- **WHEN** the user duplicates a Base that holds a Crew whose label box was moved
- **THEN** the copied Crew draws its label in the same box as the original

#### Scenario: A copy does not change the original
- **WHEN** the user duplicates a Crew bar with no text box and gives the copy a moved text box
- **THEN** the original has no text box and keeps the box of its text

#### Scenario: A shape with no text box copies as none
- **WHEN** the user copies a Base with no text box and pastes it
- **THEN** the pasted Base has no text box, and its label is drawn in a box that hugs its text
