## ADDED Requirements

### Requirement: The slides follow the operations on the pages

The system SHALL keep the sequence of the slides (see "The document holds one ordered sequence of slides" in `presentation`) in step with the operations on the pages. Duplicating a page SHALL put the slides of the copies of its frames right after the last slide of the page it copies, in the order that the slides of the original frames have in the sequence, and SHALL leave every other slide in its place; a page that holds no frame adds no slide. Deleting a page SHALL take the slides of its frames out of the sequence, the other slides keeping their order. Creating, renaming, reordering and switching the pages SHALL leave the sequence as it is: the order of the slides is its own order and not the order of the pages. The change of the sequence SHALL be part of the undo step of the operation on the page (see "The order of the slides follows undo and redo" in `undo-redo`).

#### Scenario: Duplicating a page puts its slides after the slides of the page
- **WHEN** the sequence is "A" and "B" of the page "Today", then "C" of the page "Target", and the user duplicates the page "Today" from the page list
- **THEN** the sequence is "A", "B", the copy of "A", the copy of "B", then "C", and the copies are frames of the page "Today copy"

#### Scenario: The copies follow the order of the slides, not the paint order
- **WHEN** the page "Today" holds the frames "A" and "B" in that paint order, the sequence is "B", "C", "A" with "C" on another page, and the user duplicates the page "Today"
- **THEN** the sequence is "B", "C", "A", the copy of "B", the copy of "A"

#### Scenario: Deleting a page removes its slides
- **WHEN** the sequence is "A" of the first page, "C" of the second page and "B" of the first page, and the user deletes the second page from the page list and confirms
- **THEN** the sequence is "A", "B"

#### Scenario: Reordering the pages leaves the order of the slides
- **WHEN** the sequence is "A" of the page "Today" then "C" of the page "Target", and the user moves "Target" to the front in the page list
- **THEN** the sequence is still "A", "C"
