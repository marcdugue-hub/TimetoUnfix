## ADDED Requirements

### Requirement: An edited right-angle route is exported as drawn

The system SHALL export a right-angle connector that holds a manual route in an SVG file and in a PNG file as the board draws it, through the one drawing path of the board (see "The connectors are in the file"): one straight segment between each pair of consecutive points of its route, its arrowheads along its first and last segments, its label at its fraction, and a view box that holds the whole route. No point handle, segment handle or path reminder SHALL be exported.

#### Scenario: The SVG draws the points of an edited right-angle route
- **WHEN** rectangles A at (100, 100) and B at (400, 300), both 160 by 100, are joined by a right-angle connector from the right anchor of A to the left anchor of B that holds the manual route (260, 150), (370, 150), (370, 350), (400, 350), and the user exports an SVG
- **THEN** the line of the connector in the file passes through (260, 150), (370, 150), (370, 350) and (400, 350), in the coordinates of the document

#### Scenario: A selected edited right-angle route is exported without its handles
- **WHEN** the same connector is selected, shows its point and segment handles, and the user exports an SVG
- **THEN** the file holds the line of the connector and no point handle and no segment handle

#### Scenario: The view box holds an edited right-angle route
- **WHEN** with the shadows switch off a page holds only a right-angle connector with free ends at (300, 300) and (500, 300) that holds the manual route (300, 300), (300, 200), (500, 200), (500, 300), and the user exports an SVG
- **THEN** the view box reaches at least from y 200 less half the stroke width to y 300 plus half the stroke width
