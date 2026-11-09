## ADDED Requirements

### Requirement: Every style of a free shape is exported as drawn

The system SHALL export every style of a free shape that the shape style bar of `shapes` sets, in an SVG file and in a PNG file, as the board draws it, through the one drawing path of the board (see "The file holds the whole drawing and nothing else" and "The free shapes are in the file"): the stroke color, the fill color or no fill, the stroke width in document units, the dash pattern of the dashed and the dotted styles from the one constant of the stroke styles, with the round line ends of the dotted style, and the corner radius of a rectangle capped at half of its smaller side. The stroke width and the dash pattern SHALL be document units of the exported drawing, so that they are multiplied by the scale of a PNG like every other length, and SHALL NOT depend on the zoom of the board at the time of the export. A free shape with no fill SHALL be exported with no fill, and the pixels inside it in a PNG SHALL be those of what lies behind it (the background or the shapes behind). Its shadow SHALL be the shadow of its outline while the shadows switch is on (see "Every shadow of the board is in the file").

#### Scenario: The dash patterns are exported
- **WHEN** the document holds an oval with the dashed style and a triangle with the dotted style, both of the medium thickness, and the user exports an SVG
- **THEN** the outline of the oval has the dash pattern `30 18` and the outline of the triangle the dash pattern `3 12` with round line ends

#### Scenario: The thickness is exported in document units
- **WHEN** a rectangle holds the thick width 5, the board is at 200 % zoom, and the user exports an SVG and then a PNG at x2 with the Background on
- **THEN** the rectangle of the SVG has the stroke width 5 with no width that stays fixed on the screen, and in the PNG its left edge is about 10 pixels wide

#### Scenario: A free shape with no fill is exported transparent
- **WHEN** a rectangle of 160 by 100 with no fill lies on an empty board, the shadows switch is off, and the user exports an SVG and then a PNG at x1 with the Background on
- **THEN** the rectangle of the SVG has no fill and keeps its stroke, and in the PNG the pixel at the centre of the rectangle is `#f2f2f2` and the pixel on its left edge is dark

#### Scenario: The capped radius is exported
- **WHEN** a rectangle of 40 by 20 holds the radius 32 and the user exports an SVG
- **THEN** the rectangle of the file has the corner radius 10, half of its smaller side

#### Scenario: The fill and the stroke chosen in the bar are exported
- **WHEN** the user gives a diamond the stroke Blue `#0470a5` and the fill Light red `#ffe2df` in the shape style bar and exports an SVG
- **THEN** the diamond of the file has the stroke `#0470a5` and the fill `#ffe2df`
