## ADDED Requirements

### Requirement: A connector is grouped like any shape

The system SHALL let the user group, ungroup, select, move, copy and delete a connector (see `connectors`) with the rules of this capability, as any shape: a connector MAY be grouped with other connectors, with free elements and with unFIX elements; a click on its line selects its whole group; grouping SHALL NOT change its ends, its route or its place in the paint order. A group moved by a drag SHALL move the free ends of its connectors with it, as a move of a connector does (see "Moving a connector moves its free ends only" in `connectors`), and SHALL keep each attached end on its anchor: an end attached to a shape of the group follows that shape, and an end attached to a shape outside the group stays on that shape, the route being computed again. The move SHALL be one undo step.

#### Scenario: A connector grouped with its elements moves with them
- **WHEN** two rectangles and the connector that joins them form a group, the magnet is off, and the user drags one rectangle 80 pixels to the right at 100 % zoom
- **THEN** both rectangles and every point of the route have moved 80 document units to the right, both ends are still attached, and one undo puts the three back

#### Scenario: A click on a grouped connector selects its group
- **WHEN** a connector and a Crew bar form a group and the user clicks the line of the connector
- **THEN** the connector and the Crew bar are the selected shapes

#### Scenario: An end attached outside the group stays on its element
- **WHEN** a rectangle A and the connector from A to a rectangle B form a group, B is not in it, and the user drags A 100 pixels down with the magnet off
- **THEN** the connector still starts on the anchor of A and still ends on the anchor of B, which has not moved
