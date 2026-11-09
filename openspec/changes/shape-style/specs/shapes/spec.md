## MODIFIED Requirements

### Requirement: The four free shapes are four kinds of one table

The system SHALL offer four free shapes, each a kind of the table of definitions (see `shape-definitions`) and a row of it, with no rule that reads its key: the **oval** (`shapeOval`), an ellipse inscribed in its box; the **rectangle** (`shapeRect`), the box itself, its corners rounded by its corner radius (see "The corner radius of a rectangle is set with a slider"); the **diamond** (`shapeDiamond`), whose four vertices are the middles of the four sides of its box; and the **triangle** (`shapeTriangle`), an isosceles triangle with its apex at the middle of the top side of its box and its base along the bottom side, which the user turns to point it elsewhere (see `rotation`). They SHALL be created at their default size: 160 by 100 document units for the oval and the rectangle, 140 by 100 for the diamond and 120 by 104 for the triangle (an equilateral triangle of side 120 is 103.9 high). They are not unFIX symbols: `unfix/` defines none of them, their look is a choice of the editor and they carry no unFIX meaning (see `unfix/02-lire-le-schema.md`, which lists what the norm establishes). Each SHALL be a **free element** of `stacking-order` (rank 100), contained like an image (see "A free shape is a free element contained like an image"), resizable with a minimum of 20 by 20 document units, turned like a Post-it (see `rotation`), casting the shadow of every element (see `shape-shadows`), carrying a label (see "A free shape carries a label edited like a Crew label") and listed in no legend (see `legend`).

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

The system SHALL draw a free shape with its style: a **stroke color**, a **fill color** or **no fill**, a **stroke width**, a **dash style** and, for the rectangle only, a **corner radius**. Each SHALL be an optional field of the shape (see "The style of a free shape travels in the file" in `document-file`) with a default given by its kind: the stroke `#000000`, the fill `#ffffff`, the medium width of 3, the dash style **solid**, the corner radius 4 for the rectangle, and a fill (no fill is off). The stroke width and the corner radius SHALL be document units: the outline of a free shape SHALL follow the zoom like the shape it bounds, so that a width of 3 is drawn 6 screen pixels wide at 200 %, unlike the outline of an unFIX element, which keeps its width on the screen. A shape that holds none of these fields SHALL be drawn with the defaults. A shape that holds one SHALL be drawn with it: its outline in its stroke color and its width, its inside in its fill color, or with no inside when it has no fill, its outline dashed for **dashed** and dotted for **dotted** with the patterns of "The stroke style is solid, dashed or dotted", and a rectangle with rounded corners of its radius, capped at half of its smaller side when it is drawn (the stored radius is kept). The fill of a free shape SHALL NOT darken or change its stroke, unlike the border of a Post-it. The corner radius SHALL be ignored by the oval, the diamond and the triangle. The fields are set by the shape style bar (see "Selecting free shapes shows the shape style bar"), by a file or by the clipboard.

#### Scenario: A new free shape is black on white and solid
- **WHEN** the user creates a rectangle and reads its drawing and the document
- **THEN** its figure has the stroke `#000000`, the fill `#ffffff`, a stroke width of 3 document units, no dash pattern and corners of radius 4, and the shape holds no stroke, fill, stroke width, dash, radius or no fill field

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

### Requirement: A free shape is hit on its whole filled figure

The system SHALL select a free shape that has a fill when the user clicks anywhere inside its figure, and within the hit margin of its outline: the inside of the ellipse of an oval, of the four sides of a diamond, of the three sides of a triangle and of the box of a rectangle. A click in a corner of the box of an oval, a diamond or a triangle, outside its figure and beyond the hit margin, SHALL NOT select it and SHALL reach what lies behind it. A rectangle and a lasso SHALL touch a free shape when they cross or enclose its figure, and a region that only crosses the empty corners of its box SHALL leave it out. A turned shape SHALL be hit by its turned figure (see `rotation`). The selection outline SHALL follow the figure. A free shape with no fill is hit by its outline only (see "No fill makes a free shape transparent").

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

### Requirement: Every gesture on a free shape is one undo step

The system SHALL record each gesture of the user on a free shape as one undo step, with undo giving back the state before the gesture and redo the state after it, by the keyboard shortcuts of `undo-redo`: the creation by a click, the drawing by a drag (Shift or not), a move, a resize (Shift or not), a rotation (see `rotation`), an edit session of its text, a move or a resize of its text box, an Arrange command, a deletion, a paste, a duplicate, and each choice of the shape style bar (see "Every style change is one undo step"). Arming a tile, selecting a shape, selecting its text box and opening or closing a palette of the shape style bar SHALL NOT be undo steps. Escape during a gesture SHALL add no step.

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

