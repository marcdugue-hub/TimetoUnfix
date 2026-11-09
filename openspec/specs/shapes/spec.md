# shapes Specification

## Purpose

Defines the four free shapes, the oval, the rectangle, the diamond and the triangle: their geometry, their default look and style fields, their creation by a click and by a drag, Shift and the canonical proportions, their label, their hit area, their containment and their place in the free stack, undo, copy and files, and fluidity.

## Requirements

### Requirement: The four free shapes are four kinds of one table

The system SHALL offer four free shapes, each a kind of the table of definitions (see `shape-definitions`) and a row of it, with no rule that reads its key: the **oval** (`shapeOval`), an ellipse inscribed in its box; the **rectangle** (`shapeRect`), the box itself; the **diamond** (`shapeDiamond`), whose four vertices are the middles of the four sides of its box; and the **triangle** (`shapeTriangle`), an isosceles triangle with its apex at the middle of the top side of its box and its base along the bottom side, which the user turns to point it elsewhere (see `rotation`). They SHALL be created at their default size: 160 by 100 document units for the oval and the rectangle, 140 by 100 for the diamond and 120 by 104 for the triangle (an equilateral triangle of side 120 is 103.9 high). They are not unFIX symbols: `unfix/` defines none of them, their look is a choice of the editor and they carry no unFIX meaning (see `unfix/02-lire-le-schema.md`, which lists what the norm establishes). Each SHALL be a **free element** of `stacking-order` (rank 100), contained like an image (see "A free shape is a free element contained like an image"), resizable with a minimum of 20 by 20 document units, turned like a Post-it (see `rotation`), casting the shadow of every element (see `shape-shadows`), carrying a label (see "A free shape carries a label edited like a Crew label") and listed in no legend (see `legend`).

#### Scenario: The table holds the four free shapes
- **WHEN** the board is opened
- **THEN** the definitions hold the kinds `shapeOval`, `shapeRect`, `shapeDiamond` and `shapeTriangle`, each in the palette, each rotatable, each with the rank 100 of the free stack and a minimum size of 20 by 20

#### Scenario: Each free shape is created at its default size
- **WHEN** the user creates an oval, a rectangle, a diamond and a triangle with a click each
- **THEN** they are 160 by 100, 160 by 100, 140 by 100 and 120 by 104

#### Scenario: The oval is an ellipse inscribed in its box
- **WHEN** an oval of 160 by 100 is drawn at (300, 300)
- **THEN** its figure is an ellipse of centre (380, 350) and radii 80 and 50

#### Scenario: The diamond has its vertices on the middles of its sides
- **WHEN** a diamond of 140 by 100 is drawn at (300, 300)
- **THEN** its figure is a polygon of four points (370, 300), (440, 350), (370, 400) and (300, 350)

#### Scenario: The triangle points up
- **WHEN** a triangle of 120 by 104 is drawn at (300, 300)
- **THEN** its figure is a polygon of three points (360, 300), (420, 404) and (300, 404)

#### Scenario: The rectangle is its box
- **WHEN** a rectangle of 160 by 100 is drawn at (300, 300)
- **THEN** its figure is a rectangle at (300, 300) of 160 by 100 with square corners

### Requirement: A free shape is drawn black on white by default

The system SHALL draw a free shape with its style: a **stroke color**, a **fill color**, a **stroke width**, a **dash style** and, for the rectangle only, a **corner radius**. Each SHALL be an optional field of the shape (see "The style of a free shape travels in the file" in `document-file`) with a default given by its kind: the stroke `#000000`, the fill `#ffffff`, the medium width of 2, the width the board gives the outline of a Crew (the board draws every outline at a width that does not follow the zoom, see design D4), the dash style **solid** and the corner radius 0. A shape that holds none of these fields SHALL be drawn with the five defaults. A shape that holds one SHALL be drawn with it: its outline in its stroke color and its width, its inside in its fill color, its outline dashed for **dashed** and dotted for **dotted**, and a rectangle with rounded corners of its radius. The fill of a free shape SHALL NOT darken or change its stroke, unlike the border of a Post-it. The corner radius SHALL be ignored by the oval, the diamond and the triangle. No control of this change sets these fields: they are set by the edit bar of a later change (`shape-style`), by a file or by the clipboard.

