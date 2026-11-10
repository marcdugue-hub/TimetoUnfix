## ADDED Requirements

### Requirement: The connection handles turn with the element

The system SHALL draw the connection handles of a selected turned shape (see "A selected element shows four connection handles" in `connectors`) outside its turned anchors, each 14 screen pixels from its anchor along the outward direction of the anchor turned by the angle of the shape, so that they turn with it; a connector drawn from one of them SHALL start attached at the turned anchor. The rotation handle SHALL keep its place and its meaning: a press on it SHALL turn the shape and SHALL draw no connector, and it SHALL win over a connection handle where the two overlap. No connection handle SHALL be drawn while the shape is turned by its rotation handle; they SHALL be drawn again, at their turned places, after the release.

#### Scenario: The connection handles of a turned element turn with it
- **WHEN** a rectangle of 160 by 100 at (100, 100) carries the angle 90 and is the only selected shape at 100 % zoom
- **THEN** the connection handles of its top, right, bottom and left anchors are centred at (244, 150), (180, 244), (116, 150) and (180, 56)

#### Scenario: A connector drawn from a turned element starts on its turned anchor
- **WHEN** the same turned rectangle is selected and the user draws from the connection handle of its top anchor to (600, 150), away from every shape, and releases
- **THEN** the connector starts attached to the top anchor of the rectangle, at (230, 150), and its route is (230, 150), (600, 150)

#### Scenario: A press on the rotation handle still turns
- **WHEN** a 200 by 200 Post-it is the only selected shape and the user drags its rotation handle to a point 30 degrees clockwise around its centre and releases
- **THEN** the Post-it carries the angle 30 and the document holds no connector

#### Scenario: The rotation handle wins over a connection handle
- **WHEN** a Post-it of 60 by 60 is the only selected shape at 10 % zoom, and the user presses the point halfway between its rotation handle and the connection handle of its left anchor and drags the pointer around its centre
- **THEN** the Post-it turns and the document holds no connector

#### Scenario: The connection handles hide while the element turns
- **WHEN** the user drags the rotation handle of a selected rectangle without releasing, then releases
- **THEN** no connection handle is drawn during the turn, and after the release the four handles are drawn outside the turned anchors
