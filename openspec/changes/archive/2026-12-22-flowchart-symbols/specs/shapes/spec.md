# Spec Delta

## MODIFIED Requirements

### Requirement: The four free shapes are four kinds of one table

The system SHALL offer the following free shapes, each a kind of the table of definitions (see `shape-definitions`) and a row of it, with no rule that reads its key: the **oval** (`shapeOval`), an ellipse inscribed in its box; the **rectangle** (`shapeRect`), the box itself, its corners rounded by its corner radius (see "The corner radius of a rectangle is set with a slider"); the **diamond** (`shapeDiamond`), whose four vertices are the middles of the four sides of its box; and the **triangle** (`shapeTriangle`), an isosceles triangle with its apex at the middle of the top side of its box and its base along the bottom side, which the user turns to point it elsewhere (see `rotation`). They SHALL be created at their default size: 160 by 100 document units for the oval and the rectangle, 140 by 100 for the diamond and 120 by 104 for the triangle (an equilateral triangle of side 120 is 103.9 high). They are not unFIX symbols: `unfix/` defines none of them, their look is a choice of the editor and they carry no unFIX meaning (see `unfix/02-lire-le-schema.md`, which lists what the norm establishes). Each SHALL be a **free element** of `stacking-order` (rank 100), contained like an image (see "A free shape is a free element contained like an image"), resizable with a minimum of 20 by 20 document units, turned like a Post-it (see `rotation`), casting the shadow of every element (see `shape-shadows`), carrying a label (see "A free shape carries a label edited like a Crew label") and listed in no legend (see `legend`).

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
- **THEN** its figure is a rectangle at (300, 300) of 160 by 100 with corners of the default radius 4

### Requirement: A free shape is drawn black on white by default

The system SHALL draw a free shape with its style: a **stroke color**, a **fill color** or **no fill**, a **stroke width**, a **dash style** and, for kinds that support it, a **corner radius**. Each SHALL be an optional field of the shape (see "The style of a free shape travels in the file" in `document-file`) with a default given by its kind: the stroke `#000000`, the fill `#ffffff` for the oval, rectangle, diamond, triangle and Subprocess and `#000000` for Start, the medium width of 3, the dash style **solid**, the corner radius 4 for the rectangle and Subprocess, and a fill (no fill is off). The stroke width and the corner radius SHALL be document units: the outline of a free shape SHALL follow the zoom like the shape it bounds, so that a width of 3 is drawn 6 screen pixels wide at 200 %, unlike the outline of an unFIX element, which keeps its width on the screen. A shape that holds none of these fields SHALL be drawn with the defaults. A shape that holds one SHALL be drawn with it: its outline in its stroke color and its width, its fillable area in its fill color, or with no inside when it has no fill, its outline dashed for **dashed** and dotted for **dotted** with the patterns of "The stroke style is solid, dashed or dotted", and a kind that takes a corner radius with rounded corners of its radius, capped at half of its smaller side when it is drawn (the stored radius is kept). The fill of a free shape SHALL NOT darken or change its stroke, unlike the border of a Post-it. The corner radius SHALL be ignored by the oval, the diamond, the triangle and Start. The fields are set by the shape style bar (see "Selecting free shapes shows the shape style bar"), by a file or by the clipboard.

#### Scenario: A new free shape is black on white and solid
- **WHEN** the user creates a rectangle and reads its drawing and the document
- **THEN** its figure has the stroke `#000000`, the fill `#ffffff` for the oval, rectangle, diamond, triangle and Subprocess and `#000000` for Start, a stroke width of 3 document units, no dash pattern and corners of radius 4, and the shape holds no stroke, fill, stroke width, dash, radius or no fill field

#### Scenario: A style read from a file is drawn
- **WHEN** a `.ttufx` file is opened whose rectangle holds the stroke `#bf3a39`, the fill `#d6edfe`, the stroke width 5, the dash `dashed` and the radius 12
- **THEN** the rectangle is drawn with a red outline 5 wide and dashed, a light blue inside and rounded corners of radius 12

#### Scenario: The dotted style draws dots
- **WHEN** a `.ttufx` file is opened whose oval holds the dash `dotted`
- **THEN** the outline of the oval is drawn dotted, with round line ends and a pattern different from the dashed one

