# Spec Delta

## ADDED Requirements

### Requirement: Moving, resizing and resetting a text box are undo steps

The system SHALL record one undo step for each completed drag of a text box — a move or a resize, whatever the number of steps the pointer took — and one undo step for each reset of a text box made with the button of a toolbar (see `text-box`), and SHALL NOT record a step for selecting a text box, for showing its outline and its handles, for a press on the text that selects it, or for opening and closing the toolbars. Undo SHALL restore the four numbers of the text box from before the gesture, or their absence, and redo SHALL restore those from after it, without changing the id, the kind, the position, the size, the text, the font, the text color, the disc color, the fill, the parent, the members or the place in the paint order of the shape, and without moving or resizing any shape. A drag canceled with Escape SHALL add no step and SHALL keep the redo stack. A text box gesture and a move of its shape SHALL be two steps, undone one after the other. Undo and redo SHALL NOT change the selection of the text box.

#### Scenario: Selecting the text box is not a step
- **WHEN** the user creates a Base, types "Payments", leaves the edit mode, selects its text box, clicks the empty canvas, and presses undo once then once more
- **THEN** the first undo empties the label and the second removes the Base: the selection of the text box was not a step

#### Scenario: A canceled text box drag keeps the redo stack
- **WHEN** the user moves the label box of a Crew, undoes it, starts another drag of the box and cancels it with Escape, and presses redo
- **THEN** the first move is done again

#### Scenario: Undo of a reset gives the text box back
- **WHEN** a Base has a text box, the user resets it, and presses undo once then redo once
- **THEN** the undo gives the box and its place back, and the redo removes it again

#### Scenario: Undo of a text box gesture keeps the other fields and the paint order
- **WHEN** a Base holding a Governance Crew receives a moved label box and the user presses undo once
- **THEN** the label is back in the default area, the Crew is still the member of the Base at the same place, and the Base is still before it in the paint order

#### Scenario: A text box gesture and a shape move are two steps
- **WHEN** the user moves the label box of a Crew, then drags the Crew, and presses undo twice
- **THEN** the first undo puts the Crew back at its former place with its box, and the second puts the label box back at its default area
