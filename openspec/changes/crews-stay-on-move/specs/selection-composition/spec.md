## MODIFIED Requirements

### Requirement: A Base selected with a member carries that member

A shape whose container is also selected SHALL be carried by that container: the command SHALL NOT align it or resize it on its own, and it SHALL keep its offset from the container, so that it follows the container when the container moves and keeps its relative place when a Base is resized (see `shape-resize`). This SHALL hold at every depth: a shape whose ancestor — its parent, its parent's parent, and so on — is selected SHALL be carried, whether that ancestor is a Base, a Turf, a Crew or a Forum. A container that a command moves SHALL move every shape it contains with it, selected or not, except that a Crew or a Forum that a command moves SHALL leave in place the Crews and Forums it contains and everything those hold, as a drag does (see "A Crew or a Forum leaves the Crews and Forums it holds in place" in `board-interaction`); the Crews and Forums left in place SHALL get their parent recomputed at the end of the command, in its undo step (see "The parent of a shape is recomputed when a move ends" in `shape-lifecycle`). For the alignment commands, a Crew or a Forum selected together with a Crew or a Forum that contains it SHALL NOT be carried by it: it SHALL be a unit of its own, aligned like any other selected shape and possibly the reference, while a shape carried through a Base or a Turf stays carried. The same width and the same height commands are not concerned: the shapes a resized container holds are scaled by the member scaling setting (see `shape-resize`). A shape whose ancestors are not selected SHALL be aligned or resized on its own, and its containers SHALL NOT move.

#### Scenario: A member follows its Base when the Base is aligned
- **WHEN** the user selects a free bar, Shift-clicks a Base holding a Crew bar, and presses "Align top"
- **THEN** the Base and the Crew bar have moved by the same offset and the Crew bar is still a member of the Base

#### Scenario: A selected member of a selected Base is not aligned on its own
- **WHEN** the user clicks a Crew bar that is a member of a Base, Shift-clicks its Base, Shift-clicks a free bar, and presses "Align top"
- **THEN** the free bar takes the top edge of the Base and the Crew bar keeps its offset from the Base

#### Scenario: A member whose Base is not selected is aligned alone
- **WHEN** the user clicks a Crew bar that is a member of a Base, Shift-clicks a free bar, and presses "Align left"
- **THEN** the Crew bar is aligned on the free bar, and its Base has not moved

#### Scenario: A Turf carries the Crew it contains when it is aligned
- **WHEN** the user selects a free bar, Shift-clicks a Turf holding a Crew bar, and presses "Align top"
- **THEN** the Turf and the Crew bar have moved by the same offset, and the Crew bar is still contained by the Turf

#### Scenario: A shape carried through two depths is not aligned on its own
- **WHEN** the user clicks a Crew bar that lies in a Base through a Turf, Shift-clicks its Base, Shift-clicks a free bar, and presses "Align left"
- **THEN** the free bar is aligned on the Base, and the Crew bar keeps its offset from the Turf

#### Scenario: Aligning a Crew leaves its inner Crew in place
- **WHEN** a Crew bar holds an avatar and an inner Crew bar, the user selects a free bar, Shift-clicks the Crew bar, and presses "Align top"
- **THEN** the Crew bar and its avatar have moved by the same offset, and the inner Crew bar has not moved

#### Scenario: A Crew and its inner Crew both selected are aligned on their own
- **WHEN** the user selects a free bar, Shift-clicks a Crew bar that holds an inner Crew bar and Shift-clicks the inner Crew bar, and presses "Align left"
- **THEN** both Crew bars have the left edge of the free bar, and neither is carried by the other

#### Scenario: Aligning a Turf still carries its Crew and the inner Crew
- **WHEN** the user selects a free bar, Shift-clicks a Turf that holds a Crew bar with an inner Crew bar, and presses "Align top"
- **THEN** the Turf, the Crew bar and the inner Crew bar have moved by the same offset

#### Scenario: A Crew left in place by an alignment is detached in the same step
- **WHEN** the user aligns a Crew bar that holds an inner Crew bar so that the inner Crew bar no longer lies under it, then presses undo once and redo once
- **THEN** the undo gives the inner Crew bar its former parent and the redo gives the new parent back, and the history holds one step for the command
