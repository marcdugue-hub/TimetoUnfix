## ADDED Requirements

### Requirement: The color of the dots follows the background of the page

The system SHALL give the dots of the grid a color computed from the background color of the page they are drawn on (see "Each page has a background color" in `pages`), by one rule shared by the board and the export (see `export`), so that the dots stay visible but discreet on every background. The color SHALL be a grey (its three channels equal) whose contrast ratio with the background, in the sense of WCAG 2.1 (relative luminance), is the contrast ratio of `#c4c4c4` on `#f2f2f2`, about 1.56:1: a grey darker than the background when the relative luminance of the background is at least the luminance at which a darker and a lighter grey are equally possible (about 0.179), and a grey lighter than the background otherwise, each channel rounded to the nearest whole value. The rule SHALL give exactly `#c4c4c4` for the default background `#f2f2f2`, so that a page with the default background draws its dots as before this change. The rule SHALL depend on the background color alone: not on the zoom, the shapes or the settings.

#### Scenario: The default background gives the grey of the grid
- **WHEN** the grid is on and the current page has the default background
- **THEN** the dots are drawn in `#c4c4c4`

#### Scenario: A black background gives lighter dots
- **WHEN** the grid is on and the user sets the background of the current page to `#000000` with the hex field of its background dialog
- **THEN** the dots are drawn in `#2f2f2f`, lighter than the background

#### Scenario: A white background gives darker dots
- **WHEN** the grid is on and the user sets the background of the current page to White in its background dialog
- **THEN** the dots are drawn in `#cfcfcf`, darker than the background

#### Scenario: A dark background keeps the dots discreet
- **WHEN** the grid is on and the current page has the background `#1f1f1f`
- **THEN** the dots are drawn in `#3f3f3f`, whose contrast ratio with `#1f1f1f` is that of `#c4c4c4` on `#f2f2f2` within 0.05

#### Scenario: The dots follow a switch of page
- **WHEN** the grid is on, the first page has the background `#000000`, the second page has the default background, and the user switches from the first page to the second
- **THEN** the dots are drawn in `#2f2f2f` on the first page and in `#c4c4c4` on the second

## MODIFIED Requirements

### Requirement: The board draws a dot grid

The system SHALL draw the grid as dots only, in the board background layer under every shape, so that no dot is ever drawn over a Crew, a Turf, a Post-it or a Base that carries a fill, and so that the dots show through a Base with no fill. The dots SHALL sit at multiples of 20 document units from the origin (0, 0) on both axes. A dot SHALL be a disc about 1.2 screen pixels in radius whatever the zoom, in the color that the background of the current page gives the dots (see "The color of the dots follows the background of the page"): the light grey `#c4c4c4` on the default board background `#f2f2f2`. The dots SHALL follow the camera on pan and zoom. When the spacing between dots on screen is under 8 pixels, the dots SHALL NOT be drawn. The drawing SHALL use no DOM node per dot: one pattern SHALL draw them all, so that the cost does not grow with the visible area or the zoom.

#### Scenario: The grid is off in a new document
- **WHEN** the board is opened
- **THEN** the grid is off, no dot is drawn, and the document holds the grid setting as off

#### Scenario: The grid draws a dot at every grid point
- **WHEN** the user turns the grid on, on a page with the default background
- **THEN** a dot is drawn at every multiple of 20 document units on both axes, as a disc of radius 1.2 screen pixels in `#c4c4c4`

#### Scenario: The dots keep their size at every zoom
- **WHEN** the user zooms the board to 400 %
- **THEN** each dot is still 1.2 screen pixels in radius, and two neighbouring dots are 80 screen pixels apart

#### Scenario: The dots follow a pan
- **WHEN** the user pans the board by 37 screen pixels
- **THEN** every dot has moved by 37 screen pixels with the shapes, and the dot under a given document point is still under it

#### Scenario: The dots follow a zoom
- **WHEN** the user zooms the board to 200 %
- **THEN** two neighbouring dots are 40 screen pixels apart, and the dot under the pointer stays under it

#### Scenario: The dots are hidden when their spacing is under 8 pixels
- **WHEN** the camera is at 35 % and then at 40 %
- **THEN** no dot is drawn at 35 %, and the dots are drawn at 40 %

#### Scenario: The grid is drawn under every shape
- **WHEN** the board holds a Base, a Crew, a Turf and a Post-it and the grid is on
- **THEN** the grid layer comes before every shape in the drawing, so that no dot is drawn over a shape

#### Scenario: A Base with no fill shows the dots through it
- **WHEN** a Base with no fill covers a grid point and the grid is on
- **THEN** the dot of that grid point is drawn inside the outline of the Base

#### Scenario: The grid adds one pattern and no node per dot
- **WHEN** the grid is on, whatever the zoom and the visible area
- **THEN** the drawing holds one rectangle filled by one pattern, and no element per dot