#### Scenario: A new free shape is black on white and solid
- **WHEN** the user creates a rectangle and reads its drawing and the document
- **THEN** its figure has the stroke `#000000`, the fill `#ffffff`, a stroke width of 2 and no dash pattern, and the shape holds no stroke, fill, stroke width, dash or radius field

#### Scenario: A style read from a file is drawn
- **WHEN** a `.ttufx` file is opened whose rectangle holds the stroke `#bf3a39`, the fill `#d6edfe`, the stroke width 4, the dash `dashed` and the radius 12
- **THEN** the rectangle is drawn with a red outline 4 wide and dashed, a light blue inside and rounded corners of radius 12

#### Scenario: The dotted style draws dots
- **WHEN** a `.ttufx` file is opened whose oval holds the dash `dotted`
- **THEN** the outline of the oval is drawn dotted, with a pattern different from the dashed one

#### Scenario: A radius on another free shape is ignored
- **WHEN** a `.ttufx` file is opened whose diamond holds the radius 12
- **THEN** the diamond is drawn with its four sharp vertices, and the saved file still holds the radius 12

#### Scenario: The fill does not change the stroke
- **WHEN** a `.ttufx` file is opened whose triangle holds the fill `#ffe2df` and no stroke
- **THEN** the triangle is filled `#ffe2df` and its outline is `#000000`

### Requirement: A click with a shape tool places the shape at its default size

The system SHALL create a free shape when the user arms its tile (see `icon-toolbar`) and clicks the canvas, under the rules of "Creating a shape with an armed tool" in `shape-lifecycle`: one shape of the kind, at its default size, centred on the document point of the click (its top-left corner on the grid while the magnet is on), the tool disarmed, the new shape the only selected shape, and one undo step. Arming the tile SHALL NOT be an undo step. The new shape SHALL NOT open its text for editing.

#### Scenario: A click places an oval centred on the pointer
- **WHEN** the user presses the oval tile and clicks the canvas at the document point (500, 400)
- **THEN** one oval of 160 by 100 is created at (420, 350), it is the only selected shape, no tile is pressed and its text is not open for editing

#### Scenario: A click places each of the four shapes
- **WHEN** the user presses each of the four tiles of the Shapes group in turn and clicks the empty canvas after each
- **THEN** the document holds one oval, one rectangle, one diamond and one triangle, each at its default size and centred on its click

#### Scenario: A click with a shape tool is one undo step
- **WHEN** the user presses the rectangle tile, clicks the canvas, presses undo once and then redo once
- **THEN** the undo removes the rectangle, the redo gives it back with the same id at the same place, and arming the tile added no step

### Requirement: A drag with a shape tool draws the shape

The system SHALL draw a free shape when the user arms its tile, presses the canvas and moves the pointer 4 screen pixels or more: the press SHALL set one corner of the box of the new shape and the pointer the opposite corner, in any direction, the box being the rectangle between the two document points with a positive width and height (it is never mirrored). The shape SHALL be drawn at every move of the pointer, at the size of the dragged box, and SHALL NOT go below its minimum size of 20 by 20: a smaller box SHALL be grown to the minimum from the press corner, towards the pointer. The press and the drag SHALL neither select nor move whatever lies under the pointer, a shape included. On release the shape SHALL be created with the last box drawn, the tool SHALL be disarmed, the new shape SHALL be the only selected shape, its parent SHALL be the topmost container under its centre (see "A free shape is a free element contained like an image") and it SHALL go on top of the free stack. While the magnet is on (see `grid-snap`), the press corner and the pointer corner SHALL each land on the nearest grid point. The alignment guides SHALL NOT apply while drawing. Escape during the drag SHALL remove the shape being drawn, SHALL add no undo step, SHALL disarm the tool, as Escape does when a tool is armed, and SHALL ignore the rest of the gesture, the release included. The completed drawing SHALL be one undo step: undo SHALL remove the shape and redo SHALL give it back with the same id and the same box. The drawing SHALL be exact at every zoom and camera position. A press that becomes a drag with the tool of a kind that is not drawn by a drag SHALL still create nothing (see `shape-lifecycle`).

