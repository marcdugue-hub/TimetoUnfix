## MODIFIED Requirements

### Requirement: The text is fitted to the text box and never grows the shape

The system SHALL draw the label of a shape in its text box at the largest whole font size, from the smallest to the largest of its kind, at which all of it fits with every word whole, in the font of the shape (see `text-style`), with the line height of the kind, and SHALL derive the size from the text, the box and the font without storing it. A shape in the auto mode has the tight box of its text, which lays the text out exactly as the default area of its kind does, so its fit is the fit of that area and the font size and the line breaks do not change when the box tightens. A text that does not fit in the box at the smallest size of its kind SHALL be cut at the edge of the box, and SHALL NOT change the size of the shape. A shape that holds an imposed text size (see "An imposed text size is fixed and never fitted" in `text-style`) SHALL NOT be fitted: its label SHALL be laid out at that size, wrapped at the width of the box with every word whole, a word wider than the box breaking at its edge, and the lines that do not fit in the height of the box SHALL be drawn **beyond the box, visible and never cut** — below it for the top alignment, above it for the bottom alignment, and on both sides for the middle alignment (see "The text sits at the top, the middle or the bottom of its text frame") — without changing the size of the shape or of its box. In the auto mode the tight box of such a label SHALL hug its text at the imposed size, inside the default area of its kind, and the text that does not fit there SHALL overflow it in the same way. The box SHALL NOT be bound by the pictogram or the disc of the kind: a box the user moves over the pictogram SHALL be kept and its text SHALL be drawn there, since the user is free to place it: `unfix/02-lire-le-schema.md` establishes no spacing or alignment rule, and the editor encodes none as a constraint. An empty label SHALL draw nothing, whatever its box.

#### Scenario: The label is fitted to the text box
- **WHEN** the user moves and narrows the text box of a Governance Crew holding a sentence of 20 words
- **THEN** the drawn font size is the largest whole size at which the sentence fits the box with every word whole, and the whole text lies inside the box

#### Scenario: A label larger than the box is cut at the smallest size
- **WHEN** a Crew holds 300 words and the user narrows its text box to 24 document units wide
- **THEN** the drawn font size is 8, no part of the text is drawn outside the box, and the Crew is still 452 by 44

#### Scenario: A label at an imposed size overflows its box and is not cut
- **WHEN** a Governance Crew holds a sentence of 20 words, its text box is narrowed to 120 document units wide, and the user gives it the size 20
- **THEN** the label is drawn at 20, its lines below the box are drawn and visible, and the Crew and its text box keep their size

#### Scenario: A bottom aligned label overflows upwards
- **WHEN** a Turf with the bottom alignment holds a sentence of 20 words and the user gives it the size 30
- **THEN** the last line of the label ends at the bottom of its text frame and the first lines are drawn above the top of the frame, visible

#### Scenario: A text box over the pictogram is allowed
- **WHEN** the user drags the text box of a Platform Crew over its pictogram and releases
- **THEN** the box stays where the user left it and its label is drawn over the disc

#### Scenario: An empty label draws nothing
- **WHEN** a Base has no label, the user selects it and clicks the upper part of its outline
- **THEN** nothing is drawn in the area of its label and no text box outline is drawn

### Requirement: The name of an avatar has a text box under its disc

An avatar's name SHALL be laid out in a text box whose default is the tight box of the name (see "A shape without a text box hugs its text"): the letters of the name, one line high, centred under the disc, and never wider than the field of 96 document units of its kind (see `avatars`). The box SHALL be stored in document units from the top-left corner of the disc, SHALL stay inside the rectangle that holds the disc and that default field, and SHALL be moved like the box of a label. The avatar cannot be resized: a drag of any of the eight handles SHALL change the width of the box only, and the height SHALL stay one line of the font of the name. The name SHALL stay on one line, SHALL be fitted to the width of the box between the smallest and the largest font of its kind, and SHALL be cut at the edge of the box. An avatar that holds an imposed text size (see `text-style`) SHALL draw its name at that size, on one line, centred in the box; the tight box SHALL hug the name at that size, never wider than the field of 96 document units, and a name wider than its box SHALL be drawn **beyond both sides of the box, visible and never cut**. The height of the box SHALL follow the fitted font, or the imposed size. The hit area of the name SHALL stay its box. The name SHALL move with its avatar, the avatar SHALL keep its size, and the box of the drawn name SHALL be part of the hit area of the avatar, so that a press on the name at its new place selects the avatar and a press where the name is no longer drawn selects nothing.

#### Scenario: The name box moves inside the rectangle of the disc and its field
- **WHEN** the user selects the name box of an avatar and drags it far to the right, then far up
- **THEN** the right edge of the box stops at the right edge of the rectangle that holds the disc and the default field, and the top edge stops at the top edge of the disc

#### Scenario: The name is resized in width only
- **WHEN** the user drags the bottom right handle of the name box of an avatar 30 pixels to the right and 30 pixels down
- **THEN** the box is wider, its height is still one line of the font of the name, and the name is still drawn on one line

#### Scenario: The name is cut at the width of its box
- **WHEN** an avatar named "Alexandra Martin" has its name box narrowed to 30 document units wide
- **THEN** the name is drawn on one line, cut at the right edge of the box, and the avatar is still 20 by 20

#### Scenario: A name at an imposed size overflows its box and is not cut
- **WHEN** an avatar named "Alexandra Martin" has its name box narrowed to 30 document units wide and the user gives the avatar the size 12
- **THEN** the name is drawn at 12 on one line, centred on the box, its letters beyond both sides of the box are drawn and visible, and the avatar is still 20 by 20

#### Scenario: The clickable box follows the moved name
- **WHEN** the user moves the name box of an avatar 30 document units to the right, clicks where the name is drawn, then clicks on the empty part of the default field under the disc
- **THEN** the first click selects the avatar and the second selects nothing

#### Scenario: The name moves with its avatar
- **WHEN** the user moves the name box of an avatar and then drags the avatar 60 pixels to the right
- **THEN** the avatar and its name have moved 60 pixels together, and the name is still in its box

#### Scenario: The avatar keeps its size
- **WHEN** the user moves and resizes the name box of an avatar
- **THEN** the avatar is still 20 by 20
