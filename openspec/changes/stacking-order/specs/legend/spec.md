## MODIFIED Requirements

### Requirement: The legend is a free shape of automatic size

The system SHALL treat the legend as a free shape, like the Post-it: it is not a container, it is never contained and has no parent whatever lies under it, it is hit on its whole surface, it takes no part in the footprint of a Base (see `base-non-overlap`) and a Base dragged over it is not stopped, and it moves alone. It SHALL be drawn in the free stack of `stacking-order`, rank 100, which it shares with the Post-it, the free text, the image and the card (see `unfix-shapes`): in front of the Bases, the Forums, the Turf, the Crews, the avatars and every other unFIX element, at the place among the free elements that the document holds, which the user changes with the commands of `stacking-order`; a new legend SHALL be created on top of the free stack. The user SHALL be able to move it by dragging it, with the magnet, the guides and the arrow keys applying as to any shape (see `grid-snap`, `alignment-guides` and `board-interaction`), and a move SHALL be one undo step. The legend SHALL NOT rotate and SHALL be resized by no handle and by no command: it shows no resize handle when selected, and the size commands of `selection-composition` (same width, same height) SHALL leave it as they leave a star, so that no command changes its size. Its size is automatic: it is 300 document units wide and its height is 56 document units plus 28 for each row, or for the empty line, so that a legend of three rows is 140 high and an empty legend 84. The top left corner of the legend stays where it is when its height changes. The size SHALL be the one of the rows at every moment, after an undo, a redo, a paste or an open, and SHALL be written in the file like the size of any shape (see `document-file`). The legend is a kind of the editor and not an unFIX symbol: its size and its look are editor choices.

#### Scenario: The legend is created at its automatic size
- **WHEN** the user presses the Legend button on an empty board
- **THEN** the legend is 300 wide and 84 high

#### Scenario: The height follows the rows
- **WHEN** a document holds a Value Stream Crew, a Strongly Aligned Base and a Maintenance star and the user presses the Legend button
- **THEN** the legend is 300 wide and 140 high

#### Scenario: A new row grows the legend downward
- **WHEN** the legend is on the board at a given place and the user creates a Platform Crew
- **THEN** the legend is 28 document units higher, its top left corner has not moved, and its width has not changed

#### Scenario: Moving the legend is one undo step
- **WHEN** the user drags the legend 100 pixels to the right, releases and presses undo once, then redo once
- **THEN** the legend is back at its place from before the drag after the undo, at the dragged place after the redo, and it has not changed size

#### Scenario: The legend shows no resize handle
- **WHEN** the legend is the only selected shape
- **THEN** the selection outline is shown, and neither a resize handle nor a rotation handle is shown, so that the legend can be neither resized nor turned by hand

#### Scenario: A size command leaves the legend as it is
- **WHEN** the user selects a Crew bar and Shift-clicks the legend, then presses "Same width"
- **THEN** the legend is still 300 wide and the Crew bar has not changed

#### Scenario: The legend has no parent
- **WHEN** the legend is inserted with its center on a Crew bar that lies inside a Base, and the user drags the Base
- **THEN** the legend has no parent and has not moved

#### Scenario: A Base is not stopped by the legend
- **WHEN** a legend lies where a Base would go and the user drags a Base across it
- **THEN** the Base follows the pointer without stopping and the legend has not moved

#### Scenario: The legend is drawn in front of the Crews
- **WHEN** a legend is inserted over a Capability Crew
- **THEN** the legend is after the Crew in the paint order, and a click on the legend selects the legend

#### Scenario: The legend can be sent behind a Post-it
- **WHEN** a legend lies over a Post-it that it overlaps and the user selects the legend and presses `[`
- **THEN** the legend is before the Post-it in the paint order and still after every unFIX shape

#### Scenario: The legend is hit on its whole surface
- **WHEN** the user clicks the middle of the legend, between two rows
- **THEN** the legend is the only selected shape
