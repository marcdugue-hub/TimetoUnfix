## MODIFIED Requirements

### Requirement: A connector is drawn black, 2 wide and solid by default

The system SHALL draw a connector as an open line through its route — straight segments through the points of an elbow or a straight route, one cubic curve for a curve route (see "The curve route leaves each anchor perpendicular to its side") —, with no fill, with the stroke color, the stroke width in document units and the dash style of the shape when it holds them, read from the same optional fields as a free shape (`stroke`, `strokeWidth`, `dash`, see "The style of a free shape travels in the file" in `document-file`), and otherwise with the defaults of its kind: the stroke `#000000`, the width 2 document units and the solid style. The width SHALL follow the zoom like every length of the document. A connector SHALL be drawn with the arrowhead it holds at each end, and otherwise with the default heads: **no head at its start and an open arrow at its end** (see "Each end of a connector takes an arrowhead"), so that a connector that holds no head field, whenever it was saved, is drawn with an open arrow at its end. The corners of an elbow route SHALL be sharp. The selection SHALL be drawn over the line without changing its color or its width.

#### Scenario: A new connector is black, 2 wide and solid
- **WHEN** a page holds a connector that holds no style field and no head field
- **THEN** its line has the stroke `#000000`, the width 2 in document units, no dash pattern and no fill, no head is drawn at its start, and an open arrow is drawn at its end

#### Scenario: A style read from a file is drawn on a connector
- **WHEN** a `.ttufx` file is opened whose connector holds the stroke `#bf3a39`, the stroke width 4 and the dash `dashed`
- **THEN** the line of the connector is drawn red, 4 document units wide and dashed

#### Scenario: A connector saved before the heads gets an open arrow at its end
- **WHEN** a `.ttufx` file is opened whose connector holds neither `startHead` nor `endHead`, and the user saves it again
- **THEN** the connector is drawn with no head at its start and an open arrow at its end, the file opens with no error and unmodified, and the saved connector still holds neither `startHead` nor `endHead`

### Requirement: A selected connector shows a handle on each end

The system SHALL draw a selected connector with a handle on each of its two ends, at the points where its route starts and ends, drawn in screen pixels so that their size does not follow the zoom, in place of the box outline, the eight resize handles and the rotation handle that a selected shape shows; it SHALL show none of these for a connector. A press within 7 screen pixels of the centre of an end handle SHALL start the drag of that end (see "Dragging an end of a selected connector detaches and attaches it") and SHALL win over the line and over every shape under it; a press elsewhere on the line SHALL select and drag the connector as before. A connector SHALL show neither the shape toolbar of `shape-toolbar` nor the shape style bar of `shapes`: a selection of connectors shows the connector style bar of "Selecting connectors shows the connector style bar", and the end handles stay drawn while it is shown. A double click or Enter on a selected connector SHALL open no text.

#### Scenario: A selected connector shows two end handles
- **WHEN** the user clicks the line of a connector from (300, 300) to (500, 400)
- **THEN** a handle is drawn at (300, 300) and one at (500, 400), and no resize handle, no rotation handle and no box outline is drawn for it

#### Scenario: A connector opens no text
- **WHEN** the user double clicks the line of a connector and then presses Enter
- **THEN** no text editor is open and the connector is still the only selected shape

#### Scenario: A selected connector shows no shape toolbar
- **WHEN** the user clicks the line of a connector
- **THEN** no element with the test id `shape-toolbar` or `shape-style-toolbar` is shown, the connector style bar is shown, and the two end handles are drawn

### Requirement: Every change of a connector is one undo step

The system SHALL make every change of a connector by a user gesture part of exactly one undo step, the step of the gesture: its creation from a connection handle (see "Dragging a connection handle draws a connector"); the move of one of its ends by its end handle (see "Dragging an end of a selected connector detaches and attaches it"); the re-routing that follows a move, a resize, a turn or a composition command of its shapes; its own move; its deletion alone or with its shapes (see "Deleting an element deletes the connectors attached to it" in `shape-lifecycle`); its copy by a paste, a duplicate or a drag with Alt (see "A copied connector keeps the attachments it can" in `clipboard`); its grouping and ungrouping (see `groups`); its place in the free stack (see `stacking-order`); and each choice of the connector style bar, a line color, a dash style, an arrowhead or a path, with the route it computes again (see "Every connector style choice is one undo step"). An undo SHALL give back the connector, its ends, its style and its route as they were before the step, and a redo as they were after it. Opening a document SHALL compute the routes of its connectors and turn its dangling attachments into free ends (see "A connector travels in the file" in `document-file`) without adding a step and without marking the document as modified.

