## ADDED Requirements

### Requirement: Editing a right-angle route is one undo step per gesture

The system SHALL record one undo step for each completed insertion of a point, removal of a point, drag of a point, drag of a segment and Reset path on a right-angle connector, and SHALL give back the former route and `waypoints` on undo (none when the connector had its automatic route). A drag canceled with Escape and a press without a move SHALL record no step. Choosing another path SHALL be one step whose undo gives back the route `elbow` and the former `waypoints`.

#### Scenario: Inserting a point on a right-angle route is one undo step
- **WHEN** the user Alt-clicks the line of a selected right-angle connector that holds its automatic route, presses undo, then redo
- **THEN** the undo gives back the automatic route with no `waypoints`, and the redo gives back the inserted point and the same route as after the click

#### Scenario: Removing a point of a right-angle route is one undo step
- **WHEN** the user Alt Shift clicks an inserted point of a selected right-angle connector and presses undo
- **THEN** the point is back where it was and the route is the same as before the click

#### Scenario: Dragging a segment is one undo step
- **WHEN** the user drags the middle segment handle of a selected right-angle connector that holds its automatic route 40 pixels to the right, releases and presses undo
- **THEN** the connector holds its automatic route again and no `waypoints`, after one undo

#### Scenario: Dragging an elbow is one undo step
- **WHEN** the user drags an elbow of a selected right-angle connector 30 pixels down, releases, presses undo and then redo
- **THEN** the undo gives back the route before the press and the redo the route after the release

#### Scenario: Reset path of a right-angle route is one undo step
- **WHEN** the user presses Reset path on a selected right-angle connector that holds a manual route and presses undo
- **THEN** the manual route and its points are back

#### Scenario: Undoing a path choice gives the right-angle route back
- **WHEN** the user chooses the curve entry of the path palette for a selected right-angle connector that holds a manual route and presses undo
- **THEN** the connector holds the route `elbow` and its former `waypoints`

#### Scenario: A canceled segment drag records no step
- **WHEN** the user inserts a point on a selected right-angle connector, drags a segment handle, presses Escape before releasing, releases and presses undo
- **THEN** the undo gives back the state before the point was inserted, not a state of the canceled drag
