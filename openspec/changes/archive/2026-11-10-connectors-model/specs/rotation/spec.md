## ADDED Requirements

### Requirement: A connector follows a turned element

The system SHALL turn the anchors of a shape with it (see "Each end of a connector is free or attached at an anchor" in `connectors`), so that the connectors attached to a shape that the user turns follow it live, at each move of the rotation handle, in the undo step of the turn: each attached end stays on its turned anchor and the route leaves it along the horizontal or vertical direction nearest to the turned outward direction of the anchor. A connector SHALL itself never be turned: it has no rotation handle and no angle, whatever the shapes it is attached to.

#### Scenario: Turning an element turns the end of its connector
- **WHEN** rectangles A at (100, 100) and B at (400, 100), both 160 by 100, are joined by an elbow connector from the right anchor of A to the left anchor of B, and the user turns B by 90 degrees clockwise with its rotation handle and Shift, without releasing
- **THEN** the connector already ends at (480, 70), the turned left anchor of B, its last segment arrives there vertically from above, and every segment is horizontal or vertical

#### Scenario: A turn and its connector are undone together
- **WHEN** the user releases that turn, presses undo once and then redo once
- **THEN** the undo gives back the angle 0 of B and the route (260, 150), (400, 150), and the redo the angle 90 and the route that ends at (480, 70)

#### Scenario: A connector shows no rotation handle
- **WHEN** the user selects a connector
- **THEN** no rotation handle is drawn and the document gives it no angle
