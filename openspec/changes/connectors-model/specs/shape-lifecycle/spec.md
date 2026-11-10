## ADDED Requirements

### Requirement: Deleting an element deletes the connectors attached to it

The system SHALL delete, with every shape that a deletion removes, every connector (see `connectors`) that has an end attached to one of those shapes, in the same undo step, whatever removes the shape: the Delete or Backspace key on the selection, the deletion of a container with the shapes it contains at every depth, or a cut (see `clipboard`). A connector whose ends are attached to two removed shapes SHALL be deleted once. A connector with a free end that lies over a removed shape, and a connector attached to shapes that stay, SHALL stay. One undo SHALL give back the shapes and their connectors together, attached as they were, and one redo SHALL delete them again. A connector selected alone SHALL be deleted alone by the Delete or Backspace key, as one undo step, and the shapes it is attached to SHALL stay where they are and unchanged. The selection after the deletion SHALL be empty, as after any deletion.

#### Scenario: Deleting an element deletes its connectors in one step
- **WHEN** rectangles A, B and C are joined by a connector from A to B and a connector from B to C, and the user selects B and presses Delete
- **THEN** B and both connectors are gone, A and C remain, and the history holds exactly one more undo step

#### Scenario: Undo gives back the element and its connectors
- **WHEN** the user then presses undo once and redo once
- **THEN** the undo gives back B and both connectors, attached to A, B and C as before with the same routes, and the redo deletes B and both connectors again

#### Scenario: Deleting a container deletes the connectors of its members
- **WHEN** a Base holds two Crew bars joined by a connector, a Post-it outside the Base is joined to one of the bars by a second connector, and the user deletes the Base
- **THEN** the Base, the two bars and both connectors are gone, the Post-it remains, and the history holds exactly one more undo step

#### Scenario: A connector is deleted alone
- **WHEN** two rectangles are joined by a connector and the user clicks the line and presses Backspace
- **THEN** the connector is gone, both rectangles remain unchanged, and one undo gives the connector back attached to both

#### Scenario: A connector deleted with both its elements is deleted once
- **WHEN** two rectangles joined by a connector are selected together with the connector and the user presses Delete, then undo once
- **THEN** the deletion removes the three shapes in one step, and the undo gives back the two rectangles and one connector attached to them

#### Scenario: A free end over a deleted element keeps its connector
- **WHEN** a connector goes from a rectangle A to a free end that lies inside a Post-it, and the user deletes the Post-it
- **THEN** the connector remains, still attached to A, with its free end where it was
