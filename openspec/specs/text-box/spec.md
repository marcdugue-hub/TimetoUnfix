# text-box Specification

## Purpose
Gives the label of a Base, a Turf, a Crew and a Forum, and the name of an avatar, a text box of their own inside the shape: the user selects it on the text, moves it and resizes it with eight handles, and the wrapping and the fitted font follow it, while the box keeps inside its shape and travels with the document.

## Requirements

### Requirement: A shape without a text box hugs its text

The system SHALL compute the text box of a Base, a Turf, a Crew, a Forum and an avatar that carries no text box from its text, and SHALL call that state the **auto mode**. The box SHALL be the **tight box of the text**: the text laid out the way the kind lays it out today — the same font fit and the same wrapping width limit, the default text area of its kind (see `shape-icons`) — measured, then bounded to the letters with the padding of the kind added on each side, at least the minimum size of "The text box stays inside the shape and keeps a minimum size", and never larger than the default area. It SHALL be anchored where the text sits in that area: the top left of the area for a left-aligned kind, the top centre of the area for a centred kind and for the vertical bars, and centred under the disc for the name of an avatar. The auto box SHALL be computed, never stored: the document SHALL hold no text box for it (see `document-file`), and computing it or refreshing it SHALL NOT be an undo step. The auto box SHALL be the box in which the text lays out exactly as it does in the default area, so that the text does not move when the box tightens, and SHALL NOT change the size of the shape. The box SHALL be refreshed when the edit session of the text ends, at the end of the first edit at the latest, and SHALL follow the text whenever the stored text, the font or the size of the shape changes afterwards, for as long as the shape carries no text box. The first move or resize of the box SHALL give the shape the tight box as its text box, which SHALL then be manual and SHALL no longer follow the text (see "Dragging inside the text box moves it" and "The eight handles resize the text box"), and the reset button SHALL give the auto mode back (see "A shape with a text box offers to reset it"). An empty text SHALL have no box of its own: the shape SHALL keep the default area of its kind, the user SHALL NOT select that area, and nothing SHALL be drawn for it. The measure of the text SHALL reach the system as data of the recorded inputs, never through a callback (decision 0013, see `design.md`).

#### Scenario: The box hugs the text after the first edit
- **WHEN** the user creates a Governance Crew, types "Ops" and leaves the edit mode, then selects the label
- **THEN** the drawn font size is the one the default area of the bar gives the label, the letters lie inside the box, the left edge of the box is the left edge of the default area, and the document holds no text box for the Crew

#### Scenario: The box hugs a centred label
- **WHEN** the user types "Payments" in a Base, "Field" in a Turf and "Chapter" in a Regional Forum, and selects the label of each in turn
- **THEN** each box hugs the letters, is centred on the vertical axis of its shape, starts at the top of the default area of its kind, and is narrower and lower than that area

#### Scenario: The box of a vertical bar hugs its text
- **WHEN** the user types "Design" in an Experience Crew and selects its label
- **THEN** the box hugs the letters, is centred in the bar and lies above the disc of the pictogram

#### Scenario: The name of an avatar hugs its name
- **WHEN** the user names an avatar "Alice" and selects its name
- **THEN** the box hugs the letters of the name, is one line high, is centred under the disc, and is narrower than the 96-unit field of its kind

#### Scenario: The tight box of every kind can be moved at once
- **WHEN** the user selects the label of a Base, of a Turf, of a Forum, of a vertical Crew and the name of an avatar in turn, clicks the text of each and drags the pointer 20 pixels to the right
- **THEN** each box is further right than before, keeps its size, its text keeps its size and its place in the box, and the document holds a text box for each of the five shapes

#### Scenario: The box follows a later text change
- **WHEN** the user types "Ops" in a Governance Crew, leaves the edit mode, opens the label again, types " and Platform", leaves the edit mode and selects the label
- **THEN** the box is wider than it was after the first edit, hugs the whole text, and the document still holds no text box for the Crew

#### Scenario: A manual box stops following the text
- **WHEN** the user moves the label box of a Governance Crew, then opens the label, types a longer text and leaves the edit mode
- **THEN** the box keeps the four numbers it was given, the text is drawn in it, and the document still holds those four numbers