#### Scenario: Turning an element and its connector is one undo step
- **WHEN** a connector is attached to a rectangle, the user turns the rectangle by its rotation handle, presses undo once and then redo once
- **THEN** the undo gives back the angle of the rectangle and the former route together, and the redo the turned rectangle and the new route

#### Scenario: Bringing a connector to the front is one undo step
- **WHEN** a connector lies under a Post-it that it crosses, the user selects the connector, presses `]`, presses undo once and then redo once
- **THEN** the undo puts the connector back before the Post-it in the paint order, and the redo after it

## ADDED Requirements

### Requirement: Selecting connectors shows the connector style bar

The system SHALL show the **connector style bar** when the selection holds one or more shapes and every selected shape is a connector — a kind whose definition says that it is a line (see "The connector is a free element of the table"), never a key —, the members of a selected group counting as selected shapes (see `groups`), no gesture is running (no drag, no drawing of a connector, no drag of an end, no rectangle and no lasso) and no text is open for editing. It SHALL be the same kind of floating toolbar as the shape style bar of `shapes`, with the same placement and keyboard rules: placed above the box of the selected connectors (the union of the boxes of their routes), or below it when there is no room above, at least 12 screen pixels away from the edge it faces, kept inside the board, drawn in screen pixels so that its size does not follow the zoom, and following the connectors when the camera moves and after a move; when the composition palette of `selection-composition` is shown above the same box, the bar SHALL be placed below the box instead, and above that palette when there is no room below, so that the two never overlap. It SHALL hold, in this order: the line color button of "The line color of a connector is chosen among the fifteen swatches" and the dash style button of "The dash style of a connector is solid, dashed or dotted", a divider, the start arrowhead and the end arrowhead buttons of "Each end of a connector takes an arrowhead", a divider, and the path button of "The path of a connector is right angle, straight or curve". It SHALL hold **no thickness control**: the width of a connector stays 2 document units, and a width read from a file is kept and drawn (see "A connector is drawn black, 2 wide and solid by default"). Each control SHALL have an accessible name and a tooltip in the language of the interface (see `i18n`), and no control SHALL contain a visible word: the bar draws no text. A press on the bar SHALL NOT change the selection and SHALL NOT start a drag, a click or a selection on the board. The bar SHALL NOT be shown with no selection, when the selection holds a connector and a shape that is not a connector (neither the shape style bar of `shapes` nor any other toolbar of a kind is shown then), or while a gesture runs, and it SHALL be shown again when the gesture ends with only connectors selected. It SHALL carry `data-testid="connector-style-toolbar"` and SHALL be reachable and operable with the keyboard (Tab, then Enter or Space). Every sub-menu of the bar SHALL open in the secondary palette of "Every sub-menu of a toolbar opens in a secondary palette" in `shape-toolbar`, with its closing rules.

#### Scenario: The style bar appears for a selected connector
- **WHEN** the user clicks the line of a connector
- **THEN** a bar with the test id `connector-style-toolbar` is shown above the connector, holding the line color, the dash style, the start arrowhead, the end arrowhead and the path controls, in that order, and no thickness control, and the connector is the only selected shape with its two end handles drawn

#### Scenario: The style bar marks the defaults of a new connector
- **WHEN** the user draws a connector from the right connection handle of a selected rectangle to an empty point, releases, and opens in turn each palette of the connector style bar
- **THEN** the line color button shows Black, and the pressed entries are Black, `dash-solid`, `head-none` for the start, `head-arrow` for the end and `route-elbow`

