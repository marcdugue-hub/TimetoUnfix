# Spec Delta

## ADDED Requirements

### Requirement: Changing the type or the fill of a Base is one undo step

The system SHALL record one undo step for each change of the type of a Base and one for each change of its fill, made with the toolbar of the selected Base (see `base-toolbar`). Undo SHALL restore the type, or the fill, that the Base had before the gesture, and redo SHALL restore the one it had after it, without changing the id, the position, the size, the label, the parent, the members or the place in the paint order of the Base, and without moving any shape. A change of type and a change of fill SHALL be two steps. Pressing the button of the type the Base already has, or of the fill it already has, SHALL add no step and SHALL NOT clear the redo stack. Selecting a Base, showing its toolbar and the state of its buttons SHALL NOT be undo steps.

#### Scenario: Undo gives back the previous type
- **WHEN** the user changes a Fully Integrated Base to a Loosely Aligned Base and presses undo once
- **THEN** the Base is a Fully Integrated Base again, with the same id, position, size and label

#### Scenario: Redo gives back the new type
- **WHEN** the user changes the type of a Base to Strongly Aligned, undoes, and redoes
- **THEN** the Base is a Strongly Aligned Base again

#### Scenario: Undo gives back the previous fill
- **WHEN** the user gives a Base the fill `#bfbfbf` and presses undo once
- **THEN** the Base has no fill and nothing is drawn inside its outline

#### Scenario: Redo gives back the new fill
- **WHEN** the user gives a Base the fill `#bfbfbf`, undoes, and redoes
- **THEN** the Base is filled with `#bfbfbf` again

#### Scenario: A type change and a fill change are two steps
- **WHEN** the user changes the type of a Base, then gives it a fill, and presses undo twice
- **THEN** the first undo removes the fill and the second gives back the first type

#### Scenario: Undo of a type change keeps the members and the place in the paint order
- **WHEN** a Base holding a Governance Crew is changed to another type and the user presses undo once
- **THEN** the Base has its first type again, the Crew is still its member at the same place, and the Base is still before it in the paint order

#### Scenario: The current type is no step
- **WHEN** the user creates a Base, presses the button of its current type, and presses undo once
- **THEN** the Base is gone: the undo reverted the creation, not a second step

#### Scenario: The current fill is no step
- **WHEN** the user creates a Base, presses the "No fill" button, and presses undo once
- **THEN** the Base is gone: the undo reverted the creation, not a second step

#### Scenario: Selecting a Base and its toolbar are not steps
- **WHEN** the user creates a Base, selects it, presses a type button and a fill button, clicks the empty canvas, and presses undo twice
- **THEN** the first undo removes the fill, the second gives back the first type, and the click and the toolbar were not steps

#### Scenario: A no-step type press keeps the redo stack
- **WHEN** the user changes the type of a Base, undoes it, presses the button of the type the Base now has, and presses redo
- **THEN** the type change is done again