#### Scenario: A drag draws the box between the press and the pointer
- **WHEN** at 100 % zoom the user presses the rectangle tile, presses the canvas at the document point (300, 300), drags to (460, 400) and releases
- **THEN** one rectangle is created at (300, 300) of 160 by 100, it is the only selected shape and no tile is pressed

#### Scenario: A drag up and to the left draws the same kind of box
- **WHEN** the user presses the oval tile, presses the canvas at (500, 400), drags to (380, 300) and releases
- **THEN** one oval is created at (380, 300) of 120 by 100, not mirrored

#### Scenario: The shape follows the pointer during the drag
- **WHEN** the user presses the diamond tile, presses the canvas at (300, 300) and moves the pointer to (400, 380) without releasing
- **THEN** a diamond of 100 by 80 is already drawn at (300, 300), and the history holds no new step yet

#### Scenario: A tiny drag gives the minimum size
- **WHEN** the user presses the triangle tile, presses the canvas at (300, 300), drags to (306, 305) and releases
- **THEN** one triangle of 20 by 20 is created at (300, 300)

#### Scenario: A drag over a shape draws over it
- **WHEN** a Crew bar lies on the canvas and the user presses the rectangle tile, presses on the Crew bar and drags 120 pixels to the right and 80 down
- **THEN** a rectangle of 120 by 80 is created over the Crew bar, the Crew bar has not moved and is not selected

#### Scenario: The drawing is exact at another zoom
- **WHEN** the camera is at 200 % and the user draws a rectangle by dragging 200 pixels to the right and 100 down
- **THEN** the rectangle is 100 by 50 document units and its top-left corner is the document point of the press

#### Scenario: The magnet puts both corners on the grid
- **WHEN** the magnet is on and the user draws an oval from the document point (303, 297) to (471, 389)
- **THEN** the oval is at (300, 300) and is 180 by 80, its corners on the grid points (300, 300) and (480, 380)

#### Scenario: Escape cancels the drawing
- **WHEN** the user presses the rectangle tile, drags on the canvas, presses Escape while the pointer is still down, then releases
- **THEN** the document holds no new shape, the history holds no new step and no tile is pressed

#### Scenario: Drawing a shape is one undo step
- **WHEN** the user draws a diamond, presses undo once and then redo once
- **THEN** the undo removes the diamond and the redo gives it back with the same id, at the same place and with the same size, the history holding one step for the drawing

#### Scenario: The drawn shape goes on top of the free stack
- **WHEN** a Post-it lies on the canvas and the user draws a rectangle that overlaps it
- **THEN** the rectangle is after the Post-it in the paint order, and a click where they overlap selects the rectangle

### Requirement: Shift forces the canonical proportion while drawing

The system SHALL give a free shape its **canonical proportion** while Shift is held during the drag that draws it: the oval SHALL become a **circle**, the rectangle a **square**, the diamond a **square box** (a square standing on a corner, its diagonals equal) and the triangle **equilateral** (its height is its width times √3 / 2). The proportion, width over height, SHALL be data of the definition of the kind: 1 for the oval, the rectangle and the diamond, 2 / √3 for the triangle. With Shift held, the width SHALL be the larger of the dragged width and the dragged height times the proportion, the height SHALL be the width divided by the proportion, and the box SHALL keep the press corner and extend towards the pointer. Shift SHALL be read at every move of the pointer, so that pressing or releasing it during the drag changes the box from then on, and the box of the release is the one created. While the magnet is on and Shift is held, only the press corner SHALL land on the grid. For these kinds Shift **forces** the proportion: it does not keep the proportion the box had, as it does for the other kinds (see `shape-resize`).