#### Scenario: The style bar appears for several connectors
- **WHEN** the user clicks the line of a connector and Shift-clicks the line of a second connector
- **THEN** the connector style bar is shown, both connectors are selected, and the bar does not overlap the composition palette when that palette is shown

#### Scenario: The style bar is not shown for a connector and another shape
- **WHEN** the user clicks the line of a connector and Shift-clicks a rectangle
- **THEN** neither the connector style bar nor the shape style bar is shown

#### Scenario: The style bar hides while a connector is drawn
- **WHEN** a rectangle is the only selected shape and the user draws a connector from its right connection handle to an empty point, holding the pointer before the release, then releases
- **THEN** no connector style bar is shown before the release, and after the release the bar is shown for the new connector, which is the only selected shape

#### Scenario: The style bar hides while an end is dragged
- **WHEN** a connector is selected and the user drags its end handle 100 pixels down without releasing, then releases
- **THEN** no connector style bar is shown during the drag, and it is shown again after the release, above the new box of the connector

#### Scenario: The style bar goes under the connector when there is no room
- **WHEN** a connector with two free ends lies along the top edge of the board and the user clicks its line
- **THEN** the bar is shown below the connector, inside the board, at least 12 screen pixels under the bottom edge of its box

#### Scenario: A press on the connector style bar keeps the selection
- **WHEN** a connector is selected and the user presses the padding of its connector style bar and drags 40 pixels
- **THEN** the connector is still the only selected shape, its ends have not moved, and the bar is still shown

#### Scenario: The connector style bar works with the keyboard
- **WHEN** a connector is selected and the user presses Tab until the line color button has the focus, then presses Enter
- **THEN** the palette of line colors is open

#### Scenario: The connector style bar has no visible word
- **WHEN** the connector style bar of a selected connector is shown
- **THEN** each of its controls has an accessible name and a tooltip, and the bar contains no visible text

### Requirement: The line color of a connector is chosen among the fifteen swatches

The system SHALL offer the line color of the selected connectors through one icon-only button of the connector style bar that shows the current line color, carries `data-testid="connector-stroke"` and exposes whether its palette is open with `aria-expanded`. Pressing it SHALL open the fifteen swatches of the shared palette (see "The color palette holds three neutrals and twelve hues in a strong and a light tone" in `shape-toolbar`), the three neutrals then the twelve strong tones, five columns by three rows, and no light tone. Exactly one swatch SHALL be pressed when every selected connector holds the same stroke and the palette offers it, Black when they hold none; no swatch SHALL be pressed when the selected connectors hold different strokes or a color the palette does not offer, which is kept and drawn unchanged. Pressing a swatch SHALL give that stroke to every selected connector, Black removing the field, which is the default, and SHALL close the palette. The arrowheads of a connector SHALL be drawn in its line color. The line color SHALL change neither the dash style, nor the heads, nor the route, nor the width of a connector.

#### Scenario: The line color palette shows the fifteen swatches
- **WHEN** a connector is selected and the user presses the line color button
- **THEN** the palette shows the fifteen swatches from `color-000000` to `color-b63a79` and no light tone, and the Black swatch is the only one pressed

#### Scenario: Choosing a line color colors the line and its heads
- **WHEN** a connector is selected and the user presses the line color button then the Red swatch
- **THEN** the line of the connector and the open arrow at its end are drawn `#bf3a39`, the document holds the stroke `#bf3a39` for it, and the palette is closed

#### Scenario: Black gives the default line color
- **WHEN** a connector whose stroke is Blue is selected and the user chooses the Black swatch
- **THEN** the line is drawn `#000000` and the document holds no stroke field for the connector

#### Scenario: A line color outside the palette keeps no swatch pressed
- **WHEN** a `.ttufx` file whose connector holds the stroke `#123456` is opened, the connector is selected and the line color palette is opened
- **THEN** the line is drawn `#123456` and no swatch is pressed, Black included

### Requirement: The dash style of a connector is solid, dashed or dotted

