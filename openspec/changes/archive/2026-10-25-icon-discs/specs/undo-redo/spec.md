# Spec Delta

## ADDED Requirements

### Requirement: Changing the disc color is one undo step

The system SHALL record one undo step for each change of the disc color of a shape made with a toolbar (see `shape-toolbar` and `base-toolbar`), whether it sets a color or removes it by choosing White. Undo SHALL restore the disc color the shape had before the gesture, or the absence of a color, and redo SHALL restore the one it had after it, without changing the id, the kind, the fill, the position, the size, the label, the parent, the members or the place in the paint order of the shape, and without moving any shape. Pressing the swatch of the color the shape already has, White included, SHALL add no step and SHALL NOT clear the redo stack. Selecting a shape, showing its toolbar and opening or closing the grid of disc colors SHALL NOT be undo steps. A change of the disc color and a change of the fill of a Base SHALL be two steps.

#### Scenario: Undo gives back the previous disc color
- **WHEN** the user gives a Turf the disc color Plum and presses undo once
- **THEN** the disc is white again and the document holds no disc color for the Turf

#### Scenario: Redo gives back the new disc color
- **WHEN** the user gives a Turf the disc color Plum, undoes, and redoes
- **THEN** the disc is drawn `#7a487c` again

#### Scenario: Undo of White gives the color back
- **WHEN** a shape with the disc color Plum receives the color White and the user presses undo once
- **THEN** the disc is plum again, and one redo makes it white

#### Scenario: The current disc color is no step
- **WHEN** the user creates a Crew bar, gives it the disc color Plum, presses the Plum swatch again, and presses undo once
- **THEN** the disc is white: the undo reverted the choice of Plum, not a second step

#### Scenario: A disc color and a fill are two steps
- **WHEN** the user gives a Base the disc color Plum, then the fill `#bfbfbf`, and presses undo twice
- **THEN** the first undo removes the fill and the second gives the white disc back

#### Scenario: Selecting a shape and the palette are not steps
- **WHEN** the user creates a Turf, selects it, opens the grid of disc colors, closes it with Escape, and presses undo once
- **THEN** the Turf is gone: the selection and the grid were not steps

#### Scenario: A no-step color press keeps the redo stack
- **WHEN** the user gives a Turf the disc color Plum, undoes it, presses the White swatch, and presses redo
- **THEN** the disc is plum again

#### Scenario: Undo of a disc color keeps the members and the place in the paint order
- **WHEN** a Base holding a Governance Crew receives the disc color Black and the user presses undo once
- **THEN** the disc is white again, the Crew is still its member at the same place and is still in front of the Base in the paint order