#### Scenario: The reset gives the auto box back
- **WHEN** a Governance Crew whose label box was moved and whose text changed is selected and the user presses the reset button
- **THEN** the box hugs the text again, the document holds no text box for the Crew, and the toolbar holds no reset button

#### Scenario: The box never exceeds the default area
- **WHEN** the user types a sentence of 30 words in a Governance Crew and selects its label
- **THEN** the box lies inside the default area of the bar, is no wider and no higher than that area, and ends before the disc of the pictogram

#### Scenario: The box follows a resized shape
- **WHEN** a Governance Crew holding a sentence of 20 words is selected and the user resizes it to twice its width, then selects its label
- **THEN** the box is wider than before the resize and hugs the letters of the new layout

#### Scenario: The auto box is not an undo step
- **WHEN** the user creates a Governance Crew, types "Ops", leaves the edit mode, selects the label, and presses undo once then once more
- **THEN** the first undo empties the label and the second removes the Crew: the box that hugged the text added no step

### Requirement: The text box of a shape is an optional field

The system SHALL let a Base, a Turf, a Crew, a Forum and an avatar carry a text box of their own, held in an optional field of the shape with four numbers, `x`, `y`, `w` and `h`. For a kind whose text lies inside the shape, the four numbers SHALL be fractions of the box of the shape, from its top-left corner, so that the box follows the shape when the shape is resized. For an avatar, whose name lies under its disc and outside the shape, the four numbers SHALL be document units from the top-left corner of the disc; the exact representation is recorded in `design.md`. A shape SHALL carry no text box until the user moves or resizes the box it has, and a shape with no text box SHALL be in the **auto mode** of "A shape without a text box hugs its text": its box is the tight box of its text, computed and never stored. An empty text SHALL have no box: the shape keeps the default area of its kind, the area that avoids the pictogram and the disc (see `shape-icons`), which the user cannot select, and nothing is drawn for it. The field SHALL be written only when it is set, SHALL be read back as it was written, and SHALL NOT change the format version. A Post-it and a free text SHALL NOT carry a text box: their text is their box, and a click on their text SHALL select the shape as before, with no text box outline. A shape that carries a text box SHALL draw its text there instead of in the auto box, wherever the user put it, until the user resets it. A Base drawn as a marker SHALL NOT be given a text box, SHALL NOT draw the one it carries and SHALL NOT let it be moved or resized: while its box is under the threshold it draws its name below its ring (see `base-marker` and `shape-icons`), the four numbers it carries are kept as they are, and they apply again when it is a Base.

#### Scenario: A new shape has no text box
- **WHEN** the user creates a Governance Crew, types "Ops" and leaves the edit mode
- **THEN** the document holds no text box for the Crew and the label is drawn at the top left of the bar, in the box of its text

#### Scenario: A Post-it and a free text carry no text box
- **WHEN** the user creates a Post-it and a free text with a text, selects each in turn and clicks its text
- **THEN** no text box outline is drawn on either, each stays the only selected shape, and dragging its text moves the shape

#### Scenario: The document holds the box as four fractions
- **WHEN** the user selects a Governance Crew holding "Ops", clicks its label and drags it 40 pixels to the right
- **THEN** the document holds a text box for the Crew with four numbers between 0 and 1, and its `x` is larger than the `x` the tight box of the label had

#### Scenario: A shape with a text box draws its text there
- **WHEN** the user moves the label box of a Base holding "Payments" to the bottom of the shape
- **THEN** the label is drawn in the box at the bottom of the Base and no longer in the upper part of the shape

#### Scenario: A marker keeps the text box of its Base
- **WHEN** a Base whose label box was moved is shrunk under the threshold and then grown back into a Base
- **THEN** the marker draws its name below the ring, the document still holds the four numbers, and the Base draws its label in that box again

### Requirement: The text box stays inside the shape and keeps a minimum size