#### Scenario: Shift draws a circle
- **WHEN** the user presses the oval tile, presses the canvas at (300, 300), holds Shift and drags to (380, 420)
- **THEN** the oval is 120 by 120 at (300, 300)

#### Scenario: Shift draws a square
- **WHEN** the user presses the rectangle tile, presses the canvas at (300, 300), holds Shift and drags to (400, 360)
- **THEN** the rectangle is 100 by 100 at (300, 300)

#### Scenario: Shift draws a square diamond
- **WHEN** the user presses the diamond tile, presses the canvas at (300, 300), holds Shift and drags to (400, 340)
- **THEN** the diamond is 100 by 100, so that its two diagonals are equal and its sides meet at right angles

#### Scenario: Shift draws an equilateral triangle
- **WHEN** the user presses the triangle tile, presses the canvas at (300, 300), holds Shift and drags to (420, 360)
- **THEN** the triangle is 120 wide and 103.92 high to within 0.01, so that its three sides are 120 long

#### Scenario: Shift towards the top left keeps the press corner
- **WHEN** the user presses the rectangle tile, presses the canvas at (500, 500), holds Shift and drags to (440, 380)
- **THEN** the rectangle is 120 by 120 and its bottom-right corner is (500, 500)

#### Scenario: Shift pressed during the drag applies from then on
- **WHEN** the user draws an oval from (300, 300) to (460, 360), presses Shift while still dragging, and releases
- **THEN** the oval is a circle of 160 by 160

### Requirement: Shift forces the canonical proportion on a corner while resizing

The system SHALL give a free shape its canonical proportion of "Shift forces the canonical proportion while drawing" when the user drags one of its corner handles with Shift held (see "Modifier keys while resizing" in `shape-resize`): the width SHALL be the larger of the width and the height that the pointer gives, the height times the proportion, and the height the width divided by the proportion, the opposite corner staying where it is, in the frame of the shape for a turned shape (see `rotation`). With Shift and Alt held, the centre SHALL stay where it is instead. Shift SHALL have no effect on an edge handle, as for every kind. A shape that already has the proportion SHALL keep it. The resize SHALL be one undo step and Escape SHALL give the shape its box back, as for every resize.

#### Scenario: Shift on a corner makes an oval a circle
- **WHEN** an oval of 160 by 100 is selected and the user drags its bottom right handle 40 pixels to the right and 10 down with Shift held
- **THEN** the oval is 200 by 200 and its top left corner has not moved

#### Scenario: Shift on a corner makes a rectangle a square
- **WHEN** a rectangle of 160 by 100 is selected and the user drags its bottom right handle 10 pixels to the left and 30 down with Shift held
- **THEN** the rectangle is 150 by 150 and its top left corner has not moved

#### Scenario: Shift on a corner makes a diamond a square box
- **WHEN** a diamond of 140 by 100 is selected and the user drags its top left handle 20 pixels to the left with Shift held
- **THEN** the diamond is 160 by 160 and its bottom right corner has not moved

#### Scenario: Shift on a corner makes a triangle equilateral
- **WHEN** a triangle of 120 by 60 is selected and the user drags its bottom right handle 80 pixels to the right with Shift held
- **THEN** the triangle is 200 wide and 173.21 high to within 0.01, and its top left corner has not moved

#### Scenario: Shift on an edge of a free shape changes one side
- **WHEN** a rectangle of 160 by 100 is selected and the user drags its bottom handle 50 pixels down with Shift held
- **THEN** the rectangle is 160 by 150

#### Scenario: A resize with Shift is one undo step
- **WHEN** the user makes an oval a circle with Shift on a corner, presses undo once and then redo once
- **THEN** the undo gives the oval back its 160 by 100 box and the redo gives the circle back