#### Scenario: A radius on another free shape is ignored
- **WHEN** a `.ttufx` file is opened whose diamond holds the radius 12
- **THEN** the diamond is drawn with its four sharp vertices, and the saved file still holds the radius 12

#### Scenario: The fill does not change the stroke
- **WHEN** a `.ttufx` file is opened whose triangle holds the fill `#ffe2df` and no stroke
- **THEN** the triangle is filled `#ffe2df` and its outline is `#000000`

#### Scenario: The outline of a free shape follows the zoom
- **WHEN** a rectangle of the medium width and a Crew bar lie on the board and the user zooms from 100 % to 200 %
- **THEN** the outline of the rectangle is drawn about 3 screen pixels wide and then about 6, while the outline of the Crew bar keeps its width on the screen

### Requirement: A drag with a shape tool draws the shape

The system SHALL draw a free shape when the user arms its tile, presses the canvas and moves the pointer 4 screen pixels or more: the press SHALL set one corner of the box of the new shape and the pointer the opposite corner, in any direction, the box being the rectangle between the two document points with a positive width and height (it is never mirrored). The shape SHALL be drawn at every move of the pointer, at the size of the dragged box, and SHALL NOT go below its minimum size of 20 by 20: a smaller box SHALL be grown to the minimum from the press corner, towards the pointer. The press and the drag SHALL neither select nor move whatever lies under the pointer, a shape included. On release the shape SHALL be created with the last box drawn, the tool SHALL be disarmed, the new shape SHALL be the only selected shape, its parent SHALL be the topmost container under its centre (see "A free shape is a free element contained like an image") and it SHALL go on top of the free stack. While the magnet is on (see `grid-snap`), the press corner and the pointer corner SHALL each land on the nearest grid point. A kind with a fixed drawing proportion SHALL extend from the press corner using that proportion, with only the press corner snapped when the magnet is on. The alignment guides SHALL NOT apply while drawing. Escape during the drag SHALL remove the shape being drawn, SHALL add no undo step, SHALL disarm the tool, as Escape does when a tool is armed, and SHALL ignore the rest of the gesture, the release included. The completed drawing SHALL be one undo step: undo SHALL remove the shape and redo SHALL give it back with the same id and the same box. The drawing SHALL be exact at every zoom and camera position. A press that becomes a drag with the tool of a kind that is not drawn by a drag SHALL still create nothing (see `shape-lifecycle`).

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

The system SHALL give a free shape its **canonical proportion** while Shift is held during the drag that draws it, with the fixed proportion taking precedence for a kind that has one: the oval SHALL become a **circle**, the rectangle a **square**, the diamond a **square box** (a square standing on a corner, its diagonals equal) Subprocess a **square** and the triangle **equilateral** (its height is its width times √3 / 2). The proportion, width over height, SHALL be data of the definition of the kind: 1 for the oval, the rectangle, the diamond, Start and Subprocess, 2 / √3 for the triangle. With Shift held, the width SHALL be the larger of the dragged width and the dragged height times the proportion, the height SHALL be the width divided by the proportion, and the box SHALL keep the press corner and extend towards the pointer. Shift SHALL be read at every move of the pointer, so that pressing or releasing it during the drag changes the box from then on, and the box of the release is the one created. While the magnet is on and Shift is held, only the press corner SHALL land on the grid. For these kinds Shift **forces** the proportion: it does not keep the proportion the box had, as it does for the other kinds (see `shape-resize`).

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

The system SHALL give a free shape its canonical proportion of "Shift forces the canonical proportion while drawing" when the user drags one of its corner handles with Shift held (see "Modifier keys while resizing" in `shape-resize`): the width SHALL be the larger of the width and the height that the pointer gives, the height times the proportion, and the height the width divided by the proportion, the opposite corner staying where it is, in the frame of the shape for a turned shape (see `rotation`). With Shift and Alt held, the centre SHALL stay where it is instead. Shift SHALL have no effect on an edge handle, as for every kind. A shape whose kind fixes its resize proportion SHALL use the fixed-ratio resize with or without Shift. The resize SHALL be one undo step and Escape SHALL give the shape its box back, as for every resize.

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

