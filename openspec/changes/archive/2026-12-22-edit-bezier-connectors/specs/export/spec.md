## ADDED Requirements

### Requirement: An edited curve is exported as drawn

The system SHALL export a connector that holds a manual path in an SVG file and in a PNG file as the board draws it, through the one drawing path of the board (see "The connectors are in the file"): one cubic segment per pair of consecutive knots, its arrowheads along the tangents at its ends, its label at its fraction, and a view box that holds the whole curve. No knot, control handle, arm or path reminder SHALL be exported.

#### Scenario: The SVG draws the segments of an edited curve
- **WHEN** rectangles A at (100, 100) and B at (380, 260), both 160 by 100, are joined by a curve connector from the right anchor of A to the left anchor of B that holds the knot (320, 230) with the handles (315, 190) and (325, 270) and the end handles (310, 150) and (330, 310), and the user exports an SVG
- **THEN** the line of the connector in the file is two cubic curves, from (260, 150) through (310, 150) and (315, 190) to (320, 230), then through (325, 270) and (330, 310) to (380, 310), in the coordinates of the document

#### Scenario: A selected edited curve is exported without its handles
- **WHEN** the same connector is selected, shows its knot and its control handles, and the user exports an SVG
- **THEN** the file holds the line of the connector and no knot, no control handle and no arm

#### Scenario: The view box holds an edited curve
- **WHEN** with the shadows switch off a page holds only a curve connector with free ends at (300, 300) and (500, 300) holding the knot (400, 200) with the handles (375, 200) and (425, 200), and the user exports an SVG
- **THEN** the view box reaches at least from y 200 less half the stroke width to y 300 plus half the stroke width
