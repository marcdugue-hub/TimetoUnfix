## ADDED Requirements

### Requirement: The Background of a file is the background color of its page

The system SHALL take, for the Background of an exported file, the background color of the page that the exported shapes belong to (see "Each page has a background color" in `pages`), wherever this specification says that the Background fills the file with the color of the board: the color of the board is the background color of that page, `#f2f2f2` for a page with the default background. With the Background on: the rectangle of the background of an SVG SHALL be filled with that color; the pixels of a PNG where no shape is drawn SHALL be of that color and opaque; a page of a PDF SHALL be filled with that color under every shape. The page of the color SHALL be: the current page for the Scopes Whole drawing, Selection and Frame; each page for its own file in an export of all pages (see "The All pages checkbox exports every page, one file each"); and, in a PDF of the Scope Presentation, the page that holds the frame of each slide, so that each page of the PDF has the color of the page of its slide. With the Background off, the file SHALL hold no background whatever the color of the page: an SVG holds no rectangle of the background and a PNG is transparent where no shape is drawn, as before this change. The dots of the Grid of a file SHALL have the color that the background color of that page gives the dots of the board (see "The color of the dots follows the background of the page" in `grid-snap`), whether the Background is on or off, so that the file draws the dots of the board. A document whose pages all have the default background SHALL give files identical to those given before this change. The choices of the dialog, their record in the document and the size of a PNG SHALL NOT change.

#### Scenario: An SVG is filled with the color of its page
- **WHEN** the current page has the background `#d6edfe` and holds a Crew bar, the Background toggle is on, and the user exports an SVG
- **THEN** the first drawn element of the file is a rectangle filled with `#d6edfe` over the whole view box

#### Scenario: A PNG is filled with the color of its page
- **WHEN** the current page has the background `#d6edfe` and holds a Crew bar, the Background toggle is on, and the user exports a PNG at x1
- **THEN** the pixel at the top left corner of the decoded image is `#d6edfe` and opaque

#### Scenario: A transparent export ignores the color of the page
- **WHEN** the current page has the background `#d6edfe` and holds a Crew bar, the Background toggle is off, and the user exports an SVG and then a PNG
- **THEN** the SVG holds no rectangle over the whole view box and no `#d6edfe`, and the pixel at the top left corner of the PNG has an alpha of 0

#### Scenario: The grid of a file follows the color of its page
- **WHEN** the current page has the background `#000000` and holds a Crew bar, the Background and the Grid toggles are on, and the user exports an SVG
- **THEN** the background rectangle is filled with `#000000` and the dot of the grid pattern of the file is filled with `#2f2f2f`

#### Scenario: Every page of an export of all pages has its own color
- **WHEN** the first page has the background `#ffe2df` and holds a Crew bar, the second page has the default background and holds a Post-it, and the user exports all pages as SVG with the Background on
- **THEN** the file of the first page has a background rectangle filled with `#ffe2df` and the file of the second page one filled with `#f2f2f2`

#### Scenario: A frame export takes the color of its page
- **WHEN** the current page has the background `#ece5fe` and holds a frame of 1280 by 720 with one Post-it in its middle, and the user exports the frame as a PNG at x1 with the Background on
- **THEN** the pixel at the top left corner of the image is `#ece5fe` and opaque

#### Scenario: Desktop: a PDF is filled with the color of its page
- **WHEN** in the desktop app the current page has the background `#d6edfe` and holds a Crew bar, and the user exports the whole drawing as a PDF with the Background on
- **THEN** the drawing of the page of the PDF sets the fill color `#d6edfe` (0.839, 0.929 and 0.996, within 0.005) before it draws the Crew bar, and never sets the fill color `#f2f2f2`

#### Scenario: Desktop: each slide of the presentation PDF takes the color of its page
- **WHEN** in the desktop app the first page has the background `#ffe2df` and holds the frame "A" with a Post-it in it, the second page has the default background and holds the frame "B" with a Post-it in it, the sequence is "B", "A", and the user exports the presentation as a PDF with the Background on
- **THEN** the drawing of the first page of the PDF sets the fill color `#f2f2f2` (0.949 on each channel, within 0.005) and the drawing of the second page sets the fill color `#ffe2df` (1.0, 0.886 and 0.875, within 0.005), each before its Post-it