The system SHALL offer the dash style of the selected connectors through one icon-only button of the connector style bar, `data-testid="connector-dash"`, that opens the palette `dash-palette` of the shape style bar (see "The stroke style is solid, dashed or dotted" in `shapes`), with the same three entries in the same order: **solid** (`dash-solid`, the default), **dashed** (`dash-dashed`) and **dotted** (`dash-dotted`). Each entry SHALL be drawn as a line in its style, with no visible word, and SHALL expose with `aria-pressed` whether every selected connector has that style, solid when they hold none; no entry SHALL be pressed when the selected connectors have different styles. Choosing an entry SHALL give that style to every selected connector, solid removing the field, and SHALL close the palette. The patterns SHALL come from the **one constant of the stroke styles** that the free shapes read, in multiples of the line width: at the width 2 of a connector, dashed is `20 12` with flat line ends and dotted `2 8` with round line ends; a solid line SHALL have no dash pattern. The arrowheads SHALL be drawn solid whatever the dash style of the line.

#### Scenario: The three dash styles of a connector are in order
- **WHEN** a new connector is selected and the user opens the dash style palette of its connector style bar
- **THEN** it holds `dash-solid`, `dash-dashed` and `dash-dotted` in that order, and solid is the only one pressed

#### Scenario: Dashed draws the dashes of the shared constant
- **WHEN** a connector of the width 2 is selected and the user chooses the dashed entry
- **THEN** the line has the dash pattern `20 12` with flat line ends, the open arrow at its end has no dash pattern, and the document holds the dash `dashed` for the connector

#### Scenario: Dotted draws round dots on a connector
- **WHEN** a connector of the width 2 is selected and the user chooses the dotted entry
- **THEN** the line has the dash pattern `2 8` and round line ends, and the document holds the dash `dotted` for it

#### Scenario: Solid gives the default dash style
- **WHEN** a dashed connector is selected and the user chooses the solid entry
- **THEN** the line has no dash pattern and the document holds no dash field for the connector

### Requirement: Each end of a connector takes an arrowhead

The system SHALL offer one arrowhead for each end of the selected connectors through two icon-only buttons of the connector style bar, the start arrowhead button `data-testid="connector-start-head"` and the end arrowhead button `data-testid="connector-end-head"`, each exposing whether its palette is open with `aria-expanded` and each opening a palette `head-palette` of five entries, in this order: **none** (`head-none`), **open arrow** (`head-arrow`, two strokes), **filled triangle** (`head-triangle`), **filled circle** (`head-circle`) and **filled diamond** (`head-diamond`). Each entry SHALL be drawn as a short line with its head at the end it is for (on the left for the start, on the right for the end), with no visible word, and SHALL expose with `aria-pressed` whether every selected connector has that head at that end, taking the default when a connector holds none: **none at the start, the open arrow at the end**; no entry SHALL be pressed when the selected connectors have different heads at that end. Choosing an entry SHALL give that head to that end of every selected connector, the default of that end removing the field, and SHALL close the palette; the other end SHALL NOT change. A head SHALL be drawn as "An arrowhead follows the line and its width" says, and **none** draws the end of the line bare. A head SHALL change neither the line color, nor the dash style, nor the route, nor the ends of a connector.

#### Scenario: The five heads are in order
- **WHEN** a new connector is selected and the user opens the end arrowhead palette, then the start arrowhead palette
- **THEN** each holds `head-none`, `head-arrow`, `head-triangle`, `head-circle` and `head-diamond` in that order, `head-arrow` being the only one pressed in the first and `head-none` the only one pressed in the second

#### Scenario: Each head can be put at the end
- **WHEN** a connector is selected and the user chooses in turn the filled triangle, the filled circle, the filled diamond and the open arrow in the end arrowhead palette
- **THEN** after each choice that head is drawn at the end of the line and no head at its start, and the document holds the `endHead` `triangle`, `circle`, `diamond`, and then no `endHead` field for the open arrow, its default

#### Scenario: Each head can be put at the start
- **WHEN** a connector is selected and the user chooses in turn the open arrow, the filled triangle, the filled circle and the filled diamond in the start arrowhead palette
- **THEN** after each choice that head is drawn at the start of the line, the open arrow is still drawn at its end, and the document holds the `startHead` `arrow`, `triangle`, `circle` and `diamond` in turn

