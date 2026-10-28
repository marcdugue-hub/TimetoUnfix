## ADDED Requirements

### Requirement: Leaving a Crew or a Forum in place is part of the step of the move

The system SHALL record, in the same undo step as the move, the new parent of every Crew and Forum that a moved Crew or a moved Forum leaves in place (see "A Crew or a Forum leaves the Crews and Forums it holds in place" in `board-interaction`), whether the move is a drag, a drag of a group, one press of an arrow key or an alignment command. Undo SHALL give those shapes their former parent back, with the moved shapes at their former positions, and redo SHALL give the new parents back without moving the shapes that stayed. A move that changes nothing SHALL record no step and detach nothing.

#### Scenario: Undo of a drag gives the inner Crew its parent back
- **WHEN** the user drags a Crew bar away from the inner Crew bar it holds and presses undo once
- **THEN** the Crew bar is back at its position, the inner Crew bar has the Crew bar as its parent again, nothing has moved, and the history holds no other step

#### Scenario: Redo of a drag detaches the inner Crew again
- **WHEN** the user drags a Crew bar away from the inner Crew bar it holds, presses undo once and redo once
- **THEN** the Crew bar is at its new position, the inner Crew bar has not moved and has the parent it got at the drop

#### Scenario: Undo of an arrow key press gives the parent back
- **WHEN** a Crew bar that holds an inner Crew bar is moved by an arrow key press of ten document units, then the user presses undo once
- **THEN** the Crew bar is back at its position and the inner Crew bar has the Crew bar as its parent again

#### Scenario: A drag that detaches nothing is one step
- **WHEN** the user drags a Crew bar that holds an avatar and presses undo once
- **THEN** the Crew bar and the avatar are back at their positions and the history holds no other step
