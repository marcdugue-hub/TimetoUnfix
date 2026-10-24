# Spec Delta

## ADDED Requirements

### Requirement: A composition command is one undo step

The system SHALL record one undo step for each composition command (see `selection-composition`) that changed the document, whatever the number of shapes it moved, resized or carried and whatever corrections the non-overlap rule made on the way. Undo SHALL restore the exact positions and sizes of every shape the command changed, and redo SHALL restore them exactly, without applying the non-overlap rule again. A command that changes nothing SHALL add no step and SHALL NOT clear the redo stack. A command SHALL NOT change the selection, and showing the palette or pressing a button of it SHALL NOT be an undo step of its own.

#### Scenario: Undo of same width gives the widths back
- **WHEN** the user selects a 100 wide bar and a 200 wide bar and presses "Same width", then presses undo once
- **THEN** the second bar is 200 wide again, and one redo makes it 100 wide

#### Scenario: Undo of same height gives the heights back
- **WHEN** the user selects a 44 high bar and a 200 high bar and presses "Same height", then presses undo once
- **THEN** the second bar is 200 high again, and one redo makes it 44 high

#### Scenario: Undo of align left restores the positions
- **WHEN** the user presses "Align left" on a selection and presses undo once
- **THEN** every shape the command moved is back at its former position, and one redo aligns them again

#### Scenario: Undo of align center restores the positions
- **WHEN** the user presses "Align center" on a selection and presses undo once
- **THEN** every shape the command moved is back at its former position, and one redo aligns them again

#### Scenario: Undo of align right restores the positions
- **WHEN** the user presses "Align right" on a selection and presses undo once
- **THEN** every shape the command moved is back at its former position, and one redo aligns them again

#### Scenario: Undo of align top restores the positions
- **WHEN** the user presses "Align top" on a selection and presses undo once
- **THEN** every shape the command moved is back at its former position, and one redo aligns them again

#### Scenario: Undo of align middle restores the positions
- **WHEN** the user presses "Align middle" on a selection and presses undo once
- **THEN** every shape the command moved is back at its former position, and one redo aligns them again

#### Scenario: Undo of align bottom restores the positions
- **WHEN** the user presses "Align bottom" on a selection and presses undo once
- **THEN** every shape the command moved is back at its former position, and one redo aligns them again

#### Scenario: Undo restores the members carried by a Base
- **WHEN** the user aligns a Base that holds a Crew bar and presses undo once
- **THEN** the Base and the Crew bar are at their former positions, and one redo puts both of them back

#### Scenario: A command that changes nothing adds no step
- **WHEN** the user drags a bar, then selects two bars already aligned left, presses "Align left", and presses undo once
- **THEN** the dragged bar is back at its position from before the drag

#### Scenario: A command that changes nothing keeps the redo stack
- **WHEN** the user aligns a selection, undoes it, presses a command that changes nothing, and presses redo
- **THEN** the alignment is done again
