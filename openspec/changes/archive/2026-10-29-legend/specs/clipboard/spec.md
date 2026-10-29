# Spec Delta

## ADDED Requirements

### Requirement: A document holds one legend, so a legend is not pasted or duplicated beside it

The system SHALL copy and cut the legend like any other shape: it is part of the shapes a copy holds, with its kind, its position and its size, and nothing of its rows (the rows are derived, see `legend`), and cutting it deletes it as one undo step. The system SHALL refuse to add a second legend to a document by a paste or by a duplicate: while the document holds a legend, a legend that a paste would add, that the shortcut of duplication would add, or that a drag with Alt held would add SHALL NOT be added, while every other shape of the same copy or of the same selection is added as the clipboard and the duplication say. A copy or a selection that holds nothing but the legend, pasted or duplicated while the document holds a legend, SHALL change nothing: no shape added, the selection kept, no undo step, no alert, as for a clipboard text this application ignores. The refusal SHALL NOT clear the clipboard. A paste SHALL add the legend when the document holds none, as after a cut of the legend or in another document: the legend is then placed like any pasted shape, its size is the size of its rows at once, and it is one undo step with the other shapes of the paste. The refusal SHALL be silent: the user is free to do anything, and the one-legend rule is the editor's, not a warning. The legend that a copy of several shapes brings to a document that holds none SHALL list the shapes of that document, not those of the copy.

#### Scenario: Copy holds the legend and no rows
- **WHEN** the user selects the legend of a document that holds a Governance Crew and presses the copy shortcut
- **THEN** the system clipboard holds a copy of this application that holds one shape of the kind `legend`, and no name of a row

#### Scenario: A legend is not pasted beside the existing one
- **WHEN** the user selects the legend, copies it and presses the paste shortcut
- **THEN** the document still holds exactly one legend, no shape is added, the selection is kept and the history holds no new step

#### Scenario: A legend is not duplicated beside the existing one
- **WHEN** the user selects the legend and presses the duplicate shortcut
- **THEN** the document still holds exactly one legend, the selection is kept and the history holds no new step

#### Scenario: Duplicating the legend with Alt held adds nothing
- **WHEN** the user holds Alt and drags the legend
- **THEN** the legend moves as a drag moves it, no copy of it is added, and the document still holds exactly one legend

#### Scenario: The other shapes of a copy are pasted
- **WHEN** the user selects a Crew bar and the legend, copies them and presses the paste shortcut
- **THEN** one Crew bar is added, the document still holds exactly one legend, and the pasted Crew bar is the only selected shape

#### Scenario: The other shapes of a selection are duplicated
- **WHEN** the user selects a Crew bar and the legend and presses the duplicate shortcut
- **THEN** one Crew bar is added 24 units to the right and 24 down, and the document still holds exactly one legend

#### Scenario: Cut and paste moves the legend
- **WHEN** the user selects the legend, cuts it and presses the paste shortcut with the pointer over the board
- **THEN** the document holds one legend again, its center is the document point under the pointer, within one hundredth of a document unit, it is the only selected shape, and it lists the symbols of the document

#### Scenario: A legend pasted into another document lists that document
- **WHEN** the user copies the legend of a document that holds a Governance Crew and pastes it into a document that holds a Market Forum and no legend
- **THEN** the pasted legend holds the row "Market Forum" and none for the Governance Crew