### Requirement: A free shape is hit on its whole filled figure

The system SHALL select a free shape when the user clicks anywhere inside its figure, filled or not, and within the hit margin of its outline: the inside of the ellipse of an oval, of the four sides of a diamond, of the three sides of a triangle and of the box of a rectangle. A click in a corner of the box of an oval, a diamond or a triangle, outside its figure and beyond the hit margin, SHALL NOT select it and SHALL reach what lies behind it. A rectangle and a lasso SHALL touch a free shape when they cross or enclose its figure, and a region that only crosses the empty corners of its box SHALL leave it out. A turned shape SHALL be hit by its turned figure (see `rotation`). The selection outline SHALL follow the figure. A free shape with a transparent fill is the subject of a later change (`shape-style`): in this change every free shape has a fill.

#### Scenario: A click in the middle of a diamond selects it
- **WHEN** a diamond of 140 by 100 lies at (300, 300) and the user clicks (370, 350)
- **THEN** the diamond is the only selected shape

#### Scenario: A click in the empty corner of a diamond takes nothing
- **WHEN** a diamond of 140 by 100 lies at (300, 300) on an empty board and the user clicks (306, 306)
- **THEN** no shape is selected

#### Scenario: A click in the empty corner of a triangle reaches the shape behind
- **WHEN** a triangle of 120 by 104 lies at (300, 300) over a Crew bar that covers its top left corner and the user clicks (306, 310)
- **THEN** the Crew bar is the only selected shape

#### Scenario: A click in the empty corner of an oval takes nothing
- **WHEN** an oval of 160 by 100 lies at (300, 300) on an empty board and the user clicks (305, 305)
- **THEN** no shape is selected

#### Scenario: A rectangle over the empty corner of an oval leaves it out
- **WHEN** an oval of 160 by 100 lies at (300, 300) and the user drags a selection rectangle from (280, 280) to (310, 310)
- **THEN** no shape is selected

### Requirement: A free shape is a free element contained like an image

The system SHALL draw every free shape in the free stack of `stacking-order`: in front of every unFIX element, whatever the order of creation, at the place among the free elements that the document holds, which the four Arrange commands change. The system SHALL give a free shape the parent of an image (see "An imported image takes its place and its parent like an avatar" in `shape-lifecycle`): the topmost container under its centre — a Base, a Turf, a Crew or a Forum — when it is created, drawn, pasted, duplicated or dropped after a move, and no parent when its centre lies under no container. A free shape SHALL then move with its parent and every container above it, and SHALL be scaled with it when the member scaling setting is on (see `shape-resize`). A free shape SHALL contain nothing: a shape dropped on it SHALL NOT become its member. It SHALL take no part in the footprint of a Base (see `base-non-overlap`): a Base dragged against it is not stopped by it. Whether a shape is a free element and whether it is contained SHALL be read from its definition, never from its key.

#### Scenario: A free shape stays above a Crew created later
- **WHEN** the user draws a rectangle and then creates a Value Stream Crew over it
- **THEN** the Crew is before the rectangle in the paint order, and a click where they overlap selects the rectangle

#### Scenario: Send to back keeps a free shape above the unFIX elements
- **WHEN** a rectangle overlaps a Post-it it lies in front of, over a Crew bar, and the user selects the rectangle and presses `[`
- **THEN** the rectangle is before the Post-it and after the Crew bar in the paint order

#### Scenario: A free shape drawn on a Crew travels with its Base
- **WHEN** a Base holds a Crew bar, the user draws an oval whose centre lies on the Crew bar, and then drags the Base 100 pixels to the right
- **THEN** the oval has the Crew bar as its parent and has moved 100 document units with the Base

#### Scenario: A free shape dropped on a Turf belongs to it
- **WHEN** a triangle lies outside every container and the user drags it so that its centre lies on a Turf
- **THEN** the triangle has the Turf as its parent

