## ADDED Requirements

### Requirement: The resize handles keep their place beside the connection handles

The system SHALL keep the eight resize handles of a selected resizable shape on its corners and on the middles of its edges, with their size, their hit zone and their meaning, when the shape also shows the four connection handles of `connectors` (see "A selected element shows four connection handles"): the connection handles are separate, 14 screen pixels outside the middles of the sides, and they SHALL NOT move or replace a resize handle (decision 0022). A press on a resize handle SHALL resize the shape as before and SHALL draw no connector; a press on a connection handle SHALL draw a connector and SHALL NOT resize the shape.

#### Scenario: The resize handles stay on the box beside the connection handles
- **WHEN** a rectangle of 160 by 100 at (100, 100) is the only selected shape at 100 % zoom
- **THEN** the eight resize handles are drawn on its corners and on the middles of its edges, each 8 screen pixels wide, and the four connection handles are drawn 14 screen pixels outside the middles of its sides

#### Scenario: A press on a resize handle resizes and draws nothing
- **WHEN** a rectangle of 160 by 100 at (100, 100) is the only selected shape at 100 % zoom with the magnet off, and the user drags its right resize handle 40 pixels to the right
- **THEN** the rectangle is 200 wide, its left edge has not moved, and the document holds no connector

#### Scenario: A press on a connection handle draws and does not resize
- **WHEN** the same rectangle is the only selected shape and the user drags its right connection handle 100 pixels to the right and releases
- **THEN** the document holds a connector attached to the right anchor of the rectangle, and the rectangle is still 160 by 100 at (100, 100)