#### Scenario: None leaves the end bare
- **WHEN** a connector is selected and the user chooses the entry none in the end arrowhead palette
- **THEN** no head is drawn at either end of the line and the document holds the `endHead` `none` for the connector

#### Scenario: The default heads remove the fields
- **WHEN** a connector holding a filled circle at its start and no head at its end is selected, and the user chooses none in the start arrowhead palette and the open arrow in the end arrowhead palette
- **THEN** the connector is drawn with no head at its start and an open arrow at its end, and the document holds neither `startHead` nor `endHead` for it

### Requirement: An arrowhead follows the line and its width

The system SHALL draw the head of an end with its tip on the point of that end, pointing along the direction in which the line reaches that end: at the end, along the last segment of the route towards the end point; at the start, along the first segment of the route towards the start point, so that a start head points away from the line; for a curve route, along the tangent of the curve at that end (see "The curve route leaves each anchor perpendicular to its side"). An attached end of an elbow route therefore gets a head that points into its anchor along the outward direction of the anchor. The size of a head SHALL be in multiples of the width `w` of the line, so that it scales with the width: the **open arrow** is two strokes from the tip to the two points 5 `w` back along the line and 2.5 `w` on each side of it; the **filled triangle** is the triangle of the same three points; the **filled circle** is a disc of radius 2 `w` whose centre lies 2 `w` back along the line, so that it touches the end point; the **filled diamond** has its front vertex on the end point, its back vertex 6 `w` back along the line, and its two side vertices 3 `w` back and 2.5 `w` on each side. At the width 2 of a connector, the open arrow is therefore 10 document units long and 10 wide. A head SHALL be drawn over the line, in the line color, always solid: the strokes of the open arrow in the width `w` with round line ends and joins, and each filled head filled and outlined in the line color with the width `w` and round joins, so that the end of the line is hidden under it. A head SHALL follow the zoom like every length of the document, SHALL be drawn in the exports (see "Every style of a connector is exported as drawn" in `export`), and SHALL NOT be part of the hit band of the connector: a press on a head away from that band SHALL reach what lies behind it. A head SHALL NOT be drawn at an end whose route has no length (both ends on the same point).

#### Scenario: An open arrow points along the last segment
- **WHEN** rectangles A at (100, 100) and B at (400, 100), both 160 by 100, are joined by an elbow connector of the width 2 from the right anchor of A to the left anchor of B, with the default heads
- **THEN** the open arrow at its end is drawn as two strokes from (400, 150) to (390, 145) and to (390, 155), and no head is drawn at (260, 150)

#### Scenario: A start head points away from the line
- **WHEN** the same connector holds a filled triangle at its start
- **THEN** a filled triangle is drawn with the vertices (260, 150), (270, 145) and (270, 155)

#### Scenario: A head follows the turn of the route
- **WHEN** rectangles A at (100, 100) and B at (400, 300), both 160 by 100, are joined by an elbow connector of the width 2 from the right anchor of A to the top anchor of B, whose route is (260, 150), (480, 150), (480, 300)
- **THEN** the open arrow at its end is drawn as two strokes from (480, 300) to (475, 290) and to (485, 290), pointing down into the top anchor of B

#### Scenario: A head scales with the width of the line
- **WHEN** a `.ttufx` file is opened whose connector from the right anchor of A at (100, 100) to the left anchor of B at (400, 100) holds the stroke width 4
- **THEN** the open arrow at its end is drawn as two strokes 4 wide from (400, 150) to (380, 140) and to (380, 160)

#### Scenario: The circle and the diamond sit on the end point
- **WHEN** the connector from the right anchor of A at (100, 100) to the left anchor of B at (400, 100), of the width 2, holds a filled circle at its end, and then a filled diamond
- **THEN** the circle is drawn with its centre at (396, 150) and the radius 4, and then the diamond with the vertices (400, 150), (394, 145), (388, 150) and (394, 155)

#### Scenario: A head is not part of the hit band
- **WHEN** the connector from the right anchor of A at (100, 100) to the left anchor of B at (400, 100) holds a filled triangle at its end, the camera is at 400 %, and the user clicks the document point (391, 154), inside the triangle and 16 screen pixels from the line
- **THEN** no shape is selected

