## MODIFIED Requirements

### Requirement: The parent of a shape is recomputed when a move ends

The system SHALL recompute the parent of every moved shape whose own parent did not move with it, by the rule of "Membership of a created shape", when a gesture that moves shapes ends. A moved shape whose parent moved with it SHALL keep that parent, so that a container moving with its descendants reparents none of them. A Crew or a Forum that a moved Crew or a moved Forum leaves in place (see "A Crew or a Forum leaves the Crews and Forums it holds in place" in `board-interaction`) SHALL have its parent recomputed by the same rule at the same moment, without moving: its parent was the shape that moved away, so it becomes the topmost container drawn below it that holds its center, which can be the moved shape again when it still lies there, or none; what it contains SHALL keep it as parent. Any other shape that is not moved SHALL keep its parent, and a resize SHALL NOT recompute a parent (see `shape-resize`). The new parent SHALL belong to the undo step of the move, so that undo gives the former parent back, for the moved shapes and for the shapes left in place, and redo gives the new one (see `undo-redo`).

#### Scenario: A shape dropped on another container changes its parent
- **WHEN** a Base holds a Turf and a Crew bar inside the Turf, and the user drags the Crew bar out of the Turf onto the Base, away from the Turf
- **THEN** the Crew bar has the Base as its parent

#### Scenario: A shape dropped outside every container has no parent
- **WHEN** a Base holds a Crew bar and the user drags the Crew bar outside the Base
- **THEN** the Crew bar has no parent

#### Scenario: A Post-it dropped on a container keeps no parent
- **WHEN** the user drags a Post-it onto a Crew bar
- **THEN** the Post-it has no parent and the Crew bar does not carry it

#### Scenario: Moving a container keeps the parent of its descendants
- **WHEN** a Crew bar holds an avatar and the user drags the Crew bar onto another container
- **THEN** the avatar keeps the Crew bar as its parent

#### Scenario: A shape moved with its parent keeps its parent
- **WHEN** a Turf holds a Crew bar, both are selected, and the user drags them
- **THEN** the Crew bar keeps the Turf as its parent

#### Scenario: The new parent is undone with the move
- **WHEN** the user drags a Crew bar from its Base onto another Base and presses undo once, then redo once
- **THEN** the undo gives the first Base back as the parent, and the redo gives the second Base back

#### Scenario: A Crew left in place takes the container below it
- **WHEN** a Base holds a Crew bar that holds a smaller Crew bar, and the user drags the outer Crew bar so that the inner Crew bar stays inside the Base, away from the outer one
- **THEN** the inner Crew bar has not moved and has the Base as its parent

#### Scenario: A Crew left in place with nothing below it has no parent
- **WHEN** a Crew bar outside every Base holds a smaller Crew bar, and the user drags the outer Crew bar away from it
- **THEN** the inner Crew bar has not moved and has no parent

#### Scenario: A Crew left in place keeps the moved Crew when it still covers it
- **WHEN** a Crew bar holds a smaller Crew bar and the user drags the outer Crew bar by 10 pixels, so that the outer one still covers the center of the inner one
- **THEN** the inner Crew bar has not moved and still has the outer Crew bar as its parent

#### Scenario: An avatar of a Crew left in place keeps its parent
- **WHEN** a Crew bar holds an inner Crew bar that holds an avatar, and the user drags the outer Crew bar away
- **THEN** the avatar has not moved and still has the inner Crew bar as its parent

#### Scenario: A Forum left in place takes the container below it
- **WHEN** a Base holds a Forum that holds an inner Forum, and the user drags the outer Forum so that the inner Forum stays in the Base, away from the outer one
- **THEN** the inner Forum has the Base as its parent

#### Scenario: The detached parent is undone with the move
- **WHEN** the user drags a Crew bar away from the inner Crew bar it holds, then presses undo once and redo once
- **THEN** the undo gives the inner Crew bar its former parent, the Crew bar, and the redo gives the new parent back