The system SHALL select a free shape that has a fill when the user clicks anywhere in its filled area, and within the hit margin of its outline: the inside of the ellipse of an oval, of the four sides of a diamond, of the three sides of a triangle and of a rectangle or Subprocess, and of the inner disc of Start. For Start, the outline is the outer circle and the annulus beyond the outline tolerance is open to pointer and region selection. A click in a corner of the box of an oval, a diamond or a triangle, outside its figure and beyond the hit margin, SHALL NOT select it and SHALL reach what lies behind it. A rectangle and a lasso SHALL touch a free shape when they cross or enclose its figure, and a region that only crosses the empty corners of its box SHALL leave it out. A turned shape SHALL be hit by its turned figure (see `rotation`). The selection outline SHALL follow the figure. A free shape with no fill is hit by its outline only (see "No fill makes a free shape transparent").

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

### Requirement: A free shape carries a label edited like a Crew label

The system SHALL let the user write in a free shape as in a Crew: a double click on the shape, or Enter while it is the only selected shape, SHALL open its text in the same editor overlay with the same text toolbar (see `rich-text` and `text-style`), and leaving the edit mode SHALL keep the text. The text SHALL be centred horizontally by default, for an inside label SHALL have the vertical alignment **middle** by default (see "The text sits at the top, the middle or the bottom of its text frame" in `text-box`), SHALL be black (`#000000`) by default, and SHALL be fitted between 8 and 16 document units at the largest whole size at which it fits, with the line height 1.3, as a label is (see "The text is fitted to the text box and never grows the shape" in `text-box`). For an inside label its default text area SHALL be the rectangle inscribed in the figure, as shares of the box given by the definition of the kind: the box for the rectangle and Subprocess; the box less 14.64 % of its width on the left and on the right and 14.64 % of its height at the top and at the bottom for the oval (the rectangle inscribed in the ellipse, of sides 1/√2 of the box); the middle half of the box, a quarter of each side removed on each side, for the diamond; and the lower half of the box less a quarter of its width on the left and on the right for the triangle. The label SHALL have the movable text box of `text-box` (see "A free shape has the text box of a label" there). A label SHALL never change the size of its shape: a text that does not fit at 8 SHALL be cut at the edge of its box. The font, the text color and any vertical alignment SHALL be chosen in the text toolbar of the open text, as for a Crew. The new shape SHALL NOT open its text when it is created.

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

### Requirement: Selecting free shapes shows the shape style bar

The system SHALL show the **shape style bar** when the selection holds one or more shapes and every selected shape is a free shape — a kind whose definition says that it is drawn by a drag (see `shape-definitions`), never a key —, the members of a selected group counting as selected shapes (see `groups`), no gesture is running (no drag, no resize, no rotation, no drawing, no rectangle and no lasso) and no text is open for editing. It SHALL be the same kind of floating toolbar as the Base toolbar and the Post-it toolbar (see `base-toolbar` and `post-it`), with the same placement and keyboard rules: placed above the box of the selected shapes (the union of their turned boxes), or below it when there is no room above, at least 12 screen pixels away from the edge it faces, kept inside the board, drawn in screen pixels so that its size does not follow the zoom, and following the shapes when the camera moves, after a move, a resize and a rotation. When the composition palette of `selection-composition` is shown above the same box (two or more units, or one selected group), the bar SHALL be placed below the box instead, and above that palette when there is no room below, so that the two never overlap. It SHALL hold, in this order: the stroke color button of "The stroke color is chosen among the fifteen swatches", the fill color button of "The fill color is chosen among the swatches and the light tones" and the no fill switch of "No fill makes a free shape transparent", a divider, the thickness button of "The thickness is chosen among three levels" and the stroke style button of "The stroke style is solid, dashed or dotted"; then, only when the selection holds at least one kind that supports a corner radius, a divider and the corner radius slider of "The corner radius of a rectangle is set with a slider" with its value; then, only when the selection is exactly one free shape that carries a text box, a divider and the reset button of "A shape with a text box offers to reset it" in `text-box`. Each control SHALL have an accessible name and a tooltip in the language of the interface (see `i18n`), and no control SHALL contain a visible word: the only text the bar draws is the number of the corner radius. A press on the bar SHALL NOT change the selection and SHALL NOT start a drag, a click or a selection on the board. The bar SHALL NOT be shown with no selection, when the selection holds a shape that is not a free shape, or while the text of a free shape is open (the text toolbar of `text-style` is shown then, and the bar is back when the edit mode ends). It SHALL carry `data-testid="shape-style-toolbar"` and SHALL be reachable and operable with the keyboard (Tab, then Enter or Space). Every sub-menu of the bar SHALL open in the secondary palette of "Every sub-menu of a toolbar opens in a secondary palette" in `shape-toolbar`, with its closing rules.