The system SHALL keep the text box inside the box of its shape while the user moves it: the four fractions SHALL stay between 0 and 1, with `x + w` at most 1 and `y + h` at most 1. A drag that would take the box past an edge SHALL stop the box there and SHALL NOT change its size, and a resize that would take it past an edge SHALL stop the dragged edge at the edge of the shape. The box SHALL NOT be narrower than 24 document units, nor lower than one line of the smallest font of its kind, which is the smallest font size of the kind times its line height (10.4 document units for a label at 8 and 1.3). A move SHALL NOT change the size of the box and a resize SHALL NOT move the edge opposite the handle. An avatar's box is bounded by the rectangle that holds its disc and the default name zone, and is resized in width only (see "The name of an avatar has a text box under its disc").

#### Scenario: A moved box stays inside the shape
- **WHEN** the user selects the text box of a Governance Crew and drags it 500 pixels to the right and 500 pixels down
- **THEN** the right edge of the box is the right edge of the bar, its bottom edge is the bottom edge of the bar, and it is still as large as before the drag

#### Scenario: The box keeps a minimum width and a minimum height
- **WHEN** the user selects the text box of a Governance Crew and drags its right handle far to the left, then its bottom handle far up
- **THEN** the box is 24 document units wide and 10.4 document units high

#### Scenario: A resize that leaves the shape stops at the edge
- **WHEN** the user drags the bottom right handle of the text box of a Platform Crew far beyond the right and bottom edges of the bar
- **THEN** the right and bottom edges of the box are the right and bottom edges of the bar, its top left corner has not moved and it is not flipped

### Requirement: A click on the text of a single selected shape selects its text box

When exactly one Base, Turf, Crew, Forum or avatar is selected, no gesture is running, its text is not open for editing and its text is not empty, the system SHALL select the text box of that shape when the user makes a click — a press released after moving less than 4 screen pixels — inside the area where its text is drawn. A shape in the auto mode draws its text in the tight box of "A shape without a text box hugs its text", so that box, small and tight, is the area the click selects; a click on the empty part of the default area beside the text SHALL select the shape and SHALL NOT select its box. Selecting the text box SHALL draw its outline in the accent colour with eight resize handles, and SHALL change nothing else: the shape SHALL stay the only selected shape, its own outline and handles SHALL stay, and its toolbar SHALL stay shown. Selecting the text box SHALL NOT be an undo step and SHALL NOT move, resize or edit any shape. The selection SHALL be cleared when the selection of the board changes, when the user presses Escape outside a gesture, when the user clicks outside the text box and the shape, and by any gesture on the shape. A click on the text of a shape that is not selected SHALL select the shape as before and SHALL NOT select its text box. A click with Shift held SHALL NOT select a text box. A Base drawn as a marker SHALL have no selectable text box: a click on the name below its ring SHALL select the marker, SHALL draw no box outline and SHALL offer no handle. A double click on the text, and Enter while the shape is the only selected shape, SHALL still open the text for editing. The text box of a Post-it and of a free text SHALL NOT be selectable, since those kinds carry none.

#### Scenario: A click on the text of an unselected shape selects the shape
- **WHEN** a Governance Crew holding "Ops" is not selected and the user clicks its label
- **THEN** the Crew is the only selected shape and no text box outline is drawn

#### Scenario: A click on the text of the selected shape selects the text box
- **WHEN** a Governance Crew holding "Ops" is the only selected shape and the user clicks its label
- **THEN** the text box is drawn with an outline in the accent colour and eight resize handles, the box hugs the letters of the label, and the Crew is still the only selected shape

#### Scenario: A click beside the text selects the shape only
- **WHEN** a Governance Crew holding "Ops" is the only selected shape and the user clicks the bar in the empty part of its label area, to the right of the text
- **THEN** the Crew stays the only selected shape and no text box outline is drawn

#### Scenario: The toolbar of the shape stays while the text box is selected
- **WHEN** a Base holding "Payments" is the only selected shape and the user clicks its label
- **THEN** the Base toolbar is still shown, with its buttons, and the eight handles of the text box are drawn on the text box and not in the toolbar

#### Scenario: Selecting the text box adds no undo step
- **WHEN** the user creates a Governance Crew, types "Ops", leaves the edit mode, clicks the label, and presses undo once
- **THEN** the label is empty again: the undo reverted the edit session, not a step for the selection of the text box, and one more undo removes the Crew