The system SHALL treat a free shape like any shape for the clipboard (see `clipboard`), the duplicate and the file (see `document-file`): a copy, a paste, a cut, a duplicate and an Alt drag SHALL keep its kind, its size, its angle, its text, its font, its text color, its vertical alignment, its text box and every style field it holds, no fill included, and SHALL give the copy a new id, a place by the rules of the paste and the parent its centre calls for; a save and an open SHALL give it back field for field. The format version SHALL NOT change.

#### Scenario: A duplicate keeps the text, the angle and the style
- **WHEN** a rectangle holding "Plan", turned by 30 degrees and holding the stroke `#bf3a39`, is selected and the user presses the duplicate shortcut
- **THEN** the copy is a rectangle with a new id, the same size, the text "Plan", the angle 30 and the stroke `#bf3a39`

#### Scenario: Copy and paste keep the kind and the text
- **WHEN** the user copies a triangle holding "Risk" and pastes it
- **THEN** the document holds two triangles holding "Risk" with different ids

#### Scenario: The four free shapes survive a save and an open
- **WHEN** the document holds an oval holding "A", a rectangle turned by 45 degrees, a diamond with the middle alignment changed to bottom and a triangle whose text box was moved, the user saves, and the file is opened in a new window
- **THEN** the new window holds the four shapes with the same kinds, places, sizes, texts, angle, vertical alignment and text box, drawn as before the save

#### Scenario: Copy and paste keep the style
- **WHEN** the user gives an oval the stroke Red `#bf3a39`, the fill Light green `#d9f2d3`, the thick width and the dotted style in the shape style bar, copies it and pastes it
- **THEN** the pasted oval has a new id and is drawn with the same stroke, fill, width and dotted outline, and the document holds the same style fields for both ovals

#### Scenario: Duplicate keeps no fill and the radius
- **WHEN** the user gives a rectangle no fill and the corner radius 20 in the shape style bar and presses the duplicate shortcut
- **THEN** the copy is a rectangle with no fill and the corner radius 20

#### Scenario: The style chosen in the bar survives a save and an open
- **WHEN** the user gives a rectangle the stroke Violet `#6c3faf`, no fill, the thin width, the dashed style and the radius 0 in the shape style bar, saves, and opens the file in a new window
- **THEN** the new window draws the rectangle with a violet, thin, dashed outline, no fill and square corners, and its shape style bar shows those choices

## ADDED Requirements

### Requirement: Selecting free shapes shows the shape style bar

The system SHALL show the **shape style bar** when the selection holds one or more shapes and every selected shape is a free shape — a kind whose definition says that it is drawn by a drag (see `shape-definitions`), never a key —, the members of a selected group counting as selected shapes (see `groups`), no gesture is running (no drag, no resize, no rotation, no drawing, no rectangle and no lasso) and no text is open for editing. It SHALL be the same kind of floating toolbar as the Base toolbar and the Post-it toolbar (see `base-toolbar` and `post-it`), with the same placement and keyboard rules: placed above the box of the selected shapes (the union of their turned boxes), or below it when there is no room above, at least 12 screen pixels away from the edge it faces, kept inside the board, drawn in screen pixels so that its size does not follow the zoom, and following the shapes when the camera moves, after a move, a resize and a rotation. When the composition palette of `selection-composition` is shown above the same box (two or more units, or one selected group), the bar SHALL be placed below the box instead, and above that palette when there is no room below, so that the two never overlap. It SHALL hold, in this order: the stroke color button of "The stroke color is chosen among the fifteen swatches", the fill color button of "The fill color is chosen among the swatches and the light tones" and the no fill switch of "No fill makes a free shape transparent", a divider, the thickness button of "The thickness is chosen among three levels" and the stroke style button of "The stroke style is solid, dashed or dotted"; then, only when the selection holds at least one rectangle, a divider and the corner radius slider of "The corner radius of a rectangle is set with a slider" with its value; then, only when the selection is exactly one free shape that carries a text box, a divider and the reset button of "A shape with a text box offers to reset it" in `text-box`. Each control SHALL have an accessible name and a tooltip in the language of the interface (see `i18n`), and no control SHALL contain a visible word: the only text the bar draws is the number of the corner radius. A press on the bar SHALL NOT change the selection and SHALL NOT start a drag, a click or a selection on the board. The bar SHALL NOT be shown with no selection, when the selection holds a shape that is not a free shape, or while the text of a free shape is open (the text toolbar of `text-style` is shown then, and the bar is back when the edit mode ends). It SHALL carry `data-testid="shape-style-toolbar"` and SHALL be reachable and operable with the keyboard (Tab, then Enter or Space). Every sub-menu of the bar SHALL open in the secondary palette of "Every sub-menu of a toolbar opens in a secondary palette" in `shape-toolbar`, with its closing rules.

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

