# Spec Delta

## ADDED Requirements

### Requirement: Inserting, moving and deleting the legend are undo steps

The system SHALL record one undo step for the insertion of the legend by the Legend button (see "The Legend button inserts the legend or finds it" in `legend`), one for each move of the legend, and one for its deletion. Undoing the insertion SHALL remove the legend, redoing it SHALL bring back the same shape with the same id, the same place and the same place in the paint order, and a shape that an undo removes SHALL leave the selection, like any shape (see "Creating and deleting shapes are undo steps"). Undoing a deletion SHALL bring the legend back with the id and the place it had. The rows of the legend and its size are derived from the document: a change of them SHALL NOT be a step of its own, SHALL be part of the step of the gesture that changed the document, and SHALL follow every undo and redo, so that after an undo or a redo the legend lists exactly the symbols of the document at that moment, and the size of the legend is the size of those rows. A second press on the Legend button, which selects the legend and moves the camera, SHALL be neither an undo step nor a change of the redo stack, as a selection and a camera move are not (see "Selection, camera and settings are not undo steps"). Pressing the Legend button while a legend exists SHALL leave the document as it is and SHALL NOT mark it as changed.

#### Scenario: Undo removes the inserted legend
- **WHEN** the user presses the Legend button and then undo once
- **THEN** the document holds no legend, and nothing is selected

#### Scenario: Redo brings back the same legend
- **WHEN** the user presses the Legend button, presses undo and then redo
- **THEN** the legend is back with the same id, the same place and the same size

#### Scenario: A second press adds no step
- **WHEN** the user presses the Legend button twice and then undo once
- **THEN** the legend is removed by that single undo, and the history holds no other step

#### Scenario: A second press keeps the redo stack
- **WHEN** the user presses the Legend button, creates a Crew bar, presses undo once, and presses the Legend button again
- **THEN** the redo shortcut is still available and brings the Crew bar back

#### Scenario: A change of rows is part of its gesture
- **WHEN** the legend is on the board, the user creates a Market Forum, presses undo once, then redo once, then undo twice
- **THEN** the first undo removes the Forum and its row and keeps the legend, the redo gives both back, and the second undo removes the Forum and its row, then the legend

#### Scenario: Undo of a type change restores the row
- **WHEN** a document holds one Strongly Aligned Base and a legend, the user changes the Base to a Fully Segregated Base and presses undo once
- **THEN** the legend holds the row "Strongly Aligned Base" again, and it has the size it had before the change

#### Scenario: Undo of a deletion brings the legend back
- **WHEN** the user deletes the legend and presses undo once
- **THEN** the legend is back with its former id and place, and the history holds no other step

#### Scenario: The second press leaves the document unchanged
- **WHEN** the user saves a document with a legend, then presses the Legend button again
- **THEN** the document is not marked as changed since the save
