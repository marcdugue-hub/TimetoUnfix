## MODIFIED Requirements

### Requirement: The connectors are in the file

The system SHALL draw the connectors of the exported page (see `connectors`) in an SVG file and in a PNG file as the board draws them, through the one drawing path of the board (see "The file holds the whole drawing and nothing else"): the line of each along its route (straight segments, or the cubic curve of a curve route), in its stroke color, its stroke width in document units and its dash style, with no fill, with the arrowheads it holds or the default ones (see "Each end of a connector takes an arrowhead" in `connectors`), in its place in the paint order of the board, in front of every unFIX element. A connector SHALL cast no shadow in the file, the shadows switch being on or off (see `shape-shadows`). The box of the export SHALL hold the whole route of every connector, the half of its stroke width and its arrowheads included, even where the route passes outside every other shape. The end handles of a selected connector SHALL NOT be exported.

#### Scenario: A connector is in the SVG at its stack position
- **WHEN** a page holds two Crew bars joined by a connector and a Post-it created after the connector, and the user exports an SVG
- **THEN** the file draws the line of the connector through the points of its route, with the stroke `#000000` and the width 2, and the open arrow at its end, after the two Crew bars and before the Post-it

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

## ADDED Requirements

### Requirement: Every style of a connector is exported as drawn

The system SHALL export every style of a connector that the connector style bar of `connectors` sets, in an SVG file and in a PNG file, as the board draws it, through the one drawing path of the board (see "The file holds the whole drawing and nothing else" and "The connectors are in the file"): the line color, the dash pattern of the dashed and the dotted styles from the one constant of the stroke styles, with the round line ends of the dotted style, each arrowhead at its end with its shape, its direction and its size in multiples of the line width, filled or stroked in the line color and never dashed, and the route, the curve route being exported as the same cubic curve the board draws. Every length of a connector SHALL be in document units of the exported drawing, so that it is multiplied by the scale of a PNG like every other length, and SHALL NOT depend on the zoom of the board at the time of the export. The box of the export SHALL hold every arrowhead and the whole curve of a curve route, not only its ends.

#### Scenario: The line color and the dash of a connector are exported
- **WHEN** a page holds a connector with the line color Red and the dashed style, and the user exports an SVG
- **THEN** the line of the connector in the file has the stroke `#bf3a39` and the dash pattern `20 12`, and its open arrow has the stroke `#bf3a39` and no dash pattern

#### Scenario: The arrowheads of a connector are exported
- **WHEN** rectangles A at (100, 100) and B at (400, 100), both 160 by 100, are joined by a connector from the right anchor of A to the left anchor of B, with a filled triangle at its start and a filled diamond at its end, and the user exports an SVG
- **THEN** the file draws a filled triangle with the vertices (260, 150), (270, 145) and (270, 155) and a filled diamond with the vertices (400, 150), (394, 145), (388, 150) and (394, 155), both filled `#000000`, in the coordinates of the document

#### Scenario: Each head is exported at each end
- **WHEN** the user gives a connector in turn each of the five heads at its start and at its end, and exports an SVG after each choice
- **THEN** each file draws at that end the head chosen, an open arrow as two strokes with no fill, a triangle, a circle and a diamond filled, and nothing for none

#### Scenario: Each path is exported
- **WHEN** rectangles A at (100, 100) and B at (380, 260), both 160 by 100, are joined by a connector from the right anchor of A to the left anchor of B, and the user exports an SVG with the right angle, then the straight, then the curve path
- **THEN** the line of the first file passes through (260, 150), (320, 150), (320, 310), (380, 310), the second is the segment from (260, 150) to (380, 310), and the third is one cubic curve from (260, 150) to (380, 310) with the control points (360, 150) and (280, 310)

#### Scenario: The PNG shows an arrowhead
- **WHEN** a page holds a connector with two free ends at (100, 100) and (300, 100) with a filled triangle at its end, on an empty board with the shadows switch off, and the user exports a PNG at x2 with the Background on
- **THEN** in the decoded image the pixel at the document point (292, 103), inside the triangle and off the line, is dark, and the pixel at (292, 110) is `#f2f2f2`

#### Scenario: The view box holds the curve and the heads
- **WHEN** with the shadows switch off a page holds rectangles A at (100, 100) and B at (100, 300), both 160 by 100, joined by a curve connector from the right anchor of A to the right anchor of B, and the user exports an SVG
- **THEN** the view box reaches at least 32 units to the right of x 335, the farthest point of the curve