#### Scenario: A shift-click does not select the text box
- **WHEN** a Governance Crew holding "Ops" and a Turf are selected and the user Shift-clicks the label of the Crew
- **THEN** the Crew leaves the selection, only the Turf remains selected, and no text box outline is drawn

#### Scenario: A press on the shape outside the text box moves the shape
- **WHEN** the text box of a selected Governance Crew is selected and the user presses the bar outside the box and drags it 60 pixels to the right
- **THEN** the Crew has moved 60 pixels, the text box selection is cleared, and the label has moved with the shape

#### Scenario: A click elsewhere clears the text box selection
- **WHEN** the text box of a selected Turf is selected and the user clicks the empty canvas
- **THEN** nothing is selected and no text box outline is drawn

#### Scenario: Escape clears the text box selection
- **WHEN** the text box of a selected Forum is selected and the user presses Escape
- **THEN** no text box outline is drawn, no undo step was added and the Forum is still the only selected shape

#### Scenario: A double click on the text still edits it
- **WHEN** the text box of a selected Crew holding "Ops" is selected and the user double clicks its label
- **THEN** the label is open for editing, with its text in the editor

#### Scenario: Enter still edits the text
- **WHEN** the text box of a selected Crew holding "Ops" is selected and the user presses Enter
- **THEN** the label is open for editing

#### Scenario: A click on the name of an avatar selects its text box
- **WHEN** an avatar named "Alice" is the only selected shape and the user clicks its name under the disc
- **THEN** the name is drawn with an outline in the accent colour and eight resize handles, the box hugs the letters of the name, and the avatar is still the only selected shape

#### Scenario: A click on the name of a marker selects no text box
- **WHEN** a marker with the name "Sales" is the only selected shape and the user clicks its name below the ring
- **THEN** the marker is still the only selected shape and no text box outline and no handle are drawn

### Requirement: Dragging inside the text box moves it

When the text box of the selected shape is selected, the system SHALL move it when the user presses inside it and moves the pointer 4 screen pixels or more, and SHALL draw it and its text at every step of the drag, clamped to its bounds. When the shape is in the auto mode, the press SHALL first give the shape the tight box as its text box, so that the drag starts from the box the user sees, with the same size, and the text does not change. The shape SHALL NOT move, and the text SHALL keep its font and its wrapping while the box keeps its size. The toolbar of the shape SHALL stay hidden during the drag and SHALL be shown again after the drop. Escape during the drag SHALL give the box back the place it had before the press, SHALL add no undo step, SHALL keep the redo stack and SHALL ignore the rest of the gesture, including the release. The completed drag SHALL be one undo step.

#### Scenario: The text box follows the pointer during the drag
- **WHEN** the user presses inside the text box of a selected Crew and moves the pointer 40 pixels to the right without releasing
- **THEN** the box outline and the label are already drawn 40 pixels to the right

#### Scenario: The shape does not move with the text box
- **WHEN** the user drags the text box of a selected Crew 100 pixels to the left and releases
- **THEN** the Crew is at the place it had before the drag and the label is 100 pixels to the left

#### Scenario: The toolbar hides during the drag and is back after the drop
- **WHEN** the user drags the text box of a selected Base
- **THEN** no Base toolbar is shown during the drag, and it is shown again above the Base after the release

#### Scenario: Escape cancels the move of the text box
- **WHEN** the user drags the text box of a selected Turf, presses Escape while the pointer is still down, then releases
- **THEN** the box and its label are back at their former place and the history holds no new step

#### Scenario: A move of the text box is one undo step
- **WHEN** the user drags the text box of a selected Crew 100 pixels to the right, releases, and presses undo once, then redo once
- **THEN** the first undo gives the box back its former place, and the redo puts it back where the drag left it

### Requirement: The eight handles resize the text box