### Requirement: The path of a connector is right angle, straight or curve

The system SHALL offer the route of the selected connectors through one icon-only button of the connector style bar, `data-testid="connector-route"`, that exposes whether its palette is open with `aria-expanded` and opens a palette `route-palette` of three entries, in this order: **right angle** (`route-elbow`, the elbow route of "The elbow route is orthogonal and meets in the middle", the default), **straight** (`route-straight`, "The straight route is one segment") and **curve** (`route-curve`, "The curve route leaves each anchor perpendicular to its side"). Each entry SHALL be drawn as a sample line of its path, with no visible word, and SHALL expose with `aria-pressed` whether every selected connector has that route; no entry SHALL be pressed when the selected connectors have different routes. Choosing an entry SHALL give that route to every selected connector, SHALL compute the route of each again at once from its ends, which keep their points and their attachments, and SHALL close the palette. The route SHALL change neither the line color, nor the dash style, nor the heads, nor the ends of a connector, and the new route SHALL follow the elements as every route does (see "A connector follows its elements live").

#### Scenario: The three paths are in order
- **WHEN** a new connector is selected and the user opens the path palette
- **THEN** it holds `route-elbow`, `route-straight` and `route-curve` in that order, and `route-elbow` is the only one pressed

#### Scenario: Straight draws one segment
- **WHEN** rectangles A at (100, 100) and B at (400, 300), both 160 by 100, are joined by an elbow connector from the right anchor of A to the left anchor of B, the connector is selected, and the user chooses the straight entry
- **THEN** the route is (260, 150), (400, 350), the connector is still attached to A and to B, and the document holds the route `straight`

#### Scenario: Curve draws a curve
- **WHEN** rectangles A at (100, 100) and B at (380, 260), both 160 by 100, are joined by an elbow connector from the right anchor of A to the left anchor of B, the connector is selected, and the user chooses the curve entry
- **THEN** the route is (260, 150), (360, 150), (280, 310), (380, 310), the line is drawn as one cubic curve from (260, 150) to (380, 310) with those two control points, and the document holds the route `curve`

#### Scenario: Right angle gives the elbow back
- **WHEN** the same connector holds the route `curve` and the user chooses the right angle entry
- **THEN** the route is (260, 150), (320, 150), (320, 310), (380, 310) and the document holds the route `elbow`

### Requirement: The curve route leaves each anchor perpendicular to its side

The system SHALL compute the route of a connector whose `route` is `curve` as four points: its start, a first control point, a second control point and its end, and SHALL draw its line as the cubic Bezier curve of these four points. The **pull** of the curve SHALL be half of the distance between its two ends, clamped between 20 and 200 document units. The control point of an **attached** end SHALL lie at the pull from the end along the exact outward direction of its anchor, turned by the angle of the shape (see "Each end of a connector is free or attached at an anchor"), not the nearest axis, so that the curve leaves and reaches each anchor perpendicular to its side; the control point of a **free** end SHALL lie at the pull from the end along the direction towards the other end; when the two ends lie on the same point, both control points SHALL be that point. Two facing anchors therefore give a smooth S, two free ends a straight line. The route SHALL be a pure function of the ends, the anchors and the angles, the same each time for the same input, and SHALL follow the elements live as every route does (see "A connector follows its elements live"). The curve SHALL make no detour around any shape. The **same curve** SHALL be used for the drawing, for the hit test — a press SHALL hit the connector within the band of every connector line (4 screen pixels, or half of its drawn width when that is larger) of any point of the curve, and not near its control points or the chord between its ends —, for the box of the connector, which SHALL be the box of the curve and not of its control points, for the direction of its arrowheads, which follow the tangent of the curve at each end (from the first control point to the start, from the second control point to the end), for the exports, and for the place of a label on the connector (change `connector-label`).

#### Scenario: The curve leaves the anchors perpendicular
- **WHEN** rectangles A at (100, 100) and B at (380, 260), both 160 by 100, are joined by a curve connector from the right anchor of A to the left anchor of B
- **THEN** the route is (260, 150), (360, 150), (280, 310), (380, 310): the curve leaves A going right and reaches B coming from its left