#### Scenario: The style bar appears for a selected rectangle
- **WHEN** the user clicks a rectangle
- **THEN** a bar with the test id `shape-style-toolbar` is shown above it, centred on it, holding the stroke color, the fill color, the no fill, the thickness and the stroke style controls and the corner radius slider, in that order, and the rectangle is the only selected shape

#### Scenario: The style bar appears for each free shape
- **WHEN** the user selects in turn an oval, a diamond and a triangle
- **THEN** the shape style bar is shown each time, with no corner radius slider

#### Scenario: The style bar appears for several free shapes
- **WHEN** the user clicks an oval and Shift-clicks a triangle
- **THEN** the shape style bar and the composition palette are both shown, the bar below the box of the two shapes, and the two do not overlap

#### Scenario: The style bar is not shown for a mixed selection
- **WHEN** the user clicks a rectangle and Shift-clicks a Post-it
- **THEN** no shape style bar is shown

#### Scenario: The style bar is not shown for another kind
- **WHEN** the user selects in turn a Crew bar, a Post-it and an image
- **THEN** no shape style bar is shown for any of them

#### Scenario: The radius slider shows only with a rectangle
- **WHEN** the user selects an oval, then Shift-clicks a rectangle
- **THEN** the first bar holds no corner radius slider, and the second holds one

#### Scenario: The style bar goes under the shapes when there is no room
- **WHEN** a rectangle lies at the top edge of the board and the user selects it
- **THEN** the bar is shown below it, inside the board, at least 12 screen pixels under its bottom edge

#### Scenario: The style bar hides during a drag and follows the shape
- **WHEN** the user presses a selected diamond and drags it
- **THEN** no shape style bar is shown during the drag, and it is shown again above the diamond at its new place after the release

#### Scenario: The style bar hides while the text is open
- **WHEN** the user double clicks a selected oval so that its text is open for editing
- **THEN** no shape style bar is shown, the text toolbar is shown, and the bar is back after the user leaves the edit mode

#### Scenario: A press on the style bar keeps the selection
- **WHEN** a triangle is selected and the user presses the padding of its shape style bar and drags 40 pixels
- **THEN** the triangle is still the only selected shape, it has not moved, and the bar is still shown

#### Scenario: The style bar works with the keyboard
- **WHEN** a rectangle is selected and the user presses Tab until the stroke color button has the focus, then presses Enter
- **THEN** the palette of stroke colors is open

#### Scenario: The style bar has no visible word
- **WHEN** the shape style bar of a rectangle is shown
- **THEN** each of its controls has an accessible name and a tooltip, no button contains visible text, and the only text of the bar is the number of the radius

#### Scenario: The style bar holds the reset button of a moved text box
- **WHEN** a rectangle holding "Plan" is selected, then the user moves its text box and looks at the bar again
- **THEN** the first bar holds no reset button, and the second holds the button `reset-text-box` as its last control

### Requirement: The fill color is chosen among the swatches and the light tones

The system SHALL offer the fill color of the selected free shapes through one icon-only button of the shape style bar, beside the no fill switch, that shows the current fill color, carries `data-testid="shape-fill"` and exposes whether its palette is open with `aria-expanded`. Pressing it SHALL open the palette that asks for a fill (see "The color palette holds three neutrals and twelve hues in a strong and a light tone" in `shape-toolbar`): the three neutrals and the twelve strong tones, then the block of the twelve light tones, each in the column of its strong tone. The marking SHALL follow the rule of the stroke: one swatch pressed when all selected shapes have the same effective fill and the palette offers it, none otherwise. The effective fill is the stored fill or the default of the kind. Pressing a swatch SHALL give that fill to every selected free shape, removing the field of each shape for which that color is the default, SHALL turn no fill off for every selected shape that had it, in the same step, and SHALL close the palette. The fill SHALL change neither the stroke, nor the width, nor the dash of a shape.

