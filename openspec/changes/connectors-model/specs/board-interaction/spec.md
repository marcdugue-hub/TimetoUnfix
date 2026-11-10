## ADDED Requirements

### Requirement: A connector is selected by its line or by both of its ends

The system SHALL hit a connector (see `connectors`) on its line and not on its box: a point is on the line when its distance to the line as drawn (through the points of its route) is at most 4 screen pixels, or half the stroke width of the connector on the screen when that is larger, so that the band that takes a click is about 8 screen pixels wide at every zoom. A click on the band SHALL select the connector by the rules of "Selecting shapes with a click" (alone, added with Shift, as its group), following the paint order from front to back as for any shape; a click elsewhere in the box of the connector SHALL go to what lies behind. A press on the band that becomes a drag SHALL move the connector (see "Moving a connector moves its free ends only" in `connectors`). A rectangle (see "Selecting with a rectangle") and a lasso (see "Selecting with a lasso from anywhere") SHALL take a connector when **both** of its ends, the points where its route starts and ends, are inside the region, and SHALL NOT take it otherwise, even when the region crosses its line: for a connector this rule replaces the rule that a shape is taken when the region touches any part of it. Every other rule of the rectangle and of the lasso — live selection, Shift, groups, the order of the units — SHALL apply to a connector unchanged. Select all SHALL select the connectors of the page with every other shape.

#### Scenario: A click on the line selects the connector
- **WHEN** at 100 % zoom a connector runs from (300, 300) to (500, 300) and the user clicks the point (400, 303)
- **THEN** the connector is the only selected shape

#### Scenario: A click beside the band takes nothing
- **WHEN** at 100 % zoom the same connector lies on an empty board and the user clicks the point (400, 307)
- **THEN** no shape is selected

#### Scenario: The band does not follow the zoom
- **WHEN** at 200 % zoom the same connector lies on an empty board and the user clicks 3 screen pixels below its line, then 7 screen pixels below it
- **THEN** the first click selects the connector and the second clears the selection

#### Scenario: A click inside the box of a connector away from its line reaches the shape behind
- **WHEN** an elbow connector runs (260, 150), (330, 150), (330, 350), (400, 350) over a Post-it at (200, 250) of 100 by 100, and the user clicks the point (280, 300), inside the box of the route and 50 units from its line
- **THEN** the Post-it is the only selected shape

#### Scenario: A rectangle that holds both ends takes the connector
- **WHEN** a connector runs from (300, 300) to (500, 400) and the user drags a rectangle from (280, 280) to (520, 420) on the background
- **THEN** the connector is selected

#### Scenario: A rectangle that holds one end does not take the connector
- **WHEN** a connector runs from (300, 300) to (500, 400) and the user drags a rectangle from (280, 280) to (450, 420), which crosses its line and holds its start only
- **THEN** the connector is not selected

#### Scenario: A lasso that holds both ends takes the connector
- **WHEN** a connector runs from (300, 300) to (500, 400) and the user holds Control and draws a loop around both of its ends
- **THEN** the connector is selected

#### Scenario: Shift-click adds a connector to the selection
- **WHEN** a Crew bar is selected and the user Shift-clicks the line of a connector
- **THEN** the Crew bar and the connector are selected, in that order
