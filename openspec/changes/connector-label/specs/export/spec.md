## ADDED Requirements

### Requirement: The label of a connector is exported with its cut

The system SHALL export the label of every connector of the exported page (see "The label of a connector sits on its line" in `connectors`) in an SVG file and in a PNG file as the board draws it, through the one drawing path of the board (see "The file holds the whole drawing and nothing else"), with the same technique as the text of every other shape: its letters as text and not as a path or a picture (see "The SVG file is self-contained"), in its font, its size, its formatting and its text color, horizontal, in its field centred on the point of the label, at its place in the paint order with its connector. The cut of the line behind the label (see "The line of a connector is cut behind its label" in `connectors`) SHALL be in the file: the line and the arrowheads SHALL NOT be drawn in the box of the field grown by 4 document units on each side, and what lies behind the connector — the background, the grid or the shapes behind — SHALL show through there; the cut SHALL be described in the file itself, with no reference outside it, and SHALL NOT be a filled rectangle drawn over the line. The box of the export SHALL hold the field of every label, even where it lies outside every other shape. A connector with no label SHALL be exported whole, with no cut. A bundled font a label holds SHALL be embedded as every other used font (see "The bundled fonts used are embedded").

#### Scenario: The label is in the SVG as text
- **WHEN** rectangles A at (100, 100) and B at (400, 100), both 160 by 100, are joined by a connector from the right anchor of A to the left anchor of B that carries the label "Yes", and the user exports an SVG
- **THEN** the file holds the characters "Yes" as text in the drawn group of the connector, in a field centred on (330, 150), drawn `#000000` at the font size 14

#### Scenario: The cut is in the SVG
- **WHEN** the same connector carrying the label "Yes" is exported as an SVG
- **THEN** the line and the open arrow of the connector in the file are drawn through a cut defined in the same file, whose hole is the box of the field of the label grown by 4 document units on each side, and the drawn group of the connector holds no filled rectangle over its line

#### Scenario: The PNG shows the label and the cut
- **WHEN** a straight connector with two free ends at (100, 100) and (300, 100) carries the label "Yes" on an empty board with the shadows switch off, and the user exports a PNG at x2 with the Background on
- **THEN** in the decoded image the pixel on the line 2 document units to the left of the field of the label is `#f2f2f2`, the pixel on the line 20 document units to the left of the field is dark, and the field holds dark pixels of the letters

#### Scenario: The view box holds the label
- **WHEN** with the shadows switch off a page holds only a straight connector with two free ends at (100, 100) and (300, 100) that carries a label of three lines, and the user exports an SVG
- **THEN** the view box reaches 32 units above the top edge of the field of the label and 32 units below its bottom edge

#### Scenario: A connector with no label is exported whole
- **WHEN** a page holds a connector that carries no label and the user exports an SVG
- **THEN** the line of the connector in the file is drawn with no cut