#### Scenario: The fill palette offers the light tones
- **WHEN** an oval is selected and the user presses the fill color button
- **THEN** the palette shows the fifteen swatches and the twelve light swatches, and the White swatch is the only one pressed

#### Scenario: Choosing a light tone fills the shape
- **WHEN** a rectangle is selected and the user chooses the Light blue swatch `color-d6edfe` in the fill palette
- **THEN** the inside of the rectangle is drawn `#d6edfe`, its outline is still `#000000`, and the document holds the fill `#d6edfe` for it

#### Scenario: White gives the default fill
- **WHEN** a triangle filled Light red is selected and the user chooses the White swatch
- **THEN** the triangle is filled `#ffffff` and the document holds no fill field for it

#### Scenario: Choosing a fill turns no fill off
- **WHEN** a diamond with no fill is selected and the user chooses the Light green swatch `color-d9f2d3`
- **THEN** the diamond is filled `#d9f2d3`, the no fill switch is off, and one undo gives the diamond with no fill back

### Requirement: No fill makes a free shape transparent

The system SHALL offer, beside the fill color button of the shape style bar, a **no fill** switch with `data-testid="shape-no-fill"`, `role="switch"` and `aria-checked` showing whether every selected shape has no fill. Turning it on SHALL give every selected free shape no fill; turning it off SHALL give their fill back, the fill each one holds or the default of its kind, since the fill color is kept while the shape has no fill. A free shape with no fill SHALL be **transparent**: its inside SHALL NOT be painted, so that the board and the shapes behind it show through; its stroke parts and its label SHALL be drawn as before, and its shadow SHALL follow its remaining figure (see `shape-shadows`). It SHALL be **hit by its outline only**: a click SHALL select it when the point lies within 4 screen pixels of its outline, or within half of its drawn stroke width when that is larger, which gives a band of about 8 screen pixels at every zoom, along its turned figure for a turned shape; a click elsewhere inside it SHALL reach what lies behind it, or select nothing on an empty board, so that the shapes and elements behind it stay selectable. Its label is not a hit area of its own: a double click on its outline SHALL open its text, and a click on the text of the selected shape SHALL select its text box as for every label (see `text-box`). A rectangle or a lasso SHALL touch a free shape with no fill when the region crosses or encloses its outline, and SHALL leave it out when the region lies wholly inside it. The switch SHALL change neither the stroke, nor the width, nor the dash, nor the radius.

#### Scenario: No fill shows what lies behind
- **WHEN** a rectangle lies over a Crew bar and the user selects the rectangle and turns the no fill switch on
- **THEN** the rectangle is drawn with its outline and no inside, the Crew bar is visible through it, the switch is checked, and the document holds `noFill` for the rectangle

#### Scenario: A click inside a shape with no fill reaches the shape behind
- **WHEN** an oval with no fill lies over a Crew bar and the user clicks the middle of the oval, on the Crew bar
- **THEN** the Crew bar is the only selected shape

#### Scenario: A click inside a shape with no fill on an empty board selects nothing
- **WHEN** a rectangle of 160 by 100 with no fill lies at (300, 300) on an empty board at 100 % zoom and the user clicks (380, 350)
- **THEN** no shape is selected

#### Scenario: A click on the outline selects a shape with no fill
- **WHEN** a rectangle of 160 by 100 with no fill lies at (300, 300) at 100 % zoom and the user clicks (303, 350), then the empty canvas, then (310, 350)
- **THEN** the first click selects the rectangle, and the last click selects nothing

#### Scenario: The outline band keeps its screen width at another zoom
- **WHEN** a rectangle of the medium width with no fill lies at (300, 300) and the camera is at 200 %, and the user clicks 3 screen pixels inside its left edge, then the empty canvas, then 7 screen pixels inside its left edge
- **THEN** the first click selects the rectangle and the last click selects nothing

