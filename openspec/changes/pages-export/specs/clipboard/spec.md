## ADDED Requirements

### Requirement: A paste on another page is an undo step of that page

The system SHALL paste a copy made on one page into another page as pasting always does (see "Pasting shapes"): the shapes land centered on the pointer when it is over the board, a group of the copy is pasted as a new group with new ids, and the pasted shapes are the only selected ones. The page the copy was made on SHALL be unchanged. The paste SHALL be one undo step that belongs to the page it was pasted on: an undo while that page is current SHALL remove every pasted shape and group from it and change no other page, a redo SHALL give them back on that page, and an undo or a redo made while another page is current SHALL first make that page current (see "An undo or a redo of a step of another page makes that page current" in `undo-redo`).

#### Scenario: A group copied on one page is pasted as a group on another
- **WHEN** the first page holds a group of a Crew bar and a Post-it, the user selects the group, copies it, switches to the second page and presses the paste shortcut with the pointer over the board
- **THEN** the second page holds a Crew bar and a Post-it in one new group, centered on the pointer, with ids that the shapes and the group of the first page do not have, both pasted shapes are selected, and the first page still holds its group unchanged

#### Scenario: Undoing a paste on another page
- **WHEN** the user copies a Crew bar on the first page, switches to the second page, pastes it, and presses undo once
- **THEN** the second page is still current and holds no Crew bar, the first page still holds its Crew bar, and a redo gives the pasted Crew bar back on the second page, with nothing selected (undo and redo select nothing, see "Duplicating, pasting and cutting are undo steps" in `undo-redo`)

#### Scenario: Undoing a paste from the page of the copy
- **WHEN** the user copies a Crew bar on the first page, switches to the second page, pastes it, switches back to the first page, and presses undo once
- **THEN** the second page is current, it holds no Crew bar, and the first page still holds its Crew bar