#### Scenario: The curve leaves a turned anchor along its turned direction
- **WHEN** a rectangle of 160 by 100 at (100, 100) carries the angle 30 and a curve connector goes from its top anchor to a free end at (405, 106.70)
- **THEN** the route starts at (205, 106.70) and its first control point is (255, 20.10), along the direction turned 30 degrees from up, within one hundredth of a document unit

#### Scenario: A free end of a curve pulls towards the other end
- **WHEN** a rectangle A of 160 by 100 lies at (100, 100) and a curve connector goes from its right anchor to a free end at (460, 300)
- **THEN** the route is (260, 150), (385, 150), (360, 225), (460, 300)

#### Scenario: Two free ends give a straight curve
- **WHEN** a curve connector has a free start at (300, 300) and a free end at (500, 300)
- **THEN** the route is (300, 300), (400, 300), (400, 300), (500, 300)

#### Scenario: The pull of the curve is clamped
- **WHEN** a rectangle A of 160 by 100 at (100, 100) is joined by a curve connector from its right anchor to the left anchor of a rectangle B of 160 by 100 at (1060, 100), and a second curve connector goes from the right anchor of A to a free end at (270, 150)
- **THEN** the first route is (260, 150), (460, 150), (860, 150), (1060, 150), a pull of 200 and not 400, and the second (260, 150), (280, 150), (250, 150), (270, 150), a pull of 20 and not 5

#### Scenario: A curve follows a moved element
- **WHEN** the curve connector from the right anchor of A at (100, 100) to the left anchor of B at (380, 260) exists, the magnet is off, and the user drags B 100 pixels down at 100 % zoom without releasing, then releases and presses undo once
- **THEN** before the release the route already ends at (380, 410) with its second control point on the horizontal through (380, 410), to the left of it, and after the undo the route is (260, 150), (360, 150), (280, 310), (380, 310) again

#### Scenario: A curve is hit along its length
- **WHEN** the curve connector from the right anchor of A at (100, 100) to the left anchor of B at (380, 260) exists at 100 % zoom, and the user clicks (307, 175), on the curve, then the empty canvas, then (307, 212), on the chord between its ends and about 11 units from the curve
- **THEN** the first click selects the connector and the last click selects nothing

#### Scenario: The box of a curve holds the curve and not its control points
- **WHEN** rectangles A at (100, 100) and B at (100, 300), both 160 by 100, are joined by a curve connector from the right anchor of A to the right anchor of B, whose route is (260, 150), (360, 150), (360, 350), (260, 350)
- **THEN** the box of the connector runs from x 260 to x 335 and from y 150 to y 350

### Requirement: The connector style bar applies to every connector of the selection

The system SHALL apply each choice of the connector style bar — a line color, a dash style, a start arrowhead, an end arrowhead, a path — to every connector of the selection at once, as **one** undo step for all of them, and SHALL keep the selection as it was. A choice that leaves every selected connector as it was (the value each already holds) SHALL change nothing and SHALL add no undo step. A choice that gives a field the default of the connector (Black, solid, no start head, the open arrow at the end) SHALL remove the field, so that the document holds only what differs from the defaults (see `document-file`). The marking of a control SHALL show a value only when every selected connector shares it, and the line color button SHALL show the color of the first selected connector. A choice SHALL change neither the kind, the ends, the attachments, the width, the group nor the place in the paint order of a connector; a path changes its route only.

#### Scenario: A line color applies to every selected connector
- **WHEN** three connectors are selected and the user chooses the Red swatch of the line color palette
- **THEN** the three lines are drawn `#bf3a39`, and the three connectors are still selected

#### Scenario: Mixed heads press no entry
- **WHEN** a connector with a filled triangle at its end and a connector with a filled circle at its end are selected and the user opens the end arrowhead palette
- **THEN** no entry of the palette is pressed

#### Scenario: One undo gives every connector its own style back
- **WHEN** a connector with a red line and a connector with a blue line are selected, the user chooses the Green swatch and presses undo once
- **THEN** the first line is red again and the second blue again, and one redo makes both green