#### Scenario: A rectangle inside a shape with no fill leaves it out
- **WHEN** an oval of 160 by 100 with no fill lies at (300, 300) and the user drags a selection rectangle from (350, 330) to (410, 370), wholly inside the oval
- **THEN** no shape is selected, and a selection rectangle from (280, 330) to (410, 370), which crosses its outline, selects the oval

#### Scenario: The shadow of a shape with no fill is the shadow of its outline
- **WHEN** the shadows switch is on and a triangle with no fill is drawn
- **THEN** the body of the triangle that carries the shadow has no fill and keeps its stroke, so that the shadow follows the outline only

#### Scenario: Turning the fill back on gives the fill back
- **WHEN** a rectangle filled Light violet `#ece5fe` is given no fill and then the user turns the switch off
- **THEN** the rectangle is filled `#ece5fe` again and the document holds no `noFill` for it

#### Scenario: A shape with no fill keeps its label
- **WHEN** a rectangle holding "Zone" is given no fill and the user double clicks its outline
- **THEN** "Zone" is drawn centred in the rectangle before the double click, and the double click opens its text for editing

### Requirement: The corner radius of a rectangle is set with a slider

The system SHALL offer the corner radius of the selected rectangles and subprocesses through a slider of the shape style bar, shown only when the selection holds at least one kind that takes a radius: a native range input with `data-testid="shape-radius"`, from 0 to 32 document units by steps of 1, with an accessible name and a tooltip, and its value displayed beside it as a number (`data-testid="shape-radius-value"`). The slider SHALL show the radius of the first selected shape that takes a radius, 4 when it holds none; 0 SHALL give square corners. Moving the slider SHALL give its value to every rectangle and subprocess of the selection, and to no oval, diamond, triangle or Start of it, and SHALL draw the new corners at once, while the slider is dragged; the radius 4 SHALL remove the field. The radius SHALL be capped at half of the smaller side of the shape when it is drawn, on the board and in the exports, while the stored value and the value of the slider stay as chosen, so that a rectangle made larger shows the whole radius again. A drag of the slider, from the press to the release, SHALL be **one undo step**, whatever the number of values it passes through; each change made with the keyboard (an arrow key, Page Up, Page Down, Home or End) SHALL be one undo step. The slider SHALL be reachable and operable with the keyboard as a native range input is.

#### Scenario: The slider goes from 0 to 32 with 4 by default
- **WHEN** a new rectangle is selected
- **THEN** the slider has the minimum 0, the maximum 32, the step 1 and the value 4, the displayed value is "4", and the rectangle is drawn with corners of radius 4

#### Scenario: Dragging the slider rounds the corners live
- **WHEN** a rectangle of 160 by 100 is selected and the user drags the thumb of the slider towards 20 and holds it there before releasing
- **THEN** the corners of the rectangle are drawn with the radius 20 before the release, the displayed value is "20", and after the release the document holds the radius 20

#### Scenario: A drag of the slider is one undo step
- **WHEN** the user drags the slider of a selected rectangle from 4 to 20 through several values, releases it, presses undo once and then redo once
- **THEN** the undo gives the rectangle the radius 4 and the redo the radius 20, the history having added one step for the drag

#### Scenario: Zero gives square corners
- **WHEN** a rectangle is selected and the user sets the slider to 0
- **THEN** the rectangle is drawn with square corners and the document holds the radius 0 for it

#### Scenario: The radius is capped at half of the smaller side
- **WHEN** a rectangle of 40 by 20 is selected and the user sets the slider to 32
- **THEN** the rectangle is drawn with corners of radius 10, the slider and the displayed value say 32, the document holds the radius 32, and after the rectangle is resized to 160 by 100 its corners are drawn with the radius 32

#### Scenario: The slider works with the keyboard
- **WHEN** a rectangle is selected, the user presses Tab until the slider has the focus and presses the right arrow key twice, then presses undo once
- **THEN** the radius is 6 after the two key presses, and 5 after the undo

#### Scenario: The slider changes only the rectangles of the selection
- **WHEN** a rectangle and an oval are selected and the user sets the slider to 12
- **THEN** the rectangle holds the radius 12 and the oval holds no radius field