### Requirement: The stroke color is chosen among the fifteen swatches

The system SHALL offer the stroke color of the selected free shapes through one icon-only button of the shape style bar that shows the current stroke color, carries `data-testid="shape-stroke"` and exposes whether its palette is open with `aria-expanded`. Pressing it SHALL open the fifteen swatches of the shared palette (see "The color palette holds three neutrals and twelve hues in a strong and a light tone" in `shape-toolbar`), the three neutrals then the twelve strong tones, five columns by three rows, and no light tone. Exactly one swatch SHALL be pressed when every selected shape holds the same stroke and the palette offers it, Black when they hold none; no swatch SHALL be pressed when the selected shapes hold different strokes or a color the palette does not offer, which is kept and drawn unchanged. Pressing a swatch SHALL give that stroke to every selected free shape, Black removing the field, which is the default, and SHALL close the palette. The stroke color SHALL change neither the fill, nor the width, nor the dash, nor the text color of a shape.

#### Scenario: The stroke palette shows the fifteen swatches
- **WHEN** a rectangle is selected and the user presses the stroke color button
- **THEN** the palette shows the fifteen swatches from `color-000000` to `color-b63a79` and no light tone, and the Black swatch is the only one pressed

#### Scenario: Choosing a stroke colors the outline
- **WHEN** a diamond is selected and the user presses the stroke color button then the Blue swatch
- **THEN** the outline of the diamond is drawn `#0470a5`, its inside is still `#ffffff`, the document holds the stroke `#0470a5` for it, and the palette is closed

#### Scenario: Black gives the default stroke
- **WHEN** an oval whose stroke is Blue is selected and the user chooses the Black swatch
- **THEN** the outline is drawn `#000000` and the document holds no stroke field for the oval

#### Scenario: A stroke outside the palette keeps no swatch pressed
- **WHEN** a `.ttufx` file whose triangle holds the stroke `#123456` is opened, the triangle is selected and the stroke palette is opened
- **THEN** the outline is drawn `#123456` and no swatch is pressed, Black included

### Requirement: The fill color is chosen among the swatches and the light tones

The system SHALL offer the fill color of the selected free shapes through one icon-only button of the shape style bar, beside the no fill switch, that shows the current fill color, carries `data-testid="shape-fill"` and exposes whether its palette is open with `aria-expanded`. Pressing it SHALL open the palette that asks for a fill (see "The color palette holds three neutrals and twelve hues in a strong and a light tone" in `shape-toolbar`): the three neutrals and the twelve strong tones, then the block of the twelve light tones, each in the column of its strong tone. The marking SHALL follow the rule of the stroke: one swatch pressed when every selected shape holds the same fill that the palette offers, White when they hold none, none otherwise. Pressing a swatch SHALL give that fill to every selected free shape, White removing the field, which is the default, SHALL turn no fill off for every selected shape that had it, in the same step, and SHALL close the palette. The fill SHALL change neither the stroke, nor the width, nor the dash of a shape.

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

The system SHALL offer, beside the fill color button of the shape style bar, a **no fill** switch with `data-testid="shape-no-fill"`, `role="switch"` and `aria-checked` showing whether every selected shape has no fill. Turning it on SHALL give every selected free shape no fill; turning it off SHALL give their fill back, the fill each one holds or the default white, since the fill color is kept while the shape has no fill. A free shape with no fill SHALL be **transparent**: its inside SHALL NOT be painted, so that the board and the shapes behind it show through; its outline and its label SHALL be drawn as before, and its shadow SHALL be the shadow of its outline (see `shape-shadows`). It SHALL be **hit by its outline only**: a click SHALL select it when the point lies within 4 screen pixels of its outline, or within half of its drawn stroke width when that is larger, which gives a band of about 8 screen pixels at every zoom, along its turned figure for a turned shape; a click elsewhere inside it SHALL reach what lies behind it, or select nothing on an empty board, so that the shapes and elements behind it stay selectable. Its label is not a hit area of its own: a double click on its outline SHALL open its text, and a click on the text of the selected shape SHALL select its text box as for every label (see `text-box`). A rectangle or a lasso SHALL touch a free shape with no fill when the region crosses or encloses its outline, and SHALL leave it out when the region lies wholly inside it. The switch SHALL change neither the stroke, nor the width, nor the dash, nor the radius.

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