When the text box of the selected shape is selected, the system SHALL show eight resize handles around it — four at the corners and four in the middle of the edges — and SHALL resize the box with the same rules as the shapes (see `shape-resize`): a press on a handle moved 4 screen pixels or more changes the box, a corner changes the width and the height, an edge changes one of them, the opposite corner or edge stays where it is, the box never flips below its minimum size, and Shift and Alt have no effect. When the shape is in the auto mode, the press SHALL first give the shape the tight box as its text box, and the drag SHALL then resize that box. The text SHALL be fitted again at every step of the drag, so that its font size and its wrapping follow the box live. The shape SHALL keep its size. Escape during the drag SHALL give the box its former size and the text its former fit, SHALL add no undo step and SHALL keep the redo stack. The completed drag SHALL be one undo step. An avatar's box is resized in width only (see "The name of an avatar has a text box under its disc").

#### Scenario: A corner handle changes both sides
- **WHEN** the user drags the bottom right handle of the text box of a Governance Crew 40 pixels to the right and 20 pixels down
- **THEN** the box is 40 document units wider and 20 higher and its top left corner has not moved

#### Scenario: An edge handle changes one side
- **WHEN** the user drags the right handle of the text box of a Governance Crew 40 pixels to the left
- **THEN** the box is 40 document units narrower, its left edge has not moved and its height has not changed

#### Scenario: The fit follows the resize
- **WHEN** the user narrows the text box of a Governance Crew holding a sentence of 20 words and then widens it
- **THEN** the drawn font size is smaller after the narrowing and larger after the widening, and the text lies inside the box each time

#### Scenario: The shape keeps its size when the box is resized
- **WHEN** the user drags the handles of the text box of a 452 by 44 Governance Crew
- **THEN** the Crew is still 452 by 44

#### Scenario: Shift and Alt change nothing
- **WHEN** the user drags the bottom right handle of the text box of a Turf with Shift held, then with Alt held
- **THEN** each drag gives the box the size it would have without the modifier

#### Scenario: Escape cancels the resize and the fit
- **WHEN** the user drags the right handle of the text box of a Crew, presses Escape while the pointer is still down, then releases
- **THEN** the box has its former size and the label its former drawn font size, and the history holds no new step

#### Scenario: A resize of the text box is one undo step
- **WHEN** the user drags the bottom right handle of the text box of a Crew, releases, and presses undo once
- **THEN** the box has its former size and the label its former drawn font size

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

### Requirement: A shape with a text box offers to reset it

The system SHALL show a reset button, named "Reset text position" in English and "Replacer le texte" in French, in the toolbar of a Base (see `base-toolbar`), of a Crew, a Forum or a Turf (see `shape-toolbar`), of an avatar (see `avatars`) and in the shape style bar of a free shape (see "Selecting free shapes shows the shape style bar" in `shapes`) when, and only when, the shape carries a text box. A box in the auto mode of "A shape without a text box hugs its text" is not a text box for this button, so a label that hugs its text SHALL show no reset button. A Base drawn as a marker SHALL show no reset button whatever its text box, since its text box does not apply to it. The button SHALL carry `data-testid="reset-text-box"`, SHALL have a tooltip and an accessible name in the language of the interface, SHALL contain no visible word, and SHALL be reachable and operable with the keyboard. Pressing it SHALL remove the text box from the shape, which SHALL draw its text in the auto box of its text again, and SHALL be one undo step; it SHALL NOT change the kind, the position, the size, the text, the font, the text colour, the disc colour, the fill, the parent, the members or the place in the paint order of the shape. The button SHALL NOT be shown for a shape with no text box, nor for a Post-it or a free text.

#### Scenario: The Base toolbar shows the reset button only with a text box
- **WHEN** the user creates a Base, types "Payments", selects the Base and looks at its toolbar, then selects the label box and moves it and looks at the toolbar again
- **THEN** the first toolbar holds no reset button, and the second holds one named "Reset text position"

#### Scenario: The Base toolbar resets the text box
- **WHEN** a Base holding "Payments" has a text box and the user presses the reset button
- **THEN** the label is drawn in the box of its text again and the document holds no text box for it

#### Scenario: The shape toolbar resets the text box
- **WHEN** a Crew, a Forum and a Turf have a text box and the user presses the reset button of each in turn
- **THEN** each label is drawn in the box of its text again and the document holds no text box for any of them

