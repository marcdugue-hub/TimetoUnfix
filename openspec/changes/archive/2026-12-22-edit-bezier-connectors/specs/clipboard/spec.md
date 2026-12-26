## ADDED Requirements

### Requirement: A copied connector keeps its edited path

The system SHALL give the copy of a connector that holds a manual path the same path, moved with the copy, whether the copy is made by the duplicate shortcut, by copy and paste, or by an Alt drag that starts on another shape (see "Alt and a drag duplicate a shape" in `board-interaction`). The text of the clipboard SHALL hold the path, and the original SHALL NOT change.

#### Scenario: A duplicate keeps the edited curve
- **WHEN** a curve connector with free ends at (300, 300) and (500, 300) holds the knot (400, 200), is the only selected shape, and the user presses the duplicate shortcut
- **THEN** a new connector exists whose route is the route of the original moved 24 document units to the right and 24 down, knot included, and the original is unchanged

#### Scenario: Copy and paste keep the edited curve
- **WHEN** two rectangles and the edited curve that joins them are selected, the user copies them and pastes
- **THEN** the pasted connector joins the two pasted rectangles and holds a knot at the place of the original knot moved by the offset of the paste

#### Scenario: An Alt drag on another shape keeps the edited curve
- **WHEN** two rectangles and the edited curve that joins them, holding one knot, are selected, and the user holds Alt, presses one of the rectangles and drags 200 pixels to the right at 100 % zoom with the magnet off
- **THEN** the new connector joins the two new rectangles and its route is the route of the original moved 200 document units to the right, knot included, and the original is unchanged
