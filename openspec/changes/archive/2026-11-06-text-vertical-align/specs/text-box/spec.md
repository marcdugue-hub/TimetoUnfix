## ADDED Requirements

### Requirement: The text sits at the top, the middle or the bottom of its text frame

The system SHALL place the block of lines of the label of a Base, a Turf, a Crew and a Forum vertically inside its **text frame** according to the **vertical alignment** of the shape (see `text-style`): the frame is the text box of the shape when it carries one (see "The text box of a shape is an optional field") and the default text area of its kind otherwise (see `shape-icons`). Let `h` be the height of the block — the lines at the fitted font size with the padding of the kind on each side, the height the tight box of "A shape without a text box hugs its text" has — and `H` the height of the frame: the block SHALL start at the top edge of the frame for **top**, SHALL leave `(H - h) / 2` above and below it for **middle**, and SHALL end at the bottom edge of the frame for **bottom**. A block taller than its frame SHALL start at the top edge whatever the alignment, so that a text cut at the smallest font is cut at the bottom as before. The default alignment of every kind is **top**, which is how the label was drawn before this requirement: a shape with no vertical alignment SHALL draw its label exactly as it did, in the board, in the editor and in the exports. The alignment SHALL change neither the fitted font size, nor the line breaks, nor the horizontal alignment of any paragraph, nor the size, the position or the stored text box of the shape. A shape in the auto mode SHALL keep a tight box that hugs its text where the aligned text sits: the box keeps its width, its height and its horizontal anchor, and its top is the top of the default area for top, the middle of the area less half the box for middle, and the bottom of the area less the box for bottom; the box stays computed and never stored, the document holds no text box for the shape, and changing the alignment moves the box without being a step of its own. The first move or resize of the box SHALL store the tight box as it is drawn, so the text does not move, and the alignment then places the text inside that box and inside any larger box the user gives it. The alignment SHALL belong to the shape and not to the box: moving, resizing or resetting the text box and resizing the shape SHALL keep it, and the text SHALL follow the frame it is aligned in. A Post-it, a free text and the name of an avatar SHALL carry no vertical alignment and SHALL be drawn as before. A Base drawn as a marker SHALL ignore its alignment: its name SHALL be drawn below its ring as before, and the alignment it carries SHALL be kept and SHALL apply again when it is a Base. The editor overlay SHALL place the text of the open label exactly as the drawing does, so that the text does not move when the edit mode opens or closes.

#### Scenario: A label with no choice sits at the top
- **WHEN** the user types "Payments" in a Strongly Aligned Base and in a Turf and makes no choice of vertical alignment
- **THEN** the lines of each label start at the top of the default area of its kind, as they did before the vertical alignment existed, and the document holds no vertical alignment for either shape

#### Scenario: The middle choice centres the label in the default area
- **WHEN** the user types "Payments" in a Strongly Aligned Base, then chooses the middle alignment
- **THEN** the space between the top of the default area and the first line equals, to within one document unit, the space between the last line and the bottom of the default area

#### Scenario: The bottom choice puts the label at the bottom of the default area
- **WHEN** the user types "Payments" in a Strongly Aligned Base, then chooses the bottom alignment
- **THEN** the last line ends at the bottom of the default area, less the padding of the kind, and the label is lower than with the top alignment

#### Scenario: Each choice moves the label of every kind that has it
- **WHEN** the user types a label in a Turf, in a Regional Forum and in an Experience Crew, and gives each in turn the middle then the bottom alignment
- **THEN** after each choice the label of each of the three lies lower than after the previous one, and stays inside its shape

#### Scenario: The alignment keeps the fit and the wrapping
- **WHEN** a Turf holds a sentence of 20 words and the user gives it the middle then the bottom alignment
- **THEN** the drawn font size and the line breaks are the same as with the top alignment, and only the vertical place of the block has changed

#### Scenario: The alignment keeps the horizontal alignment
- **WHEN** a Governance Crew holds a left-aligned label and a Turf holds a centered one, and the user gives each the bottom alignment
- **THEN** the label of the Crew is still left-aligned and the label of the Turf is still centered

#### Scenario: A text taller than its frame stays at the top
- **WHEN** a Crew holds 300 words, its box cannot show them at the smallest font, and the user gives it the bottom alignment
- **THEN** the first line starts at the top of the frame, the text is cut at the bottom edge of the frame and the Crew is still 452 by 44

#### Scenario: The tight box follows the aligned text
- **WHEN** the user types "Payments" in a Strongly Aligned Base, chooses the bottom alignment, leaves the edit mode and selects the label
- **THEN** the box hugs the letters, lies at the bottom of the default area, has the width and the height it had with the top alignment, and the document holds no text box for the Base

#### Scenario: Choosing a value moves the tight box
- **WHEN** a Strongly Aligned Base holds "Payments", its label is selected, and the user chooses the middle then the bottom alignment
- **THEN** after each choice the outline of the text box encloses the drawn letters and is lower than before, and the document still holds no text box

#### Scenario: The first drag of an aligned box moves nothing
- **WHEN** the user gives a Strongly Aligned Base holding "Payments" the bottom alignment, selects the label, presses it and moves the pointer 4 pixels
- **THEN** the document holds a text box for the Base, the letters are at the same place as before the press, and the box still hugs them

#### Scenario: A larger manual box aligns the text inside it
- **WHEN** the user gives a Turf holding "Field" a text box twice as high as the text, then chooses the middle, then the bottom alignment
- **THEN** the lines are centered in the box with the middle alignment, end at the bottom of the box with the bottom alignment, and the box has not moved

#### Scenario: Moving the box keeps the alignment
- **WHEN** a Turf has a manual text box, the bottom alignment, and the user drags the box 40 pixels down and releases
- **THEN** the lines still end at the bottom of the box, which has moved, and the document still holds the bottom alignment

#### Scenario: The reset keeps the alignment
- **WHEN** a Strongly Aligned Base holds a moved text box and the bottom alignment, and the user presses the reset button
- **THEN** the document holds no text box for the Base, the box hugs the text at the bottom of the default area, and the document still holds the bottom alignment

#### Scenario: A resized shape keeps the alignment
- **WHEN** a Turf holds a label with the bottom alignment and the user resizes it to twice its height
- **THEN** the last line still ends at the bottom of the default area of the resized Turf

#### Scenario: The editor places the text as the drawing does
- **WHEN** the user gives a Strongly Aligned Base holding "Payments" the middle alignment, opens the label for editing, and leaves the edit mode
- **THEN** the text in the editor is at the place of the drawn text in the board before and after, and the label does not jump at either moment

#### Scenario: A choice made while editing shows at once
- **WHEN** the user types "Payments" in an open Turf and chooses the bottom alignment without leaving the edit mode
- **THEN** the text in the editor is already at the bottom of the default area, the Turf is still open and its text is still "Payments"

#### Scenario: A Post-it, a free text and a name carry no alignment
- **WHEN** a Post-it, a free text and an avatar named "Alice" are drawn
- **THEN** each is drawn as before: the Post-it and the free text lay out their text as they did, the name is on one line under the disc, and the document holds no vertical alignment for any of the three

#### Scenario: A marker ignores the alignment and keeps it
- **WHEN** a Strongly Aligned Base with the bottom alignment is shrunk under the threshold and then grown back into a Base
- **THEN** the marker draws its name below its ring as for any marker, the document still holds the bottom alignment, and the Base draws its label at the bottom again