#### Scenario: The avatar toolbar resets the name box
- **WHEN** an avatar named "Alice" has a name box and the user presses the reset button
- **THEN** the name is drawn under the disc again, in the tight box of its name, and the document holds no text box for the avatar

#### Scenario: The reset button follows the language
- **WHEN** the interface is in French and the user selects a Base with a text box, then switches to English
- **THEN** the button is named "Replacer le texte" then "Reset text position"

#### Scenario: Resetting is one undo step
- **WHEN** the user resets the text box of a Crew and presses undo once, then redo once
- **THEN** the undo gives the box and its place back, and the redo removes it again

#### Scenario: A marker offers no reset button
- **WHEN** a Base with a text box is shrunk under the threshold, so that it is a marker
- **THEN** its toolbar holds no reset button, and the button is back once the Base is grown back

#### Scenario: The shape style bar resets the text box of a free shape
- **WHEN** a rectangle holding "Plan" whose text box was moved is the only selected shape and the user presses the reset button of its shape style bar
- **THEN** the label is drawn centred in the rectangle again, in the box of its text, the document holds no text box for the rectangle, and the bar holds no reset button

### Requirement: The text sits at the top, the middle or the bottom of its text frame

The system SHALL place the block of lines of the label of a Base, a Turf, a Crew, a Forum and a free shape with an inside label (see `shapes`) vertically inside its **text frame** according to the **vertical alignment** of the shape (see `text-style`): the frame is the text box of the shape when it carries one (see "The text box of a shape is an optional field") and the default text area of its kind otherwise (see `shape-icons`). Let `h` be the height of the block — the lines at the fitted font size with the padding of the kind on each side, the height the tight box of "A shape without a text box hugs its text" has — and `H` the height of the frame: the block SHALL start at the top edge of the frame for **top**, SHALL leave `(H - h) / 2` above and below it for **middle**, and SHALL end at the bottom edge of the frame for **bottom**. A block taller than its frame SHALL start at the top edge whatever the alignment, so that a text cut at the smallest font is cut at the bottom as before. The default alignment is the one the definition of the kind gives (see `shape-definitions`): **top** for the Base, the Turf, the Crew and the Forum kinds, which is how their label was drawn before this requirement, so that such a shape with no vertical alignment SHALL draw its label exactly as it did, in the board, in the editor and in the exports; and **middle** for the free shapes with inside labels, whose label is centred in their default text area when they hold no choice. The alignment SHALL change neither the fitted font size, nor the line breaks, nor the horizontal alignment of any paragraph, nor the size, the position or the stored text box of the shape. A shape in the auto mode SHALL keep a tight box that hugs its text where the aligned text sits: the box keeps its width, its height and its horizontal anchor, and its top is the top of the default area for top, the middle of the area less half the box for middle, and the bottom of the area less the box for bottom; the box stays computed and never stored, the document holds no text box for the shape, and changing the alignment moves the box without being a step of its own. The first move or resize of the box SHALL store the tight box as it is drawn, so the text does not move, and the alignment then places the text inside that box and inside any larger box the user gives it. The alignment SHALL belong to the shape and not to the box: moving, resizing or resetting the text box and resizing the shape SHALL keep it, and the text SHALL follow the frame it is aligned in. A Post-it, a free text and the name of an avatar SHALL carry no vertical alignment and SHALL be drawn as before. A Base drawn as a marker SHALL ignore its alignment: its name SHALL be drawn below its ring as before, and the alignment it carries SHALL be kept and SHALL apply again when it is a Base. The editor overlay SHALL place the text of the open label exactly as the drawing does, so that the text does not move when the edit mode opens or closes.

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

#### Scenario: A free shape with no choice centres its label
- **WHEN** the user types "Plan" in a rectangle and makes no choice of vertical alignment
- **THEN** the space between the top of the default area and the first line equals, to within one document unit, the space between the last line and the bottom of the default area, and the document holds no vertical alignment for the rectangle

