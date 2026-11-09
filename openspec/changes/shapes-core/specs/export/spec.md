## ADDED Requirements

### Requirement: The free shapes are in the file

The system SHALL draw the free shapes of `shapes` — the ovals, the rectangles, the diamonds and the triangles of the exported page — in an SVG file and in a PNG file as the board draws them, through the one drawing path of the board (see "The file holds the whole drawing and nothing else"): the figure of each with its stroke color, its fill color, its stroke width, its dash style and, for a rectangle, its corner radius, its label in its font, its color and its vertical alignment, turned by its angle about its centre, with its shadow while the shadows switch is on (see "Every shadow of the board is in the file"), in the paint order of the board, in front of every unFIX element. The box of the export SHALL hold the box of every free shape (its turned box for a turned shape, see `rotation`). A free shape is not a symbol of the diagram: the exported legend SHALL list none (see `legend`).

#### Scenario: The four free shapes are in the SVG
- **WHEN** the document holds an oval, a rectangle, a diamond and a triangle with the shadows switch off, and the user exports an SVG
- **THEN** the file draws an ellipse, a rectangle, a four-point polygon and a three-point polygon, each with the stroke `#000000` and the fill `#ffffff`, in the order of the board, and the view box is the box of the four shapes plus 32 units on each side

#### Scenario: The label of a free shape is exported as text
- **WHEN** a diamond holds "Go" and the user exports an SVG
- **THEN** the file holds the characters "Go" as text of the diamond, centred in it as on the board

#### Scenario: The style of a free shape is exported
- **WHEN** a rectangle holds the stroke `#0470a5`, the dash `dashed` and the radius 12 read from a file, and the user exports an SVG
- **THEN** the rectangle of the file has the stroke `#0470a5`, a dash pattern and the corner radius 12

#### Scenario: The PNG shows a free shape
- **WHEN** the document holds one rectangle of 160 by 100 on an empty board with the shadows switch off, and the user exports a PNG at x1 with the Background on
- **THEN** in the decoded image the pixel at the centre of the rectangle is `#ffffff`, the pixel on its left edge is dark, and the pixel at the top left corner of the image is `#f2f2f2`

#### Scenario: A turned triangle is exported turned
- **WHEN** a triangle carries the angle 90 and the user exports an SVG
- **THEN** the triangle is drawn in a group that carries the rotation of 90 degrees, and the four corners of its turned box are inside the view box with at least 32 units to spare
