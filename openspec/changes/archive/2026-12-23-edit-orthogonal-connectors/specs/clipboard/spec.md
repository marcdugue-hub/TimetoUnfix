## ADDED Requirements

### Requirement: A copied connector keeps its edited right-angle route

The system SHALL give the copy of a right-angle connector that holds a manual route the same route, moved with the copy, whether the copy is made by the duplicate shortcut, by copy and paste, or by an Alt drag that starts on another shape (see "Alt and a drag duplicate a shape" in `board-interaction`). The text of the clipboard SHALL hold the `waypoints`, and the original SHALL NOT change.

#### Scenario: A duplicate keeps the edited right-angle route
- **WHEN** a right-angle connector with free ends at (300, 300) and (500, 300) holds the manual route (300, 300), (300, 200), (500, 200), (500, 300), is the only selected shape, and the user presses the duplicate shortcut
- **THEN** a new connector exists whose route is the route of the original moved 24 document units to the right and 24 down, and the original is unchanged

#### Scenario: Copy and paste keep the edited right-angle route
- **WHEN** two rectangles and the edited right-angle connector that joins them, holding one inserted point, are selected, the user copies them and pastes
- **THEN** the pasted connector joins the two pasted rectangles and holds a point at the place of the original inserted point moved by the offset of the paste

#### Scenario: An Alt drag on another shape keeps the edited right-angle route
- **WHEN** two rectangles and the edited right-angle connector that joins them, holding one inserted point, are selected, and the user holds Alt, presses one of the rectangles and drags 200 pixels to the right at 100 % zoom with the magnet off
- **THEN** the new connector joins the two new rectangles and its route is the route of the original moved 200 document units to the right, and the original is unchanged
