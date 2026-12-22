## ADDED Requirements

### Requirement: Editing the path of a connector is one undo step per gesture

The system SHALL record one undo step for each completed insertion of a knot, removal of a knot, drag of a knot or of a control handle, and Reset path, and SHALL give back the former route and manual path on undo. A drag canceled with Escape and a press without a move SHALL record no step. Choosing another path SHALL be one step whose undo gives back the former route and manual path.

#### Scenario: Inserting a knot is one undo step
- **WHEN** the user Alt-clicks the line of a selected automatic curve connector, presses undo, then redo
- **THEN** the undo gives back the automatic curve with no knot, and the redo gives back the knot and the same route as after the click

#### Scenario: Removing a knot is one undo step
- **WHEN** the user Alt Shift clicks the knot of a selected edited curve and presses undo
- **THEN** the knot and its two control handles are back where they were

#### Scenario: Dragging a knot is one undo step
- **WHEN** the user drags the knot of a selected edited curve 100 pixels to the right, releases and presses undo
- **THEN** the knot and the route are back where they were before the press, after one undo

#### Scenario: Dragging a control handle is one undo step
- **WHEN** the user drags a control handle of a selected automatic curve 60 pixels down, releases and presses undo
- **THEN** the connector is the automatic curve again and holds no manual path

#### Scenario: Reset path is one undo step
- **WHEN** the user presses Reset path on a selected edited curve and presses undo
- **THEN** the manual path and its knot are back

#### Scenario: Undoing a path choice gives the manual path back
- **WHEN** the user chooses the straight entry of the path palette for a selected edited curve and presses undo
- **THEN** the connector holds the route `curve` and its former manual path, knot included

#### Scenario: A canceled knot drag records no step
- **WHEN** the user drags the knot of a selected edited curve, presses Escape before releasing, releases and presses undo
- **THEN** the undo gives back the state before the knot was inserted, not a state of the canceled drag
