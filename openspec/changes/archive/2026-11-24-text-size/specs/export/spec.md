## ADDED Requirements

### Requirement: An imposed text size is exported as drawn

The system SHALL draw every text of an element that holds an imposed text size (see `text-style`) in an SVG, a PNG and a PDF file at that size, with the same line breaks as on the board, through the one drawing path of the board (see "The file holds the whole drawing and nothing else"). A text drawn beyond its box on the board (see "An imposed text size is fixed and never fitted" in `text-style`) SHALL be drawn beyond its box in the file too, **never clipped by its box or by its shape**; the box of the file SHALL be computed as before, from the elements, and the Frame scope SHALL still cut the drawing at the edge of the frame (see "The Frame scope exports the rectangle of a frame, clipped at its edge"). An element with no size SHALL be exported as before.

#### Scenario: A Crew label at 30 overflows its box in the SVG export
- **WHEN** a Value Stream Crew of 452 by 44 holds the label "Payments and invoicing" at the size 30, and the user exports the page as SVG
- **THEN** the label is drawn at 30 in the file, with the same line breaks as on the board, and the text below the bottom edge of the Crew is in the file and not clipped

#### Scenario: A Post-it at an imposed size is exported at that size
- **WHEN** a Post-it holding "Plan" has the size 24 and the user exports the page as PNG at the scale 1
- **THEN** "Plan" is drawn in the PNG with the same height of letters as on the board at 100 % zoom

#### Scenario: A document with no size exports as before
- **WHEN** a document with no imposed size is exported as SVG
- **THEN** every text of the file has the font size it had before this change
