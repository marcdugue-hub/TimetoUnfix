## ADDED Requirements

### Requirement: The composition commands leave the connectors aside

The system SHALL count a selected connector (see `connectors`) as a unit of the selection for showing the composition palette, and SHALL leave it aside in the eight commands: a connector SHALL never be the reference (the reference is the first selected unit that is not a connector), SHALL NOT be aligned, and SHALL NOT take the width or the height of the reference. A connector attached to a shape that a command moves or resizes SHALL follow it (see "A connector follows its elements live" in `connectors`), in the undo step of the command. A selection whose units are all connectors, or that holds a single unit besides its connectors, SHALL leave every shape where it is when a command is pressed.

#### Scenario: A connector is never the reference
- **WHEN** the user clicks the line of a connector, then Shift-clicks a Crew bar A and a Crew bar B, and presses align left
- **THEN** B has the left edge of A, A has not moved, and the connector is not the reference

#### Scenario: An aligned element takes its connector along
- **WHEN** rectangles A and B are joined by a connector, the user selects A then B with Shift and presses align top
- **THEN** B has the top edge of A, the connector ends on the moved anchor of B, and one undo gives back B and the route together

#### Scenario: Same width does not resize a connector
- **WHEN** a Crew bar A, a connector with two free ends and a Crew bar B are selected in that order and the user presses Same width
- **THEN** B has the width of A, and the two ends and the route of the connector have not changed