### Requirement: The style bar applies to every free shape of the selection

The system SHALL apply each choice of the shape style bar — a stroke color, a fill color, no fill on or off, a thickness, a stroke style, a corner radius — to every free shape of the selection at once (the radius to its rectangles and subprocesses), as **one** undo step for all of them, and SHALL keep the selection as it was. A choice that leaves every selected shape as it was (the value each already holds) SHALL change nothing and SHALL add no undo step. A choice that gives a field the default of the kind SHALL remove the field from the shape, so that the document holds only what differs from the defaults (see `document-file`). The marking of a control SHALL show a value only when every selected shape shares it, and a button that shows a color SHALL show the color of the first selected shape. A choice SHALL change neither the kind, the position, the size, the angle, the text, the text box, the parent, the group nor the place in the paint order of a shape.

#### Scenario: A stroke color applies to every selected shape
- **WHEN** an oval, a rectangle and a triangle are selected and the user chooses the Red stroke swatch
- **THEN** the three outlines are drawn `#bf3a39`, and the three shapes are still selected

#### Scenario: Mixed values press no entry
- **WHEN** a thin oval and a thick triangle are selected and the user opens the thickness palette
- **THEN** no entry of the palette is pressed

#### Scenario: One undo gives every shape its own style back
- **WHEN** an oval with a red stroke and a triangle with a blue stroke are selected, the user chooses the Green stroke swatch and presses undo once
- **THEN** the oval is red again and the triangle blue again, and one redo makes both green

#### Scenario: A selected group of free shapes takes the style
- **WHEN** a rectangle and a diamond are grouped, the user clicks the group and chooses the dotted entry of the stroke style palette
- **THEN** both outlines are dotted and the group is still selected

#### Scenario: Choosing the value every shape holds adds no step
- **WHEN** two dashed ovals are selected, the user chooses the dashed entry again and presses undo once
- **THEN** the undo reverts the step before the choice, not a step for the same style

### Requirement: The label of a free shape takes an imposed text size

The system SHALL let the label of a free shape hold an imposed text size (see `text-style`), chosen in the formatting toolbar of its open label (see `rich-text`) or, for several selected shapes, in the composition palette (see `selection-composition`). A label at an imposed size SHALL be drawn at that size and SHALL NOT be fitted to its text box; when it does not fit, it SHALL be drawn beyond its text box and beyond the figure, visible and never clipped, on the board and in the exports, and the shape SHALL keep its size, its stroke, its fill and its corner radius (see "The text is fitted to the text box and never grows the shape" in `text-box`). The size SHALL be copied, pasted, duplicated, saved and opened with the shape (see "A free shape is copied, pasted, duplicated, saved and opened whole").

#### Scenario: A free shape label is drawn at its imposed size
- **WHEN** the user opens the label of a rectangle holding "Go", types 40 in the size field of the toolbar, presses Enter and then Escape
- **THEN** "Go" is drawn at 40 in the rectangle and the rectangle holds the size 40

#### Scenario: A free shape label overflows its figure and is not clipped
- **WHEN** a diamond of 140 by 100 holds a sentence of twelve words and the user gives it the size 30
- **THEN** the label is drawn at 30, the lines that lie outside the diamond are drawn and visible, and the diamond is still 140 by 100

## ADDED Requirements

### Requirement: Start is a ring with a fillable disc

The system SHALL offer Start (`shapeStart`) as a free shape with a circular outline and a concentric fillable disc. The default outer and inner diameters SHALL be 64 and 40 document units. The inner diameter SHALL stay five eighths of the outer diameter. The annulus SHALL stay transparent. The normal free-shape stroke controls SHALL style the outline and the fill controls SHALL style only the disc.

#### Scenario: Clicking places Start at its default size
- **WHEN** the user arms Start and clicks the empty canvas with the magnet off
- **THEN** a 64 by 64 Start is centred on the click and selected, with a circular black outline, a centred black disc 40 units in diameter, a transparent annulus and no label

#### Scenario: Drawing and resizing keep Start circular
- **WHEN** the user draws Start with an unequal drag with the magnet off and then drags one edge handle without Shift
- **THEN** the draw anchors at the press corner, both completed boxes are square and the disc remains concentric with a diameter of five eighths of the outer diameter