#### Scenario: A selected group of connectors takes the style
- **WHEN** two connectors are grouped, the user clicks the group and chooses the curve entry of the path palette
- **THEN** both connectors have the route `curve` and the group is still selected

#### Scenario: Choosing the head every connector holds adds no step
- **WHEN** two connectors with a filled diamond at their end are selected, the user chooses the filled diamond entry of the end arrowhead palette again and presses undo once
- **THEN** the undo reverts the step before the choice, not a step for the same head

### Requirement: Every connector style choice is one undo step

The system SHALL record each choice of the connector style bar as one undo step, with undo giving every selected connector the style and the route it had before the choice and redo those after it, by the keyboard shortcuts of `undo-redo`: a line color, a dash style, a start arrowhead, an end arrowhead and a path. Opening or closing a palette of the bar, pressing a button without a choice and moving the focus SHALL NOT be undo steps. Undo and redo SHALL keep the connectors drawn with the style and the route they restore, and the bar, while shown, SHALL mark the restored values.

#### Scenario: Choosing a line color is one undo step
- **WHEN** the user gives a connector the Violet line color, presses undo once and then redo once
- **THEN** the undo draws the line `#000000` and the redo `#6c3faf`

#### Scenario: Choosing a dash style is one undo step
- **WHEN** the user gives a connector the dotted style, presses undo once and then redo once
- **THEN** the undo draws the line solid and the redo dotted

#### Scenario: Choosing a start arrowhead is one undo step
- **WHEN** the user gives the start of a connector a filled circle, presses undo once and then redo once
- **THEN** the undo draws no head at its start and the redo the filled circle

#### Scenario: Choosing an end arrowhead is one undo step
- **WHEN** the user gives the end of a connector a filled diamond, presses undo once and then redo once
- **THEN** the undo draws the open arrow at its end again and the redo the filled diamond

#### Scenario: Choosing a path is one undo step
- **WHEN** rectangles A at (100, 100) and B at (380, 260), both 160 by 100, are joined by an elbow connector from the right anchor of A to the left anchor of B, the user chooses the curve entry for it, presses undo once and then redo once
- **THEN** the undo gives back the route `elbow` and the points (260, 150), (320, 150), (320, 310), (380, 310), and the redo the route `curve` and the points (260, 150), (360, 150), (280, 310), (380, 310)

#### Scenario: Opening and closing a palette of the connector style bar adds no step
- **WHEN** the user draws a connector, opens and closes each palette of its connector style bar with Escape, and presses undo once
- **THEN** the connector is gone: the undo reverted its drawing, the palettes having added no step

### Requirement: The style of a connector is copied, saved and opened with it

The system SHALL keep the line color, the dash style, both arrowheads and the route of a connector when it is copied, cut and pasted, duplicated with the shortcut or with a drag with Alt (see "A copied connector keeps the attachments it can" in `clipboard`), and when the document is saved and opened (see "A connector travels in the file" in `document-file`), in the same window, in another window and on another page. A copy that names a head or a route word it does not know SHALL be pasted with the default of that end or the elbow route, and the paste SHALL NOT be refused for it.

#### Scenario: Copy and paste keep the style of a connector
- **WHEN** a connector with a red dotted curve, a filled triangle at its start and a filled circle at its end is selected, and the user copies it and pastes
- **THEN** the pasted connector has the stroke `#bf3a39`, the dash `dotted`, the route `curve`, a filled triangle at its start and a filled circle at its end

#### Scenario: Duplicate keeps the style of a connector
- **WHEN** a connector with a filled diamond at its end and the straight route is selected and the user presses the duplicate shortcut
- **THEN** the new connector has a filled diamond at its end, no head at its start and the route `straight`

#### Scenario: The style of a connector survives a save and an open
- **WHEN** the user gives a connector the Blue line color, the dashed style, an open arrow at its start, no head at its end and the curve path, saves, and opens the file in a new window
- **THEN** the new window draws the connector blue, dashed, as a curve, with an open arrow at its start and no head at its end, and the saved `document.json` holds for it the stroke `#0470a5`, the dash `dashed`, the route `curve`, the `startHead` `arrow` and the `endHead` `none`