#### Scenario: A free shape contains nothing
- **WHEN** a rectangle lies on the canvas and the user creates a Post-it and a star whose centres lie on it, then drags the rectangle
- **THEN** the star has no rectangle as its parent, and the Post-it and the star have not moved

#### Scenario: A free shape is scaled with its Base
- **WHEN** the member scaling setting is on, a Base of 416 by 400 holds a rectangle of 160 by 100, and the user drags the right handle of the Base until it is 832 wide
- **THEN** the rectangle is 320 by 100 and its centre has followed the scaling

### Requirement: A free shape carries a label edited like a Crew label

The system SHALL let the user write in a free shape as in a Crew: a double click on the shape, or Enter while it is the only selected shape, SHALL open its text in the same editor overlay with the same text toolbar (see `rich-text` and `text-style`), and leaving the edit mode SHALL keep the text. The text SHALL be centred horizontally by default, SHALL have the vertical alignment **middle** by default (see "The text sits at the top, the middle or the bottom of its text frame" in `text-box`), SHALL be black (`#000000`) by default, and SHALL be fitted between 8 and 16 document units at the largest whole size at which it fits, with the line height 1.3, as a label is (see "The text is fitted to the text box and never grows the shape" in `text-box`). Its default text area SHALL be the rectangle inscribed in the figure, as shares of the box given by the definition of the kind: the box for the rectangle; the box less 14.64 % of its width on the left and on the right and 14.64 % of its height at the top and at the bottom for the oval (the rectangle inscribed in the ellipse, of sides 1/√2 of the box); the middle half of the box, a quarter of each side removed on each side, for the diamond; and the lower half of the box less a quarter of its width on the left and on the right for the triangle. The label SHALL have the movable text box of `text-box` (see "A free shape has the text box of a label" there). A label SHALL never change the size of its shape: a text that does not fit at 8 SHALL be cut at the edge of its box. The font, the text color and the vertical alignment SHALL be chosen in the text toolbar of the open text, as for a Crew. The new shape SHALL NOT open its text when it is created.

#### Scenario: A double click opens the text of a free shape
- **WHEN** the user creates a rectangle, double clicks it, types "Decision" and clicks the empty canvas
- **THEN** the rectangle holds the text "Decision", drawn centred horizontally and vertically in the rectangle, in `#000000`, and the rectangle is still 160 by 100

#### Scenario: Enter opens the text of a selected free shape
- **WHEN** a diamond is the only selected shape and the user presses Enter and types "Go"
- **THEN** the diamond is open for editing and holds "Go"

#### Scenario: The text toolbar offers the vertical alignment with middle pressed
- **WHEN** the user double clicks a triangle
- **THEN** the text toolbar is shown with the font, the text color and the vertical alignment controls, and the middle button is the only one shown as pressed

#### Scenario: The text of a diamond stays in its inscribed area
- **WHEN** a diamond of 140 by 100 at (300, 300) holds a sentence of 12 words
- **THEN** every drawn letter lies inside the rectangle from (335, 325) to (405, 375)

#### Scenario: The text of a triangle sits in its lower half
- **WHEN** a triangle of 120 by 104 at (300, 300) holds "Risk"
- **THEN** the drawn word lies inside the rectangle from (330, 352) to (390, 404), centred on its vertical axis

#### Scenario: A long text never grows the shape
- **WHEN** an oval of 160 by 100 holds 200 words
- **THEN** the drawn font size is 8, no letter is drawn outside its text box, and the oval is still 160 by 100

#### Scenario: The text box of a free shape can be moved
- **WHEN** a rectangle holding "Decision" is the only selected shape, the user clicks its text and drags it 30 pixels up
- **THEN** the text box of the rectangle is drawn 30 pixels higher with its text, the rectangle has not moved, and the document holds a text box for it

### Requirement: Every gesture on a free shape is one undo step