#### Scenario: A free shape takes the top and the bottom choices
- **WHEN** the user types "Plan" in an oval and chooses the top alignment, then the bottom alignment
- **THEN** the label starts at the top of the default area with top, ends at its bottom with bottom, and the document holds `top` then `bottom` for the oval

### Requirement: A free shape has the text box of a label

The system SHALL give the inside label of a free shape of `shapes` the text box of the label of a Crew, under every requirement of this capability written for a Base, a Turf, a Crew, a Forum or an avatar, with the same rules and the same gestures: the auto mode that hugs its text, the optional field of four fractions of the box of the shape, the box kept inside the box of the shape with its minimum size, the click on the text of the only selected shape that selects the box, the drag that moves it, the eight handles that resize it, the fit that never grows the shape, and one undo step per move or resize, Escape giving the box back. The **default text area** of a free shape with an inside label SHALL be the rectangle inscribed in its figure, as its definition gives it in shares of its box (see "A free shape carries a label edited like a Crew label" in `shapes`), so that the area follows the shape when it is resized. The user MAY move the box out of the figure into a corner of the box of the shape: the box stays inside the box of the shape, not inside its figure, since the editor encodes no placement rule as a constraint. Start SHALL use the text box placement of an avatar name with the formatting and text size rules for Start in `shapes`. The shape style bar of a single selected free shape that carries a text box SHALL hold the reset button of "A shape with a text box offers to reset it" (see "Selecting free shapes shows the shape style bar" in `shapes`); undo also gives the former box back. The text box of a turned free shape SHALL turn with the shape (see `rotation`).

#### Scenario: A click on the text of a selected free shape selects its text box
- **WHEN** a rectangle holding "Plan" is the only selected shape and the user clicks its text
- **THEN** the text box is drawn with an outline in the accent colour and eight resize handles, it hugs the letters, and the rectangle is still the only selected shape

#### Scenario: The text box of a free shape hugs its text in the middle
- **WHEN** the user types "Plan" in a diamond of 140 by 100, leaves the edit mode and selects the label
- **THEN** the box hugs the letters, is centred on the centre of the diamond, lies inside its inscribed area, and the document holds no text box for the diamond

#### Scenario: The text box of a free shape is resized and refits its text
- **WHEN** an oval holds a sentence of 12 words and the user narrows its text box with the right handle, then widens it
- **THEN** the drawn font size is smaller after the narrowing and larger after the widening, the text lies inside the box each time, and the oval keeps its size

#### Scenario: The text box of a free shape stays in its box
- **WHEN** the user selects the text box of a triangle and drags it 500 pixels to the left and 500 pixels up
- **THEN** the left edge of the box is the left edge of the box of the triangle, its top edge is the top edge of that box, and it keeps its size

#### Scenario: The default area of a free shape follows a resize
- **WHEN** a diamond of 140 by 100 holding "Go" with no text box is resized to 280 by 200
- **THEN** its default text area is the rectangle of 140 by 100 centred in it, and the label is still centred in the diamond

### Requirement: Dragging the label of a connector slides it along its line

The system SHALL move the label of a connector (see "The label of a connector sits on its line" in `connectors`) with the same gesture as the movable text of a shape (see "Dragging inside the text box moves it"), kept captive to the line: when the user presses the field of the label and moves the pointer 4 screen pixels or more, the system SHALL slide the label along the route of the connector. At each move, the **wanted centre** SHALL be the centre the field had at the press moved by the offset of the pointer since the press, in document units, and the label SHALL take the fraction `t` of the **nearest point of the route** to that wanted centre, measured along the route from its start, between 0 and 1; when two points of the route are as near, the one nearer to the start wins. The field SHALL be drawn at its new place at every step of the drag, its centre always on the line. Only the fraction of the label SHALL change: the text, the ends, the attachments, the route and the style of the connector, and every other shape, SHALL NOT change; the magnet, the alignment guides and the modifiers Shift and Alt SHALL have no effect on the slide. The press SHALL select the connector as a click on its label does (see "A click on the label of a connector selects the connector" in `connectors`) when it is not selected, and SHALL keep the selection when it is; the slide SHALL move no other selected shape. The connector style bar and the end handles SHALL be hidden during the slide and SHALL be shown again after the release. Escape during the slide SHALL give the label back the fraction it had at the press, SHALL add no undo step, SHALL keep the redo stack and SHALL ignore the rest of the gesture, including the release. A slide released at the fraction the label had at the press SHALL add no undo step. A connector SHALL carry no text box: its label has no outline of a text box, no resize handle and no reset button, and the fraction is the only place it keeps.

