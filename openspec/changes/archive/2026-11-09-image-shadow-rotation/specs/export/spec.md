## ADDED Requirements

### Requirement: Every shadow of the board is in the file

The system SHALL draw in an SVG file, while the shadows switch is on (see `shape-shadows`), the shadow of every shape of the exported page, as the board draws it: the same one shadow definition written once in the file, the same body of each shape casting it, and the same fixed direction for a turned shape (see "The shadow does not turn with the element" in `shape-shadows`). A PNG file, rasterized from the same SVG, SHALL show the same shadows. The box of the export SHALL hold the extent of the shadow of every shape (see "The file holds the whole drawing and nothing else"), whatever its kind. While the shadows switch is off, the file SHALL hold no shadow and no shadow definition. The file SHALL stay self-contained (see "The SVG file is self-contained"): the shadow definition is written in the file and refers to nothing outside it.

#### Scenario: Every shape of the file refers to the one shadow
- **WHEN** the shadows switch is on, the document holds one shape of each kind of the palette, an image, a card and a legend, and the user exports an SVG
- **THEN** the file holds exactly one shadow filter, and the drawn group of every shape holds one body that refers to it

#### Scenario: The shadow of an image and of a free text is in the file
- **WHEN** the shadows switch is on, the document holds an image and a free text holding "Plan", and the user exports an SVG
- **THEN** the picture of the image and the text of the free text are each drawn in a body that refers to the shadow filter of the file

#### Scenario: The PNG shows the shadow
- **WHEN** the shadows switch is on, the document holds one Maintenance star on an empty board, and the user exports a PNG at x2 with the Background on
- **THEN** the pixel 4 document units below the bottom tip of the star, in the decoded image, is darker than `#f2f2f2`, and the pixel at the top left corner is `#f2f2f2`

#### Scenario: The shadow of a turned shape falls downwards in the file
- **WHEN** the shadows switch is on, a 200 by 200 Post-it carries the angle 90 on an empty board, and the user exports a PNG at x1 with the Background on
- **THEN** in the decoded image, the pixel 6 units below the bottom edge of the turned Post-it is darker than the pixel 6 units above its top edge

#### Scenario: No shadow is exported with the switch off
- **WHEN** the shadows switch is off, the document holds a Crew bar, an image and a free text, and the user exports an SVG
- **THEN** the file holds no shadow filter and no element that refers to one
