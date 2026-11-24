## ADDED Requirements

### Requirement: A turned picture is drawn turned in a PNG

The system SHALL draw, in a PNG file, the picture of an image or of a card that carries an angle (see "An image and a card turn like a note" in `rotation`) as the board and the SVG export draw it: turned by its angle about the centre of the shape, at its own size and with its own ratio, at its place, the picture of a card in the top of the frame of the card with the banner strip under it in that frame (see `unfix-cards`), at every scale of the dialog. The picture SHALL NOT be drawn upright, and SHALL NOT be stretched into the axis-aligned box of its turned outline. While the shadows switch is on, the shadow of a turned picture SHALL fall 4 units to the right and 4 units down, as on the board and in the SVG export, whatever the angle: the body that casts it turns with the shape, its offset does not (see "The shadow keeps its direction when the element turns" in `shape-shadows`). Every PNG file SHALL follow this rule: the PNG of the Scopes Whole drawing, Selection and Frame, and each file of an export of all pages. The box of the export SHALL hold the turned outline and its shadow (see "The box of the export follows the turned outline" in `rotation`), so that no part of a turned picture or of its shadow is cut, but by the edge of the frame in a Frame export. The picture of an image or a card whose angle is 0 SHALL be drawn exactly as before this change. The SVG and the PDF export, the size of a PNG, the choices of the dialog and the document SHALL NOT change.

#### Scenario: A picture turned by 30 degrees is drawn turned and whole
- **WHEN** the shadows switch is off, the document holds only an image of 200 by 100 whose picture is entirely red, centred at (500, 400) and turned by 30 degrees, and the user exports a PNG at x1 with the Background on
- **THEN** in the decoded image the pixel at the centre of the image is red, the pixel 6 units inside each of the four corners of its turned outline, towards its centre, is red, the pixel 6 units inside each of the four corners of the box of its turned outline, towards its centre, is `#f2f2f2`, and every pixel of the outer rows and columns of the image is `#f2f2f2`

#### Scenario: A picture turned by 90 degrees keeps its ratio
- **WHEN** the shadows switch is off, the document holds only an image of 200 by 100 whose picture has a red left half and a blue right half, centred at (500, 400) and turned by 90 degrees, and the user exports a PNG at x1 and then at x2 with the Background on
- **THEN** in each decoded image, measured in document units at the scale of the file, the pixel 50 units above and 25 units right of the centre of the image is red, the pixel 50 units below and 25 units left of its centre is blue, the pixels 95 units above and 95 units below its centre are not `#f2f2f2`, the pixels 40 units left and 40 units right of its centre are not `#f2f2f2`, and the pixels 60 units left and 60 units right of its centre are `#f2f2f2`

#### Scenario: The shadow of a turned picture falls down and to the right
- **WHEN** the shadows switch is on, the document holds two images of 200 by 100 whose pictures are entirely red, lying apart, one turned by 30 degrees and one by 180 degrees, and the user exports a PNG at x1 with the Background on
- **THEN** in the decoded image, for each image, the pixel 6 units right of the middle of the side of its turned outline that faces right is darker than the pixel 6 units left of the middle of the side that faces left, the pixel 6 units below the middle of the side that faces down is darker than the pixel 6 units above the middle of the side that faces up, and, for the image turned by 30 degrees, the pixel 6 units inside each corner of the box of its turned outline, towards its centre, is `#f2f2f2`

#### Scenario: A turned card is drawn turned in a PNG
- **WHEN** the shadows switch is off, the user adds a card on an empty board, turns it by 90 degrees with its rotation handle, and exports a PNG at x1 with the Background on
- **THEN** in the decoded image the pixels 5 units inside the middles of the top, the bottom and the right sides of the turned outline of the card are not `#f2f2f2`, as the picture reaches these three sides once turned

#### Scenario: An unturned image is drawn as before
- **WHEN** the shadows switch is off, the document holds only an image of 200 by 100 with the angle 0 whose picture has a red left half and a blue right half, and the user exports a PNG at x1 and then at x2 with the Background on
- **THEN** in each decoded image, every pixel more than 1 unit inside the left half of the image is red, every pixel more than 1 unit inside its right half is blue, and every pixel more than 1 unit outside the image is `#f2f2f2`

#### Scenario: An unturned card is drawn as before
- **WHEN** the shadows switch is off, the user adds a card on an empty board without turning it, and exports a PNG at x1 with the Background on
- **THEN** in the decoded image the pixels 5 units inside the middles of the top, the left and the right sides of the picture of the card are not `#f2f2f2`, the pixels 5 units outside them are `#f2f2f2`, and the pixels under the picture, at the place of the strip, are the color of the strip

#### Scenario: The PNG of a frame draws a turned picture turned
- **WHEN** the shadows switch is off, a page holds a frame of 1280 by 720 at (0, 0) and, inside it, an image of 200 by 100 whose picture has a red left half and a blue right half, centred at (640, 360) and turned by 90 degrees, and the user exports the frame as a PNG at x1 with the Background on
- **THEN** in the decoded image, measured from the point (640, 360), the pixel 50 units above and 25 units right is red, the pixel 50 units below and 25 units left is blue, and the pixels 60 units left and 60 units right are `#f2f2f2`

#### Scenario: The PNG of a selection draws a turned picture turned
- **WHEN** the shadows switch is off, a page holds a Crew bar and, apart from it, an image of 200 by 100 whose picture has a red left half and a blue right half, turned by 90 degrees, only the image is selected, and the user exports the selection as a PNG at x1 with the Background on
- **THEN** the decoded image is 164 by 264 pixels (the turned outline of 100 by 200 plus 32 units on each side), and, measured from its centre, the pixel 50 units above and 25 units right is red and the pixel 50 units below and 25 units left is blue

#### Scenario: Every file of all pages draws a turned picture turned
- **WHEN** the shadows switch is off, a document titled "Plan" holds the page "A" with a Crew bar and the page "B" with only an image of 200 by 100 whose picture has a red left half and a blue right half, turned by 90 degrees, and the user exports all pages as PNG at x1 with the Background on
- **THEN** the host receives `Plan-A.png` and `Plan-B.png`, and in the decoded `Plan-B.png`, measured from the centre of the image, the pixel 50 units above and 25 units right is red and the pixel 50 units below and 25 units left is blue