The system SHALL record each gesture of the user on a free shape as one undo step, with undo giving back the state before the gesture and redo the state after it, by the keyboard shortcuts of `undo-redo`: the creation by a click, the drawing by a drag (Shift or not), a move, a resize (Shift or not), a rotation (see `rotation`), an edit session of its text, a move or a resize of its text box, an Arrange command, a deletion, a paste, a duplicate. Arming a tile, selecting a shape and selecting its text box SHALL NOT be undo steps. Escape during a gesture SHALL add no step.

#### Scenario: Editing the text of a free shape is one undo step
- **WHEN** the user types "Plan" in a rectangle, leaves the edit mode, presses undo once and then redo once
- **THEN** the undo empties the rectangle and the redo gives "Plan" back, the rectangle staying in the document

#### Scenario: Moving the text box of a free shape is one undo step
- **WHEN** the user drags the text box of an oval holding "Plan" 30 pixels up, presses undo once and then redo once
- **THEN** the undo gives the box back its former place and the redo puts it where the drag left it

#### Scenario: Resizing a free shape is one undo step
- **WHEN** the user drags the right handle of a triangle 60 pixels to the right, presses undo once and then redo once
- **THEN** the undo gives the triangle its former box and the redo its resized box

#### Scenario: Deleting a free shape is one undo step
- **WHEN** the user selects a diamond, presses Delete, and then presses undo once
- **THEN** the diamond is back with the same id, place, size, text and parent

### Requirement: A free shape is copied, pasted, duplicated, saved and opened whole

The system SHALL treat a free shape like any shape for the clipboard (see `clipboard`), the duplicate and the file (see `document-file`): a copy, a paste, a cut, a duplicate and an Alt drag SHALL keep its kind, its size, its angle, its text, its font, its text color, its vertical alignment, its text box and every style field it holds, and SHALL give the copy a new id, a place by the rules of the paste and the parent its centre calls for; a save and an open SHALL give it back field for field. The format version SHALL NOT change.

#### Scenario: A duplicate keeps the text, the angle and the style
- **WHEN** a rectangle holding "Plan", turned by 30 degrees and holding the stroke `#bf3a39`, is selected and the user presses the duplicate shortcut
- **THEN** the copy is a rectangle with a new id, the same size, the text "Plan", the angle 30 and the stroke `#bf3a39`

#### Scenario: Copy and paste keep the kind and the text
- **WHEN** the user copies a triangle holding "Risk" and pastes it
- **THEN** the document holds two triangles holding "Risk" with different ids

#### Scenario: The four free shapes survive a save and an open
- **WHEN** the document holds an oval holding "A", a rectangle turned by 45 degrees, a diamond with the middle alignment changed to bottom and a triangle whose text box was moved, the user saves, and the file is opened in a new window
- **THEN** the new window holds the four shapes with the same kinds, places, sizes, texts, angle, vertical alignment and text box, drawn as before the save

### Requirement: The free shapes keep the board fluid

The system SHALL keep the budget of "Interaction stays fluid at baseline size" (see `board-core`) with free shapes on the board and while one is drawn: a pointer move event SHALL be handled, from the browser event to the updated drawing, in at most 8 ms at the 95th percentile, and the median frame interval SHALL stay within 10 % of the refresh interval of an idle page, on a document of 10 Bases and 200 shapes among which the four free shapes appear, each holding a word, with the shadows switch on.

#### Scenario: Free drag with free shapes at baseline size
- **WHEN** the document holds 10 Bases and 200 shapes among which ovals, rectangles, diamonds and triangles holding a word, and the user drags a Base with 19 members through free area with 120 pointer moves
- **THEN** the 95th percentile of the move handling time is at most 8 ms and the median frame interval is within 10 % of the idle refresh interval

#### Scenario: Drawing a shape at baseline size
- **WHEN** the same document is shown, the user arms the rectangle tile and draws a rectangle with 120 pointer moves, Shift held for the last 60
- **THEN** the 95th percentile of the move handling time is at most 8 ms and the median frame interval is within 10 % of the idle refresh interval
