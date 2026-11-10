## ADDED Requirements

### Requirement: The connectors are in the file

The system SHALL draw the connectors of the exported page (see `connectors`) in an SVG file and in a PNG file as the board draws them, through the one drawing path of the board (see "The file holds the whole drawing and nothing else"): the line of each through the points of its route, in its stroke color, its stroke width in document units and its dash style, with no fill and no arrowhead, in its place in the paint order of the board, in front of every unFIX element. A connector SHALL cast no shadow in the file, the shadows switch being on or off (see `shape-shadows`). The box of the export SHALL hold the whole route of every connector, the half of its stroke width included, even where the route passes outside every other shape. The end handles of a selected connector SHALL NOT be exported.

#### Scenario: A connector is in the SVG at its stack position
- **WHEN** a page holds two Crew bars joined by a connector and a Post-it created after the connector, and the user exports an SVG
- **THEN** the file draws the line of the connector through the points of its route, with the stroke `#000000` and the width 2, after the two Crew bars and before the Post-it

#### Scenario: A connector casts no shadow in the file
- **WHEN** the shadows switch is on, a page holds two rectangles joined by a connector, and the user exports an SVG
- **THEN** the drawn group of each rectangle holds a body that refers to the shadow filter, and the drawn group of the connector refers to no filter

#### Scenario: The view box holds the route of a connector
- **WHEN** with the shadows switch off a page holds rectangles A at (100, 100) and B at (400, 300), both 160 by 100, joined by an elbow connector from the right anchor of A to the right anchor of B, and the user exports an SVG
- **THEN** the view box reaches at least 32 units to the right of the point (581, 350), the outer edge of the line at the right of the U

#### Scenario: The PNG shows a connector
- **WHEN** a page holds a connector with two free ends at (100, 100) and (300, 100) on an empty board with the shadows switch off, and the user exports a PNG at x2 with the Background on
- **THEN** in the decoded image the pixel at the middle of the line is dark and the pixel 10 document units above it is `#f2f2f2`

#### Scenario: A selected connector is exported without its handles
- **WHEN** a connector is selected and the user exports an SVG
- **THEN** the file holds the line of the connector and no handle