#### Scenario: Start picks on its painted figure
- **WHEN** Start is above a rectangle and the user clicks its disc, then clicks in its annulus away from both painted parts, and finally drags a small selection rectangle wholly in that same clear area
- **THEN** the first click selects Start, the second click selects the rectangle underneath, and the selection rectangle leaves Start out

#### Scenario: Fill affects only the disc of Start
- **WHEN** the user selects an unstyled Start, opens its fill palette, chooses a light color, turns No fill on and off, and chooses Black again
- **THEN** Black is initially marked, the light color paints only the disc, No fill hides the disc and turning it off restores the light color, and choosing Black restores the definition default without storing a fill override

### Requirement: Subprocess is a rectangle with two inset lines

The system SHALL offer Subprocess (`shapeSubprocess`) as a 160 by 100 free shape by default. It SHALL draw the rectangle and two upright lines spanning its interior, one 5 document units inboard of each vertical edge. The distance SHALL stay fixed when the shape is resized and scale with the camera. The rectangle's free-shape controls SHALL apply, with the stroke color, width and dash style shared by the outline and both lines.

#### Scenario: Clicking places Subprocess at its default size
- **WHEN** the user arms Subprocess and clicks the empty canvas with the magnet off
- **THEN** a 160 by 100 Subprocess is centred on the click and selected, with a white fill, a black rectangle and two upright black lines each 5 units inboard of its edge

#### Scenario: Subprocess keeps the insets while it is resized and zoomed
- **WHEN** the user draws a Subprocess by dragging at 100 percent zoom with the magnet off, resizes it using a side handle and zooms to 200 percent
- **THEN** the drawing follows the two drag corners, the resize follows the rectangle's rules, and each line stays 5 document units from its edge, 5 screen pixels at 100 percent and 10 at 200 percent

#### Scenario: Subprocess uses the rectangle style controls
- **WHEN** the user selects a Subprocess, changes the outline color, thickness and dash, chooses a fill, drags the radius slider and turns No fill on
- **THEN** the outline and the two lines share the chosen stroke, the corners and line ends follow the chosen radius, the chosen fill paints the rectangle until No fill is turned on, and all three stroke parts remain visible

### Requirement: Flowchart labels use their symbol placement

The system SHALL allow an optional editable label for either symbol through the free-shape editor. Start SHALL place its label centred below the outer circle using the avatar-style field and gap. Subprocess SHALL use the rectangle's inside label area and default alignment. Editing and clearing either label SHALL preserve the figure size.

#### Scenario: Start opens a label below its circle
- **WHEN** the user double-clicks a new Start, writes a label, leaves the editor, moves and resizes the shape and finally clears the label
- **THEN** the label is displayed centred under the outer circle and follows the moved and resized circle, and clearing it removes the visible text without changing the disc

#### Scenario: Subprocess opens a label inside its rectangle
- **WHEN** the user selects a Subprocess, presses Enter, types a short label and leaves the editor
- **THEN** the label is centred inside the rectangle with the same default alignment as the rectangle's label

### Requirement: Flowchart symbols survive clipboard and export

The system SHALL copy and paste both kinds through the existing shape clipboard with their geometry, text and optional style. The SVG and image exports SHALL preserve the drawn compound figures, transparency, label placement and effective text size, including the label below Start within the export bounds.

#### Scenario: Clipboard paste preserves both flowchart symbols
- **WHEN** the user labels and styles a Start and a Subprocess and copies and pastes them together
- **THEN** each pasted shape has a new id and retains its kind, dimensions, text, label placement and style

#### Scenario: SVG export includes the drawings and both labels
- **WHEN** the user exports a selection of a labelled Start and Subprocess as SVG
- **THEN** the file has the transparent annulus, the centred disc, both inset lines and both labels in their drawn positions, including the label below Start within its bounds

#### Scenario: Image export includes the drawings and both labels
- **WHEN** the user exports the same kind of selection as PNG with a transparent background and shadows off
- **THEN** the image shows the visible circle, disc and lines, the annulus shows the transparent background and neither label is clipped