### Requirement: The thickness is chosen among three levels

The system SHALL offer the stroke width of the selected free shapes through one icon-only button of the shape style bar, `data-testid="shape-thickness"`, that opens a palette `thickness-palette` of three entries, in this order: **thin** (`thickness-thin`, width 1.5), **medium** (`thickness-medium`, width 3, the default) and **thick** (`thickness-thick`, width 5), in document units (see "A free shape is drawn black on white by default"). Each entry SHALL be drawn as a line of its width, with no visible word, and SHALL expose with `aria-pressed` whether every selected shape has that width, medium when they hold none; no entry SHALL be pressed when the selected shapes have different widths or a width that is none of the three (from a file), which is kept and drawn. Choosing an entry SHALL give that width to every selected free shape, medium removing the field, and SHALL close the palette. The dash pattern SHALL follow the new width (see "The stroke style is solid, dashed or dotted").

#### Scenario: The three thicknesses are in order
- **WHEN** a new rectangle is selected and the user opens the thickness palette
- **THEN** it holds `thickness-thin`, `thickness-medium` and `thickness-thick` in that order, and medium is the only one pressed

#### Scenario: Choosing thick widens the outline
- **WHEN** an oval is selected at 100 % zoom and the user chooses the thick entry
- **THEN** the outline of the oval has the width 5 and is drawn about 5 screen pixels wide, and the document holds the stroke width 5 for it

#### Scenario: Choosing thin narrows the outline
- **WHEN** a triangle is selected and the user chooses the thin entry
- **THEN** the outline of the triangle has the width 1.5, and the document holds the stroke width 1.5 for it

#### Scenario: Medium gives the default width
- **WHEN** a diamond of the thick width is selected and the user chooses the medium entry
- **THEN** the outline has the width 3 and the document holds no stroke width field for the diamond

#### Scenario: A width outside the levels keeps no entry pressed
- **WHEN** a `.ttufx` file whose rectangle holds the stroke width 4 is opened, the rectangle is selected and the thickness palette is opened
- **THEN** the outline has the width 4 and no entry is pressed

### Requirement: The stroke style is solid, dashed or dotted

The system SHALL offer the dash style of the selected free shapes through one icon-only button of the shape style bar, `data-testid="shape-dash"`, that opens a palette `dash-palette` of three entries, in this order: **solid** (`dash-solid`, the default), **dashed** (`dash-dashed`) and **dotted** (`dash-dotted`). Each entry SHALL be drawn as a line in its style, with no visible word, and SHALL expose with `aria-pressed` whether every selected shape has that style, solid when they hold none; no entry SHALL be pressed when the selected shapes have different styles. Choosing an entry SHALL give that style to every selected free shape, solid removing the field, and SHALL close the palette. The patterns SHALL be held in **one constant of the interface**, shared with the stroke styles of the connectors of a later change (`connector-style`), which SHALL offer the same three styles from it: **dashed** is a dash of 10 then a gap of 6, **dotted** a dash of 1 then a gap of 4 with round line ends, which draws round dots, both lengths in multiples of the stroke width, so that the pattern scales with the thickness: at the medium width 3, dashed is `30 18` and dotted `3 12`; at the thick width 5, dashed is `50 30`. A solid line SHALL have no dash pattern.

#### Scenario: The three stroke styles are in order
- **WHEN** a new oval is selected and the user opens the stroke style palette
- **THEN** it holds `dash-solid`, `dash-dashed` and `dash-dotted` in that order, and solid is the only one pressed

#### Scenario: Dashed draws dashes scaled with the thickness
- **WHEN** a rectangle of the medium width is selected and the user chooses the dashed entry, then the thick entry of the thickness palette
- **THEN** the outline has the dash pattern `30 18` with flat line ends, then `50 30`, and the document holds the dash `dashed` for it

#### Scenario: Dotted draws round dots
- **WHEN** a triangle of the medium width is selected and the user chooses the dotted entry
- **THEN** the outline has the dash pattern `3 12` and round line ends, and the document holds the dash `dotted` for it