#### Scenario: The label slides along a straight run
- **WHEN** rectangles A at (100, 100) and B at (400, 100), both 160 by 100, are joined by an elbow connector from the right anchor of A to the left anchor of B, it carries the label "Yes" centred on (330, 150), and the user presses the centre of the field and moves the pointer 30 pixels to the right and 40 pixels down at 100 % zoom without releasing, then releases
- **THEN** before the release the field is already centred on (360, 150), after the release it is still there, the connector holds the fraction 5/7 within one thousandth, its ends and its route are unchanged, and A and B have not moved

#### Scenario: The label slides around a corner
- **WHEN** an elbow connector goes from the right anchor of a rectangle A at (100, 100) of 160 by 100 to a free end at (500, 400), with the route (260, 150), (500, 150), (500, 400), it carries the label "Yes" centred on (500, 155), and the user drags the field 100 pixels down at 100 % zoom and releases
- **THEN** the field is centred on (500, 255) and the connector holds the fraction 345/490 within one thousandth

#### Scenario: The label stops at the end of the line
- **WHEN** the connector from the right anchor of A to the left anchor of B carries the label "Yes" centred on (330, 150), and the user drags the field 200 pixels to the right at 100 % zoom and releases
- **THEN** the field is centred on (400, 150), the end of the route, and the connector holds the fraction 1

#### Scenario: A drag across the line keeps the label on it
- **WHEN** the connector from the right anchor of A to the left anchor of B carries the label "Yes" centred on (330, 150), and the user drags the field 80 pixels up at 100 % zoom and releases
- **THEN** the field is still centred on (330, 150) and the history holds no new step

#### Scenario: The label slides along a curve
- **WHEN** rectangles A at (100, 100) and B at (380, 260), both 160 by 100, are joined by a curve connector from the right anchor of A to the left anchor of B, it carries the label "Yes", and the user drags its field 60 pixels to the right at 100 % zoom and releases
- **THEN** the centre of the field lies on the curve the board draws, within half a document unit, the connector holds a fraction larger than 0.5, and the route is unchanged

#### Scenario: A press on the label of an unselected connector slides it
- **WHEN** nothing is selected, the connector from the right anchor of A to the left anchor of B carries the label "Yes", and the user presses the centre of its field and drags 30 pixels to the right at 100 % zoom
- **THEN** the field slides along the line, the connector is the only selected shape, and it has not moved

#### Scenario: The selection and the other shapes stay during the slide
- **WHEN** the rectangle A and the connector from A to B, which carries the label "Yes", are selected, and the user drags the field of the label 30 pixels to the right and releases
- **THEN** A has not moved, A and the connector are still selected, and the field is centred on (360, 150)

#### Scenario: The style bar hides during the slide
- **WHEN** the connector carries the label "Yes" and is the only selected shape, and the user drags the field of its label 30 pixels to the right without releasing, then releases
- **THEN** no connector style bar and no end handle is shown during the drag, and both are shown again after the release

#### Scenario: Escape cancels the slide
- **WHEN** the connector carries the label "Yes" centred on (330, 150), the user drags its field 30 pixels to the right, presses Escape while the pointer is still down, moves the pointer further and releases
- **THEN** the field is centred on (330, 150) again, the connector holds the default fraction, and the history holds no new step

#### Scenario: A press on the label without moving changes nothing
- **WHEN** the connector carries the label "Yes" and the user presses the centre of its field, moves the pointer 3 pixels and releases
- **THEN** the field has not moved, the connector is selected and the history holds no new step

#### Scenario: A connector carries no text box
- **WHEN** a connector carries the label "Yes" and is the only selected shape, and the user clicks its field
- **THEN** no text box outline, no text box handle and no reset button is shown, and the document holds no text box for the connector
