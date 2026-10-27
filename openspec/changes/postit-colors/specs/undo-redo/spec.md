# Spec Delta

## ADDED Requirements

### Requirement: Changing the color of a Post-it is one undo step

The system SHALL record one undo step for each change of the color of a Post-it made with the Color
sub-menu of its toolbar (see `post-it`). Undo SHALL give the Post-it the color it had before the
gesture, or none when it had none, and redo SHALL give it the one it had after it, without changing
its id, position, size, angle, text, font, text color, parent or place in the paint order, and
without moving or resizing any shape. Pressing the swatch of the color the Post-it already shows,
which is Yellow for a Post-it in the default, SHALL add no step and SHALL NOT clear the redo stack.
Showing the toolbar, opening the color palette, and closing it with Escape or with a press outside
it SHALL NOT be steps.

#### Scenario: Undo gives back the previous color
- **WHEN** the user gives a Post-it the Pink color and presses undo once
- **THEN** the Post-it is drawn in the default yellow of its kind again and the document holds no color for it

#### Scenario: Redo gives back the new color
- **WHEN** the user gives a Post-it the Green color, undoes it, and presses redo
- **THEN** the Post-it is drawn green again and holds the color

#### Scenario: The current color is no step
- **WHEN** the user creates a Post-it, leaves the edit mode, opens its color palette, presses Yellow, and presses undo once
- **THEN** the Post-it is gone: the undo reverted the creation, not a second step for the color

#### Scenario: A color and a text style are separate steps
- **WHEN** the user gives a Post-it the Green color, then the font Caveat, and presses undo twice
- **THEN** the first undo gives the system font back and the second gives the previous color back

#### Scenario: Undo of a color moves nothing
- **WHEN** a Post-it lies at a known place with a text and the user gives it the Blue color, then presses undo once
- **THEN** the Post-it is drawn in the default yellow again, at the same place, with the same size and the same text, and no other shape moved