#### Scenario: Solid gives the default style
- **WHEN** a dashed diamond is selected and the user chooses the solid entry
- **THEN** the outline has no dash pattern and the document holds no dash field for the diamond

#### Scenario: The patterns come from one constant
- **WHEN** the unit tests read the constant of the stroke styles and the attributes the figure of a free shape gets for each style at the widths 1.5, 3 and 5
- **THEN** the constant holds solid with no pattern, dashed with 10 and 6, dotted with 1 and 4 and round ends, and every figure pattern is the pattern of the constant multiplied by the width

### Requirement: The corner radius of a rectangle is set with a slider

The system SHALL offer the corner radius of the selected rectangles through a slider of the shape style bar, shown only when the selection holds at least one rectangle: a native range input with `data-testid="shape-radius"`, from 0 to 32 document units by steps of 1, with an accessible name and a tooltip, and its value displayed beside it as a number (`data-testid="shape-radius-value"`). The slider SHALL show the radius of the first selected rectangle, 4 when it holds none; 0 SHALL give square corners. Moving the slider SHALL give its value to every rectangle of the selection, and to no oval, diamond or triangle of it, and SHALL draw the new corners at once, while the slider is dragged; the radius 4 SHALL remove the field. The radius SHALL be capped at half of the smaller side of the rectangle when it is drawn, on the board and in the exports, while the stored value and the value of the slider stay as chosen, so that a rectangle made larger shows the whole radius again. A drag of the slider, from the press to the release, SHALL be **one undo step**, whatever the number of values it passes through; each change made with the keyboard (an arrow key, Page Up, Page Down, Home or End) SHALL be one undo step. The slider SHALL be reachable and operable with the keyboard as a native range input is.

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

The system SHALL apply each choice of the shape style bar — a stroke color, a fill color, no fill on or off, a thickness, a stroke style, a corner radius — to every free shape of the selection at once (the radius to its rectangles only), as **one** undo step for all of them, and SHALL keep the selection as it was. A choice that leaves every selected shape as it was (the value each already holds) SHALL change nothing and SHALL add no undo step. A choice that gives a field the default of the kind SHALL remove the field from the shape, so that the document holds only what differs from the defaults (see `document-file`). The marking of a control SHALL show a value only when every selected shape shares it, and a button that shows a color SHALL show the color of the first selected shape. A choice SHALL change neither the kind, the position, the size, the angle, the text, the text box, the parent, the group nor the place in the paint order of a shape.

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

### Requirement: Every style change is one undo step

The system SHALL record each choice of the shape style bar as one undo step, with undo giving every selected shape the style it had before the choice and redo the style after it, by the keyboard shortcuts of `undo-redo`: a stroke color, a fill color, turning no fill on or off, a thickness, a stroke style, a drag of the corner radius slider, a change of the slider with the keyboard, and the reset of a text box. Opening or closing a palette of the bar, pressing a button without a choice and moving the focus SHALL NOT be undo steps. Undo and redo SHALL keep the shapes drawn with the style they restore, and the bar, while shown, SHALL mark the restored values.

#### Scenario: Choosing a stroke color is one undo step
- **WHEN** the user gives a rectangle the Violet stroke, presses undo once and then redo once
- **THEN** the undo draws the outline `#000000` and the redo `#6c3faf`

#### Scenario: Choosing a fill color is one undo step
- **WHEN** the user gives an oval the Light orange fill `#fee3d4`, presses undo once and then redo once
- **THEN** the undo fills the oval `#ffffff` and the redo `#fee3d4`

#### Scenario: Turning no fill on is one undo step
- **WHEN** the user turns no fill on for a diamond, presses undo once and then redo once
- **THEN** the undo fills the diamond again and the redo makes it transparent again

#### Scenario: Choosing a thickness is one undo step
- **WHEN** the user gives a triangle the thick width, presses undo once and then redo once
- **THEN** the undo gives the outline the width 3 and the redo the width 5

#### Scenario: Choosing a stroke style is one undo step
- **WHEN** the user gives an oval the dotted style, presses undo once and then redo once
- **THEN** the undo draws the outline solid and the redo dotted

#### Scenario: Opening and closing a palette adds no step
- **WHEN** the user draws a rectangle, opens and closes each palette of its shape style bar with Escape, and presses undo once
- **THEN** the rectangle is gone: the undo reverted its drawing, the palettes having added no step
