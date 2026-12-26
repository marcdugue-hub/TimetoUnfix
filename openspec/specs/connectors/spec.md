# connectors Specification

## Purpose
Defines the connector, a free annotation line outside the unFIX norm: its row in the table, its two ends (free or attached at an anchor of a connectable element), its elbow and straight routes, its default look, how it follows its elements live, how moving it moves its free ends only, its end handles, undo, native replay, and fluidity.

## Requirements

### Requirement: The connector is a free element of the table

The system SHALL know one kind of connector, `connector`, a row of the table of definitions (see `shape-definitions`) read through its data and never through its key. A connector is a line between two ends (see "Each end of a connector is free or attached at an anchor"). It is not an unFIX symbol: the visual norm draws no arrows and no connectors, relations being given by position and overlap (V9, `unfix/02-lire-le-schema.md`); connectors are a free annotation layer outside the norm, chosen by the owner of the product, and the system SHALL show no warning about them. The connector SHALL be a **free element** of `stacking-order` (rank 100), drawn in front of every unFIX element and reordered with the commands of that capability (see "A connector takes its place in the free stack by its line" in `stacking-order`). It SHALL never be contained: it takes no parent, whatever lies under it, and a container that moves never carries it; it SHALL contain nothing and take no part in the footprint of a Base. It SHALL cast no shadow (see `shape-shadows`), SHALL NOT be turned (see `rotation`), SHALL have no resize handle, and SHALL be listed in no legend (see `legend`). It SHALL carry at most one text, its **label**, drawn on its line (see "The label of a connector sits on its line"): the text part of its row SHALL give it a fixed font size of 14 document units with the line height 1.3, the centred alignment for the paragraphs typed in it, the default text color `#000000`, the placement on the line with a maximum width of 200 document units (see "The label of a connector wraps at 200 units"), the short formatting toolbar of `rich-text`, and no vertical alignment; the label SHALL cast no shadow. The palette SHALL show no tile for it: a connector comes from a document, a file or the clipboard, or is drawn from the connection handles of a selected element (see "Dragging a connection handle draws a connector"). Its box SHALL be the bounding box of its route, kept by the system and never set by hand; the field of its label is not part of its box. Each definition SHALL say whether a connector may be attached to the shapes of its kind (**connectable**): the four Base types, the four Turf types and the old Turf kind, the seven Crews, the ten Forums, the free shapes of `shapes`, the image, the Post-it, the free text and the card SHALL be connectable, and the avatars, the stars, the lifecycle badge, the teaming options, the legend and the connector itself SHALL NOT be.

#### Scenario: The table holds the connector
- **WHEN** the board is opened
- **THEN** the definitions hold the kind `connector`, not shown in the palette, with the rank 100 of the free stack, which cannot be contained, contains nothing, is hit on its line, casts no shadow, cannot be turned, has no resize part, carries a text placed on its line at the fixed font size 14 with the line height 1.3, centred, `#000000`, wrapped at 200, with the short toolbar and no vertical alignment, and states no heading of the legend

#### Scenario: The connectable kinds are marked in the table
- **WHEN** the board is opened
- **THEN** the definitions of the Bases, the Turf types and the old Turf kind, the Crews, the Forums, the free shapes, the image, the Post-it, the free text and the card say that they are connectable, and those of the avatars, the stars, the lifecycle badge, the teaming options, the legend and the connector say that they are not

#### Scenario: A connector is never contained
- **WHEN** a page holds a Base and a connector with two free ends whose whole route lies inside the Base, and the user drags the Base 100 pixels to the right
- **THEN** the connector has no parent and its ends and route have not moved

#### Scenario: The palette offers no connector
- **WHEN** the board is opened
- **THEN** the palette holds no tile for the connector

### Requirement: Each end of a connector is free or attached at an anchor

The system SHALL give a connector two ends, its start and its end. Each end SHALL be either **free**, a point of the page in document units, or **attached** to a connectable shape of the same page at one of its four **anchors**: `top`, `right`, `bottom` and `left`. The anchors of a shape SHALL be the middles of the four sides of its box, turned about the centre of the box by the angle of the shape (see `rotation`), so that they turn with it; the anchors of a diamond are therefore its four vertices, and those of an oval the four points of its ellipse on its axes. The triangle of `shapes`, whose box has two corners off its figure, SHALL have its anchors on its outline: `top` is its apex, `bottom` the middle of its base, `left` and `right` the middles of its left and right slanted sides. Whether a figure has its anchors off the middles of its box SHALL be read from its primitive and never from the key of its kind. Each anchor SHALL have an **outward direction**: up for `top`, right for `right`, down for `bottom` and left for `left`, turned by the angle of the shape. A connector MAY have two free ends, one free end, or two attached ends, and MAY have both ends attached to the same shape. An attached end SHALL always lie on its anchor, and SHALL also keep the point where it lies, so that it can become a free end at that point (see `clipboard` and `document-file`). A Base drawn as a marker (see `base-marker`) SHALL keep the connectors attached to it, their ends on the anchors of its marker box, and SHALL give them back the anchors of its full box when it is enlarged again; the small markers — a Base drawn as a marker, the avatars, the stars, the lifecycle badges and the teaming options — SHALL NOT be offered as targets of a new attachment (see "An end snaps to the connection handle of an element").

#### Scenario: The anchors are the middles of the sides of the box
- **WHEN** a rectangle of 160 by 100 lies at (100, 100) and four connectors are attached to its top, right, bottom and left anchors
- **THEN** the connectors start at (180, 100), (260, 150), (180, 200) and (100, 150)

#### Scenario: The anchors turn with the shape
- **WHEN** a rectangle of 160 by 100 at (100, 100) carries the angle 90 and connectors are attached to its top and right anchors
- **THEN** they start at (230, 150) and (180, 230), within one hundredth of a document unit

#### Scenario: The anchors of a diamond are its vertices
- **WHEN** a diamond of 140 by 100 lies at (100, 100) and connectors are attached to its four anchors
- **THEN** they start at (170, 100), (240, 150), (170, 200) and (100, 150)

#### Scenario: The anchors of a triangle are on its outline
- **WHEN** a triangle of 120 by 104 lies at (100, 100) and connectors are attached to its top, bottom, left and right anchors
- **THEN** they start at (160, 100), (160, 204), (130, 152) and (190, 152)

#### Scenario: A connector stays attached to a Base drawn as a marker
- **WHEN** a connector is attached to the right anchor of a Base that holds no shape, the user selects the Base and presses the button of the Base toolbar that reduces it to a marker, then presses undo once
- **THEN** after the reduction the connector ends at the middle of the right side of the 64 by 64 box of the marker, and after the undo at the right anchor of the full Base again

#### Scenario: A connector may have two free ends
- **WHEN** a page holds a connector whose start is free at (300, 300) and whose end is free at (500, 400), and nothing else
- **THEN** the connector is drawn between the two points and can be selected by a click on its line

### Requirement: The elbow route is orthogonal and meets in the middle

The system SHALL compute the route of a connector, the list of points its line passes through, from its two ends, the boxes of its attached shapes and its `route` field, by a pure function that gives the same points each time for the same input. The route `elbow` SHALL be the default. An elbow route SHALL be made of horizontal and vertical segments only, with sharp corners, and SHALL hold no point that repeats the one before it and no point in the middle of a straight run. At an attached end, it SHALL leave (and at the other end arrive at) the anchor along the outward direction of the anchor: for a turned shape, the horizontal or vertical direction nearest to the turned outward direction (the horizontal one when both are as near), over a first segment of at least 20 document units, unless a straight segment reaches the other end directly along that direction. It SHALL NOT go back over the segment it has just drawn. It SHALL NOT cross the inside of the outline of its source or of its target shape, the outline of a turned shape being its turned box, unless the two outlines overlap; it SHALL make no detour around any other shape. Among the routes that keep these rules, it SHALL take the one with the fewest segments, then the shortest one, then the one that turns in the middle between its two ends: two ends facing each other give a Z (or one straight segment when they are aligned), ends on two perpendicular sides give an L, two ends on the same side give a U, and two ends turned away from each other give an S whose middle segment passes between the two shapes when there is room between them, and around them otherwise. A free end has no outward direction and no box: the route reaches it from any side. When the outlines of the source and of the target overlap, the route SHALL still be orthogonal, leave and reach each anchor along its outward direction, and be the same each time, and it is not required to stay out of the two outlines.

#### Scenario: Two aligned facing anchors give one segment
- **WHEN** rectangles A at (100, 100) and B at (400, 100), both 160 by 100, are joined by an elbow connector from the right anchor of A to the left anchor of B
- **THEN** the route is (260, 150), (400, 150)

#### Scenario: Two facing anchors give a Z that turns in the middle
- **WHEN** rectangles A at (100, 100) and B at (400, 300), both 160 by 100, are joined by an elbow connector from the right anchor of A to the left anchor of B
- **THEN** the route is (260, 150), (330, 150), (330, 350), (400, 350)

#### Scenario: A bottom anchor and a top anchor give a vertical Z
- **WHEN** rectangles A at (100, 100) and B at (400, 300), both 160 by 100, are joined by an elbow connector from the bottom anchor of A to the top anchor of B
- **THEN** the route is (180, 200), (180, 250), (480, 250), (480, 300)

#### Scenario: Two perpendicular anchors give an L
- **WHEN** rectangles A at (100, 100) and B at (400, 300), both 160 by 100, are joined by an elbow connector from the right anchor of A to the top anchor of B
- **THEN** the route is (260, 150), (480, 150), (480, 300)

#### Scenario: Two anchors on the same side give a U
- **WHEN** rectangles A at (100, 100) and B at (400, 300), both 160 by 100, are joined by an elbow connector from the right anchor of A to the right anchor of B
- **THEN** the route is (260, 150), (580, 150), (580, 350), (560, 350)

#### Scenario: Two anchors turned away from each other give an S
- **WHEN** rectangles A at (400, 100) and B at (100, 300), both 160 by 100, are joined by an elbow connector from the right anchor of A to the left anchor of B
- **THEN** the route is (560, 150), (580, 150), (580, 250), (80, 250), (80, 350), (100, 350)

#### Scenario: Two free ends give an L
- **WHEN** an elbow connector has a free start at (300, 300) and a free end at (500, 400)
- **THEN** the route is (300, 300), (500, 300), (500, 400)

#### Scenario: An attached end and a free end
- **WHEN** a rectangle A of 160 by 100 lies at (100, 100) and an elbow connector goes from its right anchor to a free end at (400, 350)
- **THEN** the route is (260, 150), (400, 150), (400, 350)

#### Scenario: Every pair of sides gives a route that keeps the rules
- **WHEN** for each of the sixteen pairs of anchors of two rectangles, and for each of eight placements of the second rectangle around the first (above, below, left, right and the four diagonals), the two are joined by an elbow connector
- **THEN** each route is made of horizontal and vertical segments only, leaves and reaches each anchor along its outward direction, never goes back over itself, never crosses the inside of either rectangle, and is the same when computed twice

#### Scenario: A turned shape is left along the nearest axis
- **WHEN** a rectangle at (100, 100) of 160 by 100 carries the angle 30 and an elbow connector goes from its top anchor to a free end at (600, 100)
- **THEN** the route starts at the turned top anchor with a vertical segment going up, and every segment is horizontal or vertical

#### Scenario: Overlapping shapes still give an orthogonal route
- **WHEN** rectangles A at (100, 100) and B at (180, 150), both 160 by 100, overlap and are joined by an elbow connector from the right anchor of A to the left anchor of B
- **THEN** the route is made of horizontal and vertical segments only, leaves the right anchor of A going right, reaches the left anchor of B coming from its left, and is the same when computed twice

#### Scenario: The route makes no detour around another shape
- **WHEN** rectangles A at (100, 100) and B at (500, 100), both 160 by 100, are joined by an elbow connector from the right anchor of A to the left anchor of B, and a Crew bar lies across the line between them
- **THEN** the route is (260, 150), (500, 150), across the Crew bar

### Requirement: The straight route is one segment

The system SHALL draw a connector whose `route` is `straight` as one segment from its start to its end, each end on its anchor or at its free point, whatever the sides of its anchors and whatever lies between them. The route SHALL follow the elements as the elbow route does (see "A connector follows its elements live").

#### Scenario: A straight connector is one segment
- **WHEN** rectangles A at (100, 100) and B at (400, 300), both 160 by 100, are joined by a straight connector from the right anchor of A to the left anchor of B
- **THEN** the route is (260, 150), (400, 350)

#### Scenario: A straight connector follows a moved element
- **WHEN** the same straight connector exists, the magnet is off, and the user drags B 100 pixels down at 100 % zoom
- **THEN** the route is (260, 150), (400, 450)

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

### Requirement: A connector follows its elements live

The system SHALL keep the route of every connector equal to the route of its ends as the document is after each input: whenever a shape that a connector is attached to changes its position, its size or its angle — by a drag, by the arrow keys, by a resize handle, by the rotation handle, by a composition command, by the drag of a container that carries it, by the scaling of the members of a resized Base, by a text that grows its shape, by an undo or a redo — the system SHALL compute the route of that connector again, in the same input, so that the drawing shows the line attached during the gesture and not only at its end. The new route SHALL be part of the undo step of the change of the shape, so that one undo gives back the shape and the route together, and a redo both again. A free end SHALL stay where it is when a shape moves, even when the other end is attached to that shape or the connector lies over it. Computing the routes SHALL keep the budget of "Connectors keep the board fluid".

#### Scenario: A connector follows a dragged element during the drag
- **WHEN** rectangles A at (100, 100) and B at (400, 100), both 160 by 100, are joined by an elbow connector from the right anchor of A to the left anchor of B, the magnet is off, and the user drags B 100 pixels down at 100 % zoom without releasing
- **THEN** the route is already (260, 150), (330, 150), (330, 250), (400, 250) before the release, and it is the same after the release

#### Scenario: Moving an element and its connector is one undo step
- **WHEN** the user drags B of the same connector 100 pixels down, releases, presses undo once and then redo once
- **THEN** the undo puts B back at (400, 100) and the route back to (260, 150), (400, 150), and the redo gives back B at (400, 200) and the route (260, 150), (330, 150), (330, 250), (400, 250)

#### Scenario: A connector follows a resize
- **WHEN** the same two rectangles are joined from the right anchor of A to the left anchor of B and the user drags the right handle of A 40 pixels to the right at 100 % zoom with the magnet off
- **THEN** the route is (300, 150), (400, 150) during the drag and after the release, and one undo gives back both A and the route

#### Scenario: A connector follows the arrow keys
- **WHEN** the same connector exists, B is selected, the magnet is off, and the user presses ArrowDown with Shift
- **THEN** the connector ends at the left anchor of B, (400, 160), and one undo gives back the route (260, 150), (400, 150)

#### Scenario: The connectors between members follow their Base
- **WHEN** a Base holds two Crew bars joined by a connector from the right anchor of the first to the left anchor of the second, and the user drags the Base 100 pixels to the right at 100 % zoom with the magnet off
- **THEN** every point of the route has moved 100 document units to the right, the connector has no parent, and one undo puts the Base, the bars and the route back

#### Scenario: A free end stays where it is
- **WHEN** an elbow connector goes from the right anchor of a rectangle A at (100, 100) to a free end at (600, 400), and the user drags A 50 pixels down at 100 % zoom with the magnet off
- **THEN** the connector starts at (260, 200) and still ends at (600, 400)

#### Scenario: A connector follows a text that grows its shape
- **WHEN** a connector is attached to the bottom anchor of a free text holding one line, and the user opens the text and types two more lines
- **THEN** the connector starts at the middle of the new bottom side of the free text

### Requirement: Moving a connector moves its free ends only

The system SHALL move a selected connector, by a drag, by the arrow keys or with the other shapes of the selection, by moving its **free** ends by the offset of the move. Its **attached** ends SHALL stay on their anchors: an attached end moves only when its shape moves, and moving a connector SHALL NOT detach it (an end is detached by its end handle, see "Dragging an end of a selected connector detaches and attaches it"). The route SHALL then be computed again. A connector whose two ends are attached to shapes that do not move SHALL NOT change, and a move that changes nothing SHALL add no undo step. A move that changes a connector SHALL be one undo step with the rest of the move. The magnet and the alignment guides SHALL treat a moved connector as they treat the other moved shapes, by the box of its route. A connector SHALL NOT be a target of the alignment guides of `alignment-guides`: a moved shape is never aligned on the box of a connector, whose box follows its route.

#### Scenario: A connector with two free ends moves whole
- **WHEN** a connector has a free start at (300, 300) and a free end at (500, 400), the magnet is off, and the user drags its line 100 pixels to the right at 100 % zoom
- **THEN** its ends are at (400, 300) and (600, 400), its route is (400, 300), (600, 300), (600, 400), and one undo gives back the former ends and route

#### Scenario: A dragged connector keeps its attached end
- **WHEN** an elbow connector goes from the right anchor of a rectangle A at (100, 100) of 160 by 100 to a free end at (600, 400), the magnet is off, and the user drags its line 100 pixels down at 100 % zoom
- **THEN** the connector still starts at (260, 150) on A, its free end is at (600, 500), and A has not moved

#### Scenario: A connector attached at both ends does not move alone
- **WHEN** two rectangles are joined by a connector and the user drags the line of the connector 100 pixels to the right
- **THEN** the connector, its ends and the two rectangles have not changed, and the history holds no new step

#### Scenario: A connector moved with its two elements keeps them
- **WHEN** two rectangles joined by a connector are selected with the connector by a rectangle selection, and the user drags one of them 100 pixels to the right with the magnet off
- **THEN** the two rectangles and every point of the route have moved 100 document units to the right, and both ends are still attached

#### Scenario: A connector is not a target of the guides
- **WHEN** the guides are on, the magnet is off, a connector with two free ends runs from (300, 300) to (500, 400), and the user drags a Crew bar so that its top edge passes within 2 screen pixels of the height 300, away from every other shape
- **THEN** no alignment guide is drawn and the Crew bar follows the pointer exactly

### Requirement: Every change of a connector is one undo step

The system SHALL make every change of a connector by a user gesture part of exactly one undo step, the step of the gesture: its creation from a connection handle (see "Dragging a connection handle draws a connector"); the move of one of its ends by its end handle (see "Dragging an end of a selected connector detaches and attaches it"); the re-routing that follows a move, a resize, a turn or a composition command of its shapes; its own move; its deletion alone or with its shapes (see "Deleting an element deletes the connectors attached to it" in `shape-lifecycle`); its copy by a paste, a duplicate or a drag with Alt (see "A copied connector keeps the attachments it can" in `clipboard`); its grouping and ungrouping (see `groups`); its place in the free stack (see `stacking-order`); each choice of the connector style bar, a line color, a dash style, an arrowhead or a path, with the route it computes again (see "Every connector style choice is one undo step"); and each edit session of its label and each slide of its label along its line (see "Editing and sliding the label of a connector are one undo step each"). An undo SHALL give back the connector, its ends, its style, its route, its label and the place of its label as they were before the step, and a redo as they were after it. Opening a document SHALL compute the routes of its connectors and turn its dangling attachments into free ends (see "A connector travels in the file" in `document-file`) without adding a step and without marking the document as modified.

#### Scenario: Turning an element and its connector is one undo step
- **WHEN** a connector is attached to a rectangle, the user turns the rectangle by its rotation handle, presses undo once and then redo once
- **THEN** the undo gives back the angle of the rectangle and the former route together, and the redo the turned rectangle and the new route

#### Scenario: Bringing a connector to the front is one undo step
- **WHEN** a connector lies under a Post-it that it crosses, the user selects the connector, presses `]`, presses undo once and then redo once
- **THEN** the undo puts the connector back before the Post-it in the paint order, and the redo after it

### Requirement: A session with connectors replays without a browser

The system SHALL replay a recorded session that seeds a document holding connectors and then moves, resizes and turns their elements, moves a connector, deletes an element, undoes and redoes, with the same document, the same routes and the same ids at every step, both in the browser and natively in `cargo test` (see "Deterministic gesture replay" in `board-core`).

#### Scenario: Replay reproduces a session with connectors
- **WHEN** the recorded session with connectors is replayed in the browser
- **THEN** the document after each input equals the recorded one, routes included

#### Scenario: Replay of the connectors needs no browser
- **WHEN** the same recorded session is replayed by `cargo test`
- **THEN** the document after each input equals the recorded one, routes included

### Requirement: Connectors keep the board fluid

The system SHALL keep the budget of "Interaction stays fluid at baseline size" (see `board-core`) with connectors: a pointer move event SHALL be handled, from the browser event to the updated drawing, in at most 8 ms at the 95th percentile, and the median frame interval SHALL stay within 10 % of the refresh interval of an idle page, on the baseline document of 10 Bases and 200 shapes to which 50 elbow connectors are added between its shapes, at least 20 of them attached to the dragged Base or to its members, while the Base is dragged and every attached connector follows it at each move.

#### Scenario: Free drag with connectors at baseline size
- **WHEN** the user drags a Base with 19 members through free area on the baseline document holding 50 connectors, at least 20 of them attached to the Base or its members, with 120 pointer moves
- **THEN** the 95th percentile of the move handling time is at most 8 ms and the median frame interval is within 10 % of the idle refresh interval

### Requirement: A selected element shows four connection handles

The system SHALL draw four **connection handles** when exactly one shape is selected, its definition says that a connector may be attached to it (see "The connector is a free element of the table"), it is not a Base drawn as a marker (see `base-marker`), no gesture is running, no creation tool is armed and its text is not open for editing. There SHALL be one handle for each of its four anchors (see "Each end of a connector is free or attached at an anchor"): its centre SHALL lie 14 screen pixels from the anchor along the outward direction of the anchor turned by the angle of the shape (the exact turned direction, not the nearest axis), so that the handles sit just outside the middles of the sides and turn with a turned shape (see `rotation`). Each handle SHALL be a disc 10 screen pixels wide filled with the medium blue `#2f80ed`, the blue of the toolbar, with a white ring 1.5 screen pixels wide around it so that it stays visible on any background; its size and its distance from the anchor SHALL be in screen pixels and SHALL NOT follow the zoom. The handles SHALL be drawn above the shapes. They SHALL be separate from the eight resize handles of `shape-resize`, which keep their place and their meaning. No connection handle SHALL be drawn for several selected shapes or a selected group (see `selection-composition`), for the small markers — a Base drawn as a marker, the avatars, the stars, the lifecycle badges and the teaming options — for the legend or for a connector. The handles SHALL go as soon as one of these conditions stops holding: when the shape is deleted, reduced to a marker, left by a switch of page, opened for editing or dragged, and they SHALL come back when the conditions hold again. A handle SHALL NOT be a shape, SHALL NOT be in the document or in an export, SHALL NOT be an undo step, and SHALL be hidden from screen readers like the other handles of the board.

#### Scenario: The handles sit just outside the middles of the sides
- **WHEN** a rectangle of 160 by 100 at (100, 100) is the only selected shape at 100 % zoom
- **THEN** four connection handles are drawn, centred at (180, 86), (274, 150), (180, 214) and (86, 150)

#### Scenario: The handles are blue discs with a white ring
- **WHEN** a rectangle is the only selected shape
- **THEN** each connection handle is a disc 10 screen pixels wide filled with `#2f80ed` and ringed with white

#### Scenario: The handles keep their size and their distance at every zoom
- **WHEN** the camera is at 200 % and a rectangle of 160 by 100 at (100, 100) is the only selected shape
- **THEN** each connection handle is still 10 screen pixels wide, and the handles are centred at (180, 93), (267, 150), (180, 207) and (93, 150), 14 screen pixels from the anchors

#### Scenario: Every connectable kind shows the handles
- **WHEN** the user selects alone, in turn, a Base, a Turf, a Crew bar, a Forum, an oval, a rectangle, a diamond, a triangle, an image, a Post-it, a free text and a card
- **THEN** four connection handles are drawn each time, one outside each anchor of the selected shape

#### Scenario: The small markers show no connection handle
- **WHEN** the user selects alone, in turn, a Base drawn as a marker, an avatar, an Investment Horizon star, a lifecycle badge and a teaming option
- **THEN** no connection handle is drawn for any of them

#### Scenario: The legend and a connector show no connection handle
- **WHEN** the user selects the legend alone, then a connector alone
- **THEN** no connection handle is drawn in either case

#### Scenario: The handles go with a deleted element
- **WHEN** a rectangle is the only selected shape and the user presses Delete
- **THEN** no connection handle is drawn

#### Scenario: The handles go with a Base reduced to a marker
- **WHEN** an empty Base is the only selected shape and the user presses the button of the Base toolbar that reduces it to a marker
- **THEN** no connection handle is drawn and the marker is still selected

#### Scenario: The handles stay on their page
- **WHEN** a rectangle is the only selected shape of the first page and the user switches to the second page, then back to the first
- **THEN** no connection handle is drawn on the second page, and the four handles of the rectangle are drawn again on the first

#### Scenario: The handles hide while the text is open
- **WHEN** the user double clicks a selected Post-it so that its text is open for editing, then leaves the edit mode with Escape
- **THEN** no connection handle is drawn while the text is open, and the four handles are drawn again after

#### Scenario: The handles hide while the element is dragged
- **WHEN** the user drags a selected rectangle 100 pixels to the right without releasing, then releases
- **THEN** no connection handle is drawn during the drag, and after the release the four handles are drawn outside the anchors of the moved rectangle

#### Scenario: The handles hide while a creation tool is armed
- **WHEN** a rectangle is the only selected shape and the user arms the Post-it tool of the palette
- **THEN** no connection handle is drawn while the tool is armed

#### Scenario: The connection handles are not in an export
- **WHEN** a rectangle is the only selected shape and the user exports an SVG
- **THEN** the file holds the rectangle and no connection handle

### Requirement: Dragging a connection handle draws a connector

The system SHALL start drawing a connector when the user presses a connection handle — within 7 screen pixels of its centre — and moves the pointer 4 screen pixels or more (see "A press on a connection handle draws a connector" in `board-interaction`). It SHALL then create a connector with the elbow route and the default look of its kind (no style field), whose start is attached to the selected shape at the anchor of the pressed handle and whose end follows the pointer: at each move the end SHALL be free at the point of the pointer in document units, or attached by the rule of "An end snaps to the connection handle of an element", and the route SHALL be computed again in the same input, so that the drawing shows the connector and its route live during the drag. The connector SHALL be created on top of the free stack (see `stacking-order`) and SHALL never be contained. At the release the end SHALL stay as the last position of the pointer gives it, and the connector SHALL become the only selected shape, showing its two end handles and no connection handle. A free end SHALL be the point of the pointer exactly: the magnet of `grid-snap` and the alignment guides of `alignment-guides` SHALL NOT move it, and no alignment guide SHALL be drawn during the gesture. A press on a connection handle released before 4 screen pixels of movement SHALL create nothing, SHALL keep the selection and SHALL add no undo step.

#### Scenario: A drag to an empty point leaves a free end
- **WHEN** a rectangle A of 160 by 100 at (100, 100) is the only selected shape at 100 % zoom, and the user presses its right connection handle, drags the pointer to (500, 400), away from every shape, and releases
- **THEN** the document holds one connector that starts attached to the right anchor of A and ends free at (500, 400), and its route is (260, 150), (500, 150), (500, 400)

#### Scenario: The route is drawn during the drag
- **WHEN** the user presses the right connection handle of the same selected rectangle A and drags the pointer to (500, 400) without releasing
- **THEN** the connector is already drawn, attached to the right anchor of A, with the route (260, 150), (500, 150), (500, 400)

#### Scenario: A drawn connector is an elbow with the default look and is selected
- **WHEN** the user draws a connector from the right connection handle of a selected rectangle to an empty point and releases
- **THEN** the connector has the elbow route and no style field, its line is drawn with the stroke `#000000` and the width 2, it is the only selected shape, its two end handles are drawn, and no connection handle is drawn

#### Scenario: A drawn connector goes on top of the free stack
- **WHEN** a page holds a rectangle A and a Post-it created after it, A is selected, and the user draws a connector from A to an empty point
- **THEN** the connector is the last shape of the paint order and has no parent

#### Scenario: The magnet does not move a free end
- **WHEN** the magnet is on, a rectangle A of 160 by 100 at (100, 100) is selected at 100 % zoom, and the user draws a connector from its right connection handle to (507, 413), away from every shape
- **THEN** the connector ends free at (507, 413)

### Requirement: An end snaps to the connection handle of an element

The system SHALL, while an end of a connector is dragged — the end of a connector being drawn, or an end moved by its end handle (see "Dragging an end of a selected connector detaches and attaches it") — draw the connection handles of every **target** element under the pointer: an element of the current page whose definition says that a connector may be attached to it, that is not a small marker (a Base drawn as a marker, an avatar, a star, a lifecycle badge or a teaming option) and that is not the dragged connector, when the pointer lies where a click would hit it (see "Selecting shapes with a click" in `board-interaction`) or within 16 screen pixels of one of its connection handles. The handles SHALL be drawn as in "A selected element shows four connection handles". At each move and at the release, the system SHALL attach the dragged end to the anchor of the nearest connection handle of a target element whose centre lies within **16 screen pixels** of the pointer, the distance being in screen pixels whatever the zoom; when two handles are as near, the one of the element drawn in front SHALL win, and on the same element the first of top, right, bottom and left. When no handle lies within 16 screen pixels, the end SHALL be free at the point of the pointer. A handle of the element the other end is attached to SHALL be a target, so that both ends of a connector may be attached to the same element, but the anchor that the other end of the same connector holds SHALL NOT be: an end released there stays free at the pointer. An element of another page, a small marker, the legend, a connector and a kind that cannot be attached SHALL never be a target.

#### Scenario: The handles under the pointer light up
- **WHEN** rectangles A at (100, 100) and B at (400, 100), both 160 by 100, lie on the page at 100 % zoom, A is selected, and the user draws from the right connection handle of A and holds the pointer at (480, 150) inside B
- **THEN** the four connection handles of B are drawn, centred at (480, 86), (574, 150), (480, 214) and (386, 150), and no other connection handle is drawn

#### Scenario: A release on the handle of another element attaches the end
- **WHEN** the user draws from the right connection handle of A to the left connection handle of B, at (386, 150), and releases
- **THEN** the connector starts attached to the right anchor of A, ends attached to the left anchor of B, and its route is (260, 150), (400, 150)

#### Scenario: A release within 16 screen pixels attaches the end
- **WHEN** the user draws from the right connection handle of A and releases at (386, 162), 12 screen pixels from the left connection handle of B
- **THEN** the connector ends attached to the left anchor of B, at (400, 150)

#### Scenario: A release farther than 16 screen pixels leaves the end free
- **WHEN** the user draws from the right connection handle of A and releases at (386, 170), 20 screen pixels from the left connection handle of B and outside B
- **THEN** the connector ends free at (386, 170)

#### Scenario: The snap distance does not follow the zoom
- **WHEN** the camera is at 200 %, and the user draws from the right connection handle of A and releases 12 screen pixels below the left connection handle of B, then draws a second connector the same way and releases 20 screen pixels below it, outside B
- **THEN** the first connector ends attached to the left anchor of B and the second ends free at the point of its release

#### Scenario: The nearest handle wins
- **WHEN** a rectangle C of 100 by 60 lies at (330, 180) beside A and B, and the user draws from the right connection handle of A and releases at (384, 160), about 7 screen pixels from the top connection handle of C and about 10 from the left connection handle of B
- **THEN** the connector ends attached to the top anchor of C, at (380, 180)

#### Scenario: A release on a handle of the same element attaches the end
- **WHEN** the user draws from the right connection handle of A and releases on its bottom connection handle, at (180, 214)
- **THEN** the connector starts attached to the right anchor of A and ends attached to the bottom anchor of A

#### Scenario: A Base drawn as a marker is no target
- **WHEN** a page holds a selected rectangle A and an empty Base drawn as a 64 by 64 marker, and the user draws from the right connection handle of A and releases 14 screen pixels to the right of the middle of the right side of the marker
- **THEN** no connection handle of the marker was drawn during the drag and the connector ends free at the point of the release

### Requirement: Dragging an end of a selected connector detaches and attaches it

The system SHALL start the drag of one end of a selected connector when the user presses its end handle (see "A selected connector shows its two end handles") and moves the pointer 4 screen pixels or more. During the drag that end SHALL leave its anchor or its point and follow the pointer, free at the point of the pointer or attached by the rule of "An end snaps to the connection handle of an element", with the route computed again at each move; the other end SHALL NOT change. At the release the end SHALL stay as the last position of the pointer gives it: attached to the anchor of the target handle, or free at the pointer. The selection SHALL NOT change, the connector SHALL keep its place in the free stack, and no shape other than the connector SHALL change: the non-overlap rules of `base-non-overlap`, the magnet and the guides SHALL NOT apply, and moving an end SHALL never move or resize an element. A press on an end handle released before 4 screen pixels of movement SHALL change nothing and SHALL add no undo step. Escape during the drag SHALL give back the end and the route of the press, SHALL add no undo step, and SHALL ignore the rest of the gesture, including the release.

#### Scenario: Dragging an attached end leaves it free
- **WHEN** rectangles A at (100, 100) and B at (400, 100), both 160 by 100, are joined by an elbow connector from the right anchor of A to the left anchor of B, the connector is selected at 100 % zoom, and the user drags its end handle at (400, 150) to (500, 400), away from every shape, and releases
- **THEN** the connector still starts attached to the right anchor of A, ends free at (500, 400), its route is (260, 150), (500, 150), (500, 400), it is still the only selected shape, and A and B have not moved

#### Scenario: Dropping a free end on a handle attaches it
- **WHEN** an elbow connector goes from the right anchor of A to a free end at (500, 400), it is selected, and the user drags its end handle at (500, 400) to the bottom connection handle of B, at (480, 214), and releases
- **THEN** the connector ends attached to the bottom anchor of B, at (480, 200)

#### Scenario: Moving the start of a connector to another element
- **WHEN** a rectangle C of 160 by 100 lies at (100, 300), the connector from the right anchor of A to the left anchor of B is selected, and the user drags its start handle at (260, 150) to the right connection handle of C, at (274, 350), and releases
- **THEN** the connector starts attached to the right anchor of C, at (260, 350), and still ends attached to the left anchor of B

#### Scenario: A press on an end handle over an element drags the end
- **WHEN** the connector from the right anchor of A to the left anchor of B is selected and the user presses its end handle at (400, 150), on the edge of B, and drags the pointer 100 pixels down
- **THEN** the end of the connector follows the pointer, B is not selected and has not moved, and the connector is still the only selected shape

#### Scenario: A press on an end handle without moving changes nothing
- **WHEN** the connector from the right anchor of A to the left anchor of B is selected and the user presses its end handle, moves the pointer 3 pixels and releases
- **THEN** the connector still ends attached to the left anchor of B, it is still the only selected shape, and the history holds no new step

#### Scenario: Escape gives the end back
- **WHEN** the connector from the right anchor of A to the left anchor of B is selected, the user drags its end handle to (500, 400), presses Escape before releasing, moves the pointer further and releases
- **THEN** the connector ends attached to the left anchor of B, its route is (260, 150), (400, 150), and the history holds no new step

#### Scenario: An end is not attached to the anchor of the other end
- **WHEN** the connector from the right anchor of A to the left anchor of B is selected and the user drags its end handle to the right connection handle of A, at (274, 150), and releases
- **THEN** the connector still starts attached to the right anchor of A and ends free at (274, 150)

### Requirement: Drawing a connector and moving an end are one undo step each

The system SHALL record the drawing of a connector from a connection handle as exactly one undo step, recorded at the release, and the drag of an end by its end handle as exactly one undo step, recorded at the release (see `undo-redo`). An undo of a drawing SHALL remove the connector, and its redo SHALL give it back with the same id, the same ends and the same route; an undo of the move of an end SHALL give back the end, attached or free, and the route of before the gesture, and its redo those of after it. A gesture canceled with Escape or released under the threshold SHALL add no step and SHALL keep the redo stack.

#### Scenario: Drawing a connector is one undo step
- **WHEN** the user draws a connector from the right connection handle of A to the left connection handle of B, presses undo once and then redo once
- **THEN** after the undo the document holds no connector, after the redo it holds the connector from the right anchor of A to the left anchor of B with the route (260, 150), (400, 150), and the history holds one step for the gesture

#### Scenario: Moving an end is one undo step
- **WHEN** the connector from the right anchor of A to the left anchor of B is selected, the user drags its end handle to (500, 400) and releases, presses undo once and then redo once
- **THEN** the undo gives back the end attached to the left anchor of B and the route (260, 150), (400, 150), and the redo the free end at (500, 400) and the route (260, 150), (500, 150), (500, 400)

#### Scenario: A canceled drawing leaves no step
- **WHEN** the user drags A 50 pixels down and releases, presses undo, clicks A, then draws a connector from its right connection handle and presses Escape before releasing
- **THEN** the document holds no connector, the history holds no new step, and redo still gives back the move of A

### Requirement: A session that draws connectors replays without a browser

The system SHALL replay a recorded session that seeds a document holding rectangles, draws a connector from a connection handle to the handle of another element, draws one to an empty point, cancels a drawing with Escape, drags an end of a selected connector onto a third element, undoes and redoes, with the same document, the same routes, the same selection and the same ids at every step, both in the browser and natively in `cargo test` (see "Deterministic gesture replay" in `board-core`).

#### Scenario: Replay reproduces a session that draws connectors
- **WHEN** the recorded session that draws connectors is replayed in the browser
- **THEN** the document after each input equals the recorded one, connectors and routes included

#### Scenario: Replay of a drawing session needs no browser
- **WHEN** the same recorded session is replayed by `cargo test`
- **THEN** the document after each input equals the recorded one, connectors and routes included

### Requirement: Drawing a connector keeps the board fluid

The system SHALL keep the budget of "Interaction stays fluid at baseline size" (see `board-core`) while a connector is drawn: a pointer move event SHALL be handled, from the browser event to the updated drawing, in at most 8 ms at the 95th percentile, and the median frame interval SHALL stay within 10 % of the refresh interval of an idle page, on the baseline document of 10 Bases and 200 shapes holding the 50 connectors of "Connectors keep the board fluid", while the end of a connector drawn from a member of a Base is dragged across the other Bases and their members, so that the handles of many elements light up and the snap is computed at each move.

#### Scenario: Drawing a connector across the baseline document
- **WHEN** the user selects a Crew bar of the baseline document holding 50 connectors, presses its right connection handle and moves the pointer 120 times across the other Bases and their members
- **THEN** the 95th percentile of the move handling time is at most 8 ms and the median frame interval is within 10 % of the idle refresh interval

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

### Requirement: A double click on a connector opens its label

The system SHALL open the label of a connector for editing when the user double clicks the connector — on its line, within the hit band of "The curve route leaves each anchor perpendicular to its side", or on the field of its label — and when the user presses Enter while the connector is the only selected shape, in the shared text editor overlay of `rich-text`, with the caret at the end of the text. A connector that carries no label SHALL open an empty label at the place of "The label of a connector sits on its line", at the fraction 0.5 of its route, whatever the point of the double click. The connector SHALL be the only selected shape while its label is open. While the label is open, the editor SHALL be centred on the point of the label, horizontal, at the font size 14 of the label and at the zoom of the board, and SHALL grow as the text grows up to the width of "The label of a connector wraps at 200 units", staying centred on that point; the connector style bar, the end handles and the connection handles SHALL NOT be shown. Typing, the keys, Enter, Escape, a click outside the editor and the end of the session SHALL be those of the other texts (see `rich-text`): leaving the edit mode SHALL keep the text, drawn on the line where the editor showed it, so that the text does not move when the edit mode opens or closes. A double click on a connector of a selected group SHALL open its label, as for any shape of a group (see `groups`).

#### Scenario: A double click on the line opens an empty label in the middle
- **WHEN** rectangles A at (100, 100) and B at (400, 100), both 160 by 100, are joined by an elbow connector from the right anchor of A to the left anchor of B, whose route is (260, 150), (400, 150), at 100 % zoom, and the user double clicks the line at (290, 150)
- **THEN** the label of the connector is open for editing, empty, and the editor is centred on (330, 150)

#### Scenario: The typed text appears on the line
- **WHEN** the user double clicks the line of the same connector, types "Yes" and clicks the empty canvas
- **THEN** the edit mode is closed, the connector holds a label whose letters are "Yes", drawn horizontally in `#000000` at the font size 14 in a field centred on (330, 150), and the connector is still attached to A and to B

#### Scenario: A double click on the label opens it with its text
- **WHEN** the same connector holds the label "Yes" and the user double clicks the field of the label
- **THEN** the label is open for editing with the text "Yes" in the editor, centred on (330, 150)

#### Scenario: Enter in the label starts a new line
- **WHEN** the user opens the label of the same connector, types "Yes", presses Enter, types "No" and presses Escape
- **THEN** the label holds two paragraphs, "Yes" and "No", and its field, two lines high, is still centred on (330, 150)

#### Scenario: Nothing of the selection is drawn while the label is open
- **WHEN** the user clicks the line of the same connector and then double clicks it
- **THEN** while the label is open, no element with the test id `connector-style-toolbar` is shown, and no end handle and no connection handle is drawn

### Requirement: The label of a connector sits on its line

The system SHALL keep the **centre of the field** of the label of a connector **on its route**, at the point that lies at the fraction `t` of the length of the route measured from its start: for an elbow or a straight route the length along its segments, for a curve route the length along the curve that the board draws (see "The curve route leaves each anchor perpendicular to its side"), within half a document unit. The fraction `t` SHALL be a number between 0 and 1 that the connector holds, 0.5 by default, and it SHALL change only when the user slides the label (see "Dragging the label of a connector slides it along its line" in `text-box`) or by an undo or a redo of that slide. The field SHALL stay horizontal whatever the direction of the line, and SHALL NOT turn with it. Whenever the route of the connector changes — an element it is attached to moves, is resized or is turned, the connector or one of its free ends moves, an end is dragged, a path or a style is chosen, a document is opened, an undo or a redo — the field SHALL keep its fraction `t` and SHALL be placed again at the point of `t` on the new route, in the same input, so that during a gesture the drawing shows the label on the line and not only at the end of the gesture. A route of no length SHALL place the field on its point. The label SHALL be drawn with the connector, at its place in the paint order, above its line.

#### Scenario: The label is in the middle of the line by default
- **WHEN** rectangles A at (100, 100) and B at (400, 100), both 160 by 100, are joined by an elbow connector from the right anchor of A to the left anchor of B, and the user gives it the label "Yes"
- **THEN** the field of the label is centred on (330, 150), half of the length of the route (260, 150), (400, 150), and the connector holds no fraction other than the default

#### Scenario: The label follows a right angle route during a drag
- **WHEN** the same connector carries the label "Yes", the magnet is off, and the user drags B 100 pixels down at 100 % zoom without releasing, then releases
- **THEN** before the release the route is (260, 150), (330, 150), (330, 250), (400, 250) and the field of the label is already centred on (330, 200), half of the length of the route, and it is still centred there after the release

#### Scenario: The label follows a straight route
- **WHEN** the same connector holds the route `straight` and the label "Yes", the magnet is off, and the user drags B 100 pixels down at 100 % zoom and releases
- **THEN** the route is (260, 150), (400, 250) and the field of the label is centred on (330, 200)

#### Scenario: The label follows a curve route
- **WHEN** the same connector holds the route `curve` and the label "Yes", the magnet is off, and the user drags B 100 pixels down at 100 % zoom and releases
- **THEN** the route is one curve from (260, 150) to (400, 250) and the field of the label is centred on (330, 200), the middle of the length of the curve, within half a document unit

#### Scenario: The label keeps its fraction when the path changes
- **WHEN** an elbow connector from the right anchor of A at (100, 100) to the left anchor of B at (400, 300), both 160 by 100, carries the label "Yes" at the fraction 0.25, is selected, and the user chooses the straight entry of the path palette
- **THEN** the route is (260, 150), (400, 350) and the field of the label is centred on (295, 200), a quarter of the length of the segment from its start

#### Scenario: The label stays horizontal on a slanted line
- **WHEN** a straight connector with two free ends at (100, 100) and (300, 300) carries the label "Yes"
- **THEN** the field of the label is centred on (200, 200), its edges are horizontal and vertical, and its letters are drawn upright

### Requirement: The label of a connector wraps at 200 units

The system SHALL lay out the label of a connector at the fixed font size of its kind, 14 document units, or at the imposed text size of the connector when it holds one (see `text-style`), with the line height 1.3, in the font of the system unless the connector holds a font read from a file (see `text-style`), and SHALL wrap its lines at a width of **200 document units**: a word that does not fit on the line goes to the next one, and a word wider than 200 is broken at that width. The field of the label SHALL be the box of its laid out lines: as wide as its widest line and never wider than 200, as high as its lines, and centred on the point of the label (see "The label of a connector sits on its line"); it SHALL grow and shrink with its text and with its size, so that a label at an imposed size is never cut, and SHALL never change the route, the ends or the box of the connector; the cut of the line follows the field (see "The line of a connector is cut behind its label"). The size of the field SHALL be measured by the page from the drawn text and SHALL reach the system as data of the recorded inputs, as the measure of every other text (decision 0013). The field SHALL have no fill and no outline: only its letters are drawn, and the board shows through between them.

#### Scenario: A short label is one line narrower than its maximum width
- **WHEN** the connector from the right anchor of A at (100, 100) to the left anchor of B at (400, 100), both 160 by 100, carries the label "Yes"
- **THEN** the field of the label is one line high, 18.2 document units within half a unit, narrower than 40 document units, and centred on (330, 150)

#### Scenario: A long label wraps at 200
- **WHEN** the same connector carries the label "The platform team funds the shared payment service every quarter of the year"
- **THEN** the field of the label is at most 200 document units wide and wider than 150, it is at least two lines high, every letter lies inside it, and it is still centred on (330, 150)

#### Scenario: The field follows the text
- **WHEN** the same connector carries the label "Yes", and the user opens it, adds " and no" at the end and leaves the edit mode
- **THEN** the field of the label is wider than before, still one line high, and still centred on (330, 150)

#### Scenario: The label is drawn with no fill and no outline
- **WHEN** the same connector carries the label "Yes"
- **THEN** the drawing of the label holds its letters and no filled surface and no outline around its field

#### Scenario: A label at an imposed size grows its field
- **WHEN** a connector carries the label "Yes" and the user gives it the size 40 in the toolbar of the open label and leaves the edit mode
- **THEN** "Yes" is drawn at 40, whole, the field of the label holds it, the line is cut behind the grown field, and the route and the ends of the connector have not moved

#### Scenario: A label at an imposed size still wraps at 200
- **WHEN** a connector carries a label of twenty words and the user gives it the size 24
- **THEN** the label is drawn at 24 on several lines, and its field is no wider than 200 units

### Requirement: The line of a connector is cut behind its label

The system SHALL NOT draw the line of a connector, nor its arrowheads, inside the **cut** of its label: the box of the field of the label (see "The label of a connector wraps at 200 units") grown by **4 document units** on each side. The cut SHALL let what lies behind the connector show through: it SHALL be made by masking the line and its heads, or by drawing the line in sub-paths that stop at the edge of the cut, and SHALL never be a filled rectangle drawn over the line. The rest of the line and of its heads SHALL be drawn as before, in its color, its width and its dash style. While the label is open for editing, the cut SHALL be the box of the field of the editor grown by 4 document units, and SHALL follow it as the text grows. A connector that carries no label SHALL be drawn whole, with no cut. The cut SHALL NOT change the hit test of the line outside the field: a press on the field is a press on the label (see "A click on the label of a connector selects the connector").

#### Scenario: The line is cut behind the field
- **WHEN** the connector from the right anchor of A at (100, 100) to the left anchor of B at (400, 100), both 160 by 100, carries the label "Yes"
- **THEN** the line and the open arrow of the connector are drawn through a cut whose hole is the box of the field of the label grown by 4 document units on each side, and the drawing of the connector holds no filled rectangle over its line

#### Scenario: The line is cut behind the open editor
- **WHEN** the user double clicks the line of the same connector and types "Yes" without leaving the edit mode
- **THEN** the hole of the cut of the line is the box of the field of the editor grown by 4 document units on each side

#### Scenario: The cut follows the label on a moved route
- **WHEN** the same connector carries the label "Yes", the magnet is off, and the user drags B 100 pixels down at 100 % zoom and releases
- **THEN** the hole of the cut is centred on (330, 200), on the field of the label

#### Scenario: A connector with no label is drawn whole
- **WHEN** the same connector carries no label
- **THEN** its line is drawn with no cut

### Requirement: Emptying the label of a connector removes it

The system SHALL remove the label of a connector when the user leaves the edit mode of a label whose text is empty, with no letter and only empty paragraphs: the connector SHALL then hold no text and no fraction, and its line SHALL be drawn whole, with no cut. A label opened and left empty on a connector that had none SHALL change nothing and SHALL add no undo step. A label typed again later SHALL start at the fraction 0.5.

#### Scenario: Emptying the label removes it and its cut
- **WHEN** the connector from the right anchor of A at (100, 100) to the left anchor of B at (400, 100), both 160 by 100, carries the label "Yes" slid to the fraction 0.75, and the user opens the label, selects all of its text, presses Delete and presses Escape
- **THEN** the document holds no text and no fraction for the connector, no label is drawn and its line is drawn with no cut

#### Scenario: A new label after an emptied one starts in the middle
- **WHEN** the user empties the label of the same connector as above, then double clicks its line, types "No" and presses Escape
- **THEN** the field of the label "No" is centred on (330, 150)

#### Scenario: An empty label left at once adds no step
- **WHEN** the user draws a connector from the right connection handle of a selected rectangle to an empty point and releases, double clicks its line, presses Escape and presses undo once
- **THEN** the connector is gone: the undo reverted its drawing, the empty edit session having added no step

### Requirement: A click on the label of a connector selects the connector

The system SHALL hit a connector on the field of its label as on its line, at the place of the connector in the paint order: a click — a press released after moving less than 4 screen pixels — on the field SHALL select the connector with the rules of "Selecting shapes with a click" in `board-interaction` (the connector alone, its group as a unit, Shift adding or removing it), SHALL NOT open the label and SHALL select no text box. The field SHALL be hit on the box of its laid out lines, not on the 4 units of the cut around it. A shape drawn in front of the connector SHALL be hit before its label.

#### Scenario: A click on the label selects the connector
- **WHEN** nothing is selected, the connector from the right anchor of A at (100, 100) to the left anchor of B at (400, 100), both 160 by 100, carries the label "Yes", and the user clicks the centre of its field
- **THEN** the connector is the only selected shape, its two end handles and the connector style bar are shown, no text editor is open and no text box outline is drawn

#### Scenario: A Shift click on the label adds the connector to the selection
- **WHEN** the rectangle A is selected and the user Shift-clicks the centre of the field of the label of the same connector
- **THEN** A and the connector are selected

### Requirement: Editing and sliding the label of a connector are one undo step each

The system SHALL record each edit session of the label of a connector that changes its text as exactly one undo step, recorded when the edit mode closes, as for any text (see "Editing text and resizing are undo steps" in `undo-redo`), the removal of an emptied label included; and each completed slide of the label along its line (see "Dragging the label of a connector slides it along its line" in `text-box`) as exactly one undo step, recorded at the release. An undo of an edit SHALL give back the text, the fraction and the cut of before the session, and its redo those of after it; an undo of a slide SHALL give back the fraction of before the slide, and its redo the fraction of after it, the text, the ends and the route of the connector being unchanged. A slide canceled with Escape, a slide released at the fraction of its press, a press on the label released under the threshold and an edit session that changes nothing SHALL add no step and SHALL keep the redo stack.

#### Scenario: Editing the label is one undo step
- **WHEN** the user double clicks the line of the connector from the right anchor of A at (100, 100) to the left anchor of B at (400, 100), both 160 by 100, types "Yes", presses Escape, presses undo once and then redo once
- **THEN** after the undo the connector holds no label and its line is drawn whole, and after the redo it holds the label "Yes" centred on (330, 150) with the line cut behind it

#### Scenario: Sliding the label is one undo step
- **WHEN** the same connector carries the label "Yes", the user drags its field 30 pixels to the right at 100 % zoom and releases, presses undo once and then redo once
- **THEN** the undo puts the field back on (330, 150) with the default fraction, and the redo on (360, 150) with the fraction 5/7, within one thousandth

#### Scenario: Emptying the label is one undo step
- **WHEN** the same connector carries the label "Yes", the user empties it and leaves the edit mode, then presses undo once
- **THEN** the connector holds the label "Yes" again, centred on (330, 150), with the line cut behind it

### Requirement: The label of a connector is copied with it

The system SHALL keep the label of a connector — its text, its text color and its fraction — when the connector is copied, cut and pasted, duplicated with the shortcut or with a drag with Alt (see "A copied connector keeps the attachments it can" in `clipboard`), in the same window, in another window and on another page, and when the document is saved and opened (see "The label of a connector travels in the file" in `document-file`). The label of the copy SHALL be placed at its fraction of the route of the copy. A copy that holds a fraction that is not a number SHALL be pasted with the fraction 0.5, a fraction outside 0 and 1 SHALL be pasted clamped to it, and the paste SHALL NOT be refused for it. Each paste, duplicate and drag with Alt SHALL stay one undo step.

#### Scenario: Copy and paste keep the label of a connector
- **WHEN** a straight connector with two free ends at (100, 100) and (300, 100) carries the label "Yes" in Red at the fraction 0.25, it is selected, and the user copies it and pastes
- **THEN** the pasted connector carries the label "Yes", drawn `#bf3a39`, at the fraction 0.25 of its own route, and the first connector is unchanged

#### Scenario: Duplicate keeps the label of a connector
- **WHEN** the same connector is selected and the user presses the duplicate shortcut
- **THEN** the new connector carries the label "Yes" at the fraction 0.25, its field centred on (174, 124), a quarter of its route moved 24 units to the right and 24 down

#### Scenario: A duplicate of joined elements keeps the label on the new connector
- **WHEN** two rectangles and the connector that joins them, which carries the label "Yes", are selected and the user presses the duplicate shortcut
- **THEN** the new connector joins the two new rectangles and carries the label "Yes" at the same fraction, centred on the middle of its own route

### Requirement: A selected connector shows its two end handles

The system SHALL draw a selected connector with a handle on each of its two ends, at the points where its route starts and ends, drawn in screen pixels so that their size does not follow the zoom, in place of the box outline, the eight resize handles and the rotation handle that a selected shape shows; it SHALL show none of these for a connector. A press within 7 screen pixels of the centre of an end handle SHALL start the drag of that end (see "Dragging an end of a selected connector detaches and attaches it") and SHALL win over the line, over the label and over every shape under it; a press elsewhere on the line SHALL select and drag the connector as before. A connector SHALL show neither the shape toolbar of `shape-toolbar` nor the shape style bar of `shapes`: a selection of connectors shows the connector style bar of "Selecting connectors shows the connector style bar", and the end handles stay drawn while it is shown. A double click on a connector, and Enter while it is the only selected shape, SHALL open its label for editing (see "A double click on a connector opens its label").

#### Scenario: A selected connector shows two end handles
- **WHEN** the user clicks the line of a connector from (300, 300) to (500, 400)
- **THEN** a handle is drawn at (300, 300) and one at (500, 400), and no resize handle, no rotation handle and no box outline is drawn for it

#### Scenario: Enter opens the empty label of a connector
- **WHEN** the user clicks the line of a connector that carries no label and then presses Enter
- **THEN** the label of the connector is open for editing, empty, and the connector is still the only selected shape

#### Scenario: A selected connector shows no shape toolbar
- **WHEN** the user clicks the line of a connector
- **THEN** no element with the test id `shape-toolbar` or `shape-style-toolbar` is shown, the connector style bar is shown, and the two end handles are drawn

### Requirement: The line color of a connector can be a document color

The system SHALL show the Document colors row of "Every color picker of the shared palette shows the document colors" in `shape-toolbar` in the line color palette of the connector style bar, after the fifteen swatches. Pressing a swatch of the row SHALL give every selected connector the color of its slot as its stroke and a reference to that slot, under the rules of "A document color picked for an element follows its slot" in `shape-toolbar`, as **one** undo step for all of them (see "The connector style bar applies to every connector of the selection"), and SHALL close the palette. The arrowheads SHALL be drawn in that color as in every line color. Every swatch of the palette SHALL remove the reference, Black included. A swatch of the row SHALL be pressed when every selected connector references its slot; no swatch of the row SHALL be pressed when they reference different slots or when some reference none. The reference SHALL change neither the dash style, nor the heads, nor the route, nor the width, nor the label of a connector; the text color of the label of a connector is a text color (see `text-style`) with a reference of its own.

#### Scenario: Choosing a document color colors the line and its heads
- **WHEN** slot 2 holds `#336699`, a connector is selected and the user presses `doc-color-2` in its line color palette
- **THEN** the line and the open arrow at its end are drawn `#336699`, the document holds the stroke `#336699` and a reference to slot 2 for the connector, and the palette is closed

#### Scenario: Choosing a document color for a line is one undo step
- **WHEN** slot 2 holds `#336699`, two connectors with a red and a blue line are selected, the user presses `doc-color-2`, presses undo once and then redo once
- **THEN** the undo gives the first line red and the second blue again with no reference, and the redo draws both `#336699` with their references to slot 2

#### Scenario: A palette line color drops the reference
- **WHEN** slot 2 holds `#336699`, a connector's line references slot 2, the user chooses the Green swatch, and then sets slot 2 to `#aa3300` and presses Apply
- **THEN** the line is drawn `#227901` after both, and the connector holds no reference

### Requirement: A selected curve connector shows its knots and control handles

The system SHALL draw, on a curve connector that is the only selected shape, unlocked and editable by the participant, its interior knots and the control handles of its curve, in screen pixels, besides its two end handles. Straight connectors, locked ones, a selection of several shapes and a read-only board SHALL show none; a right-angle connector shows its points and segment handles instead (see "A selected right-angle connector shows its points and segment handles"). They SHALL hide while the label is open and while the connector or an end is dragged, and SHALL NOT be exported.

#### Scenario: An automatic curve shows its two control handles
- **WHEN** rectangles A at (100, 100) and B at (380, 260), both 160 by 100, are joined by a curve connector from the right anchor of A to the left anchor of B, and the user clicks its line
- **THEN** a control handle `[data-part=path-control]` is drawn at (360, 150) and one at (280, 310), each with a thin arm `[data-part=path-arm]` to its end, no knot `[data-part=path-knot]` is drawn, and the two end handles are drawn

#### Scenario: An edited curve shows its knots and all its control handles
- **WHEN** the same connector holds one interior knot at (320, 230) with the control handles (315, 190) and (325, 270), and the start and end control handles (310, 150) and (330, 310), and the user clicks its line
- **THEN** one knot is drawn at (320, 230) as a white square with a blue outline, and four control handles are drawn at (310, 150), (315, 190), (325, 270) and (330, 310)

#### Scenario: An elbow or a straight connector shows no path handle
- **WHEN** the user selects an elbow connector, then a straight connector
- **THEN** neither shows a path handle of a curve, a control handle `[data-part=path-control]` or an arm; the straight connector shows no point handle `[data-part=path-knot]` and no segment handle `[data-part=path-segment]` either; the elbow shows only the point and segment handles of "A selected right-angle connector shows its points and segment handles"; and each shows its two end handles

#### Scenario: A connector selected with another shape shows no path handle
- **WHEN** the curve connector and rectangle A are selected together
- **THEN** no knot and no control handle is drawn

#### Scenario: A locked curve shows no path handle
- **WHEN** the curve connector is locked and the user clicks its line
- **THEN** no knot and no control handle is drawn

#### Scenario: The path handles hide while the label is open
- **WHEN** the curve connector is selected and the user double clicks its line
- **THEN** its label is open for editing and no knot and no control handle is drawn

#### Scenario: The path handles keep their size at every zoom
- **WHEN** the curve connector is selected at 50 % and then at 200 % zoom
- **THEN** each control handle has the same size in screen pixels at both zooms

### Requirement: Dragging a knot or a control handle reshapes the curve

The system SHALL let the user drag a knot or a control handle of a selected curve connector with the primary button. A knot carries its two control handles; a control handle moves alone, its knot staying. The magnet and the guides SHALL NOT move them. A press within 7 screen pixels of a knot or handle SHALL win over the line, the label and the shapes under it, and an end handle SHALL win over both. Escape SHALL give the curve back.

#### Scenario: Dragging a knot moves it with its handles
- **WHEN** the curve from the right anchor of A at (100, 100) to the left anchor of B at (380, 260) holds the knot (320, 230) with the handles (315, 190) and (325, 270), the end handles (310, 150) and (330, 310), the magnet is on, and the user drags the knot 100 pixels to the right at 100 % zoom and releases
- **THEN** the route is (260, 150), (310, 150), (415, 190), (420, 230), (425, 270), (330, 310), (380, 310) and the connector is still attached to A and to B

#### Scenario: Dragging the control handle of an automatic curve edits it
- **WHEN** the automatic curve from the right anchor of A at (100, 100) to the left anchor of B at (380, 260) is selected and the user drags its control handle at (360, 150) 60 pixels down at 100 % zoom and releases
- **THEN** the route is (260, 150), (360, 210), (280, 310), (380, 310), the curve is drawn through it, and the connector holds a manual path

#### Scenario: The route follows a knot during the drag
- **WHEN** the user drags the knot at (320, 230) of the same edited curve 100 pixels to the right without releasing
- **THEN** the line is already drawn through (420, 230) before the release

#### Scenario: An end handle wins over a control handle on it
- **WHEN** an edited curve has its start control handle 3 document units from its start at 100 % zoom and the user presses on the start and drags it to the empty canvas
- **THEN** the start of the connector is detached and free where the pointer was released, and the control handle kept its offset from the start

#### Scenario: Escape gives the curve back during a knot drag
- **WHEN** the user drags the knot at (320, 230) 100 pixels to the right, presses Escape before releasing, then releases
- **THEN** the route is (260, 150), (310, 150), (315, 190), (320, 230), (325, 270), (330, 310), (380, 310) again and the history holds no new step

#### Scenario: A press on a knot without moving changes nothing
- **WHEN** the user presses on the knot at (320, 230) and releases without moving
- **THEN** the route has not changed, the connector is still the only selected shape and the history holds no new step

### Requirement: An interior knot is a smooth join

The system SHALL keep the two control handles of every interior knot on one line through the knot, on either side of it, so that the curve passes the knot without a corner. Dragging one of them SHALL turn the other around the knot to the opposite direction, keeping its own distance from the knot. Sharp joins SHALL NOT be offered.

#### Scenario: Dragging a handle turns the opposite handle
- **WHEN** the edited curve holds the knot (320, 230) with the handles (315, 190) and (325, 270), and the user drags the handle at (325, 270) to (365, 230) at 100 % zoom
- **THEN** the route is (260, 150), (310, 150), (279.69, 230), (320, 230), (365, 230), (330, 310), (380, 310) within one hundredth of a document unit: the other handle lies on the opposite side at its former distance 40.31 from the knot

#### Scenario: The end control handles turn nothing
- **WHEN** the user drags the start control handle of the same curve from (310, 150) to (310, 100)
- **THEN** only that point of the route changes, to (310, 100), and the knot and its two handles stay where they were

### Requirement: An Alt click on the line of the curve inserts a knot

The system SHALL insert an interior knot when the user Alt-clicks (Option-clicks on macOS) the line of a curve connector that shows its path handles, at the point of the curve nearest the press, splitting that segment so that the drawn curve does not change. A press that moves 4 screen pixels or more, or that lands on a knot, a handle or the label, SHALL insert nothing.

#### Scenario: An Alt click inserts a knot without changing the curve
- **WHEN** the automatic curve from the right anchor of A at (100, 100) to the left anchor of B at (380, 260), route (260, 150), (360, 150), (280, 310), (380, 310), is selected and the user holds Alt and clicks its line at (320, 230)
- **THEN** the route is (260, 150), (310, 150), (315, 190), (320, 230), (325, 270), (330, 310), (380, 310), a knot is drawn at (320, 230), every point of the drawn line lies within one hundredth of a document unit of the former curve, and the connector is still the only selected shape

#### Scenario: A knot is inserted on the segment that was clicked
- **WHEN** the curve holds the knot (320, 230) and the user Alt-clicks its line at the point of the parameter one half of its second segment, (333.13, 285)
- **THEN** the route holds two interior knots, (320, 230) first and (333.13, 285) second, within one hundredth of a document unit, and the drawn line has not changed

#### Scenario: An Alt click on an unselected connector only selects it
- **WHEN** the curve connector is not selected and the user Alt-clicks its line
- **THEN** the connector is selected, its route has not changed and no shape was added

#### Scenario: An Alt click on a straight connector inserts nothing
- **WHEN** a straight connector is selected and the user Alt-clicks its line
- **THEN** its route is still one segment and the history holds no new step

#### Scenario: An Alt click on a curve selected with another shape inserts nothing
- **WHEN** the curve connector and rectangle A are selected and the user Alt-clicks the line of the connector
- **THEN** the route has not changed and the connector is the only selected shape

### Requirement: An Alt Shift click on an interior knot removes it

The system SHALL remove an interior knot when the user clicks it with Alt and Shift held (Option and Shift on macOS): the two segments that meet there SHALL become one, from the knot before it to the knot after it, keeping the outer control handle of each. The curve SHALL then be drawn without that knot and keep its manual path. An Alt Shift click elsewhere SHALL change nothing in the document.

#### Scenario: An Alt Shift click removes a knot
- **WHEN** the curve from the right anchor of A at (100, 100) to the left anchor of B at (380, 260) holds the route (260, 150), (310, 150), (315, 190), (320, 230), (325, 270), (330, 310), (380, 310), is selected, and the user holds Alt and Shift and clicks the knot at (320, 230)
- **THEN** the route is (260, 150), (310, 150), (330, 310), (380, 310), no knot is drawn, and the connector still holds a manual path

#### Scenario: An Alt Shift click on the line removes nothing
- **WHEN** the same edited curve is selected and the user holds Alt and Shift and clicks its line away from every knot
- **THEN** the route has not changed, no shape was added, and the history holds no new step

### Requirement: An edited curve is the line of the connector everywhere

The system SHALL draw an edited curve as one cubic segment per pair of consecutive knots (the start, the interior knots, the end), each through its two control handles, and SHALL use that same line for the hit band, the box of the connector (the box of the curve, not of its control points), the direction of the arrowheads (the tangent at each end), the place of the label (its fraction of the whole length) and the exports.

#### Scenario: An edited curve is drawn as one cubic segment per pair of knots
- **WHEN** the route of a curve connector is (260, 150), (310, 150), (315, 190), (320, 230), (325, 270), (330, 310), (380, 310)
- **THEN** its line is drawn as two cubic curves, `M 260 150 C 310 150 315 190 320 230 C 325 270 330 310 380 310`, and an automatic curve of four points is still drawn as one cubic curve

#### Scenario: An edited curve is hit along its length and not along its chord
- **WHEN** a curve connector with free ends at (300, 300) and (500, 300) holds the knot (400, 200) with the handles (375, 200) and (425, 200) and the end handles (350, 300) and (450, 300), nothing is selected, and the user clicks (359.38, 250), on the curve, then the empty canvas, then (400, 299), on the chord
- **THEN** the first click selects the connector and the last click selects nothing

#### Scenario: The box of an edited curve holds the curve
- **WHEN** the same edited curve exists
- **THEN** the box of the connector runs from x 300 to x 500 and from y 200 to y 300

#### Scenario: The label sits at its fraction of the edited curve
- **WHEN** the same edited curve carries the label "Yes" at the default fraction
- **THEN** the field of the label is centred on (400, 200), within half a document unit

#### Scenario: The end arrowhead follows the last control handle
- **WHEN** the end control handle of the same curve is at (450, 250) and the connector has the width 2 and the default heads
- **THEN** the open arrow at its end is drawn as two strokes from (500, 300) to (496.46, 289.39) and to (489.39, 296.46), within one hundredth of a document unit

### Requirement: An edited curve keeps its attachments as its shapes move

The system SHALL keep each end of an edited curve on its anchor when its shape moves, is resized or is turned, and SHALL move the control handle of that end with it, keeping its offset from the end in document axes; the interior knots SHALL stay. When the connector itself is moved, or both its ends move by the same offset in one move, the knots and every handle SHALL move by that offset.

#### Scenario: An attached shape carries its end and its end handle only
- **WHEN** the curve from the right anchor of A at (100, 100) to the left anchor of B at (380, 260) holds the route (260, 150), (310, 150), (315, 190), (320, 230), (325, 270), (330, 310), (380, 310), the magnet is off, and the user drags B 100 pixels down at 100 % zoom and releases
- **THEN** the route is (260, 150), (310, 150), (315, 190), (320, 230), (325, 270), (330, 410), (380, 410), during the drag as after the release, and the connector is still attached to B

#### Scenario: A moved edited curve carries its knots
- **WHEN** the edited curve with free ends at (300, 300) and (500, 300) and the knot (400, 200) is selected, the magnet is off, and the user presses ArrowRight with Shift
- **THEN** every point of its route has moved 10 document units to the right

#### Scenario: The knots of a curve between members follow their Base
- **WHEN** a Base holds two Crew bars joined by an edited curve that holds one knot, and the user drags the Base 100 pixels to the right at 100 % zoom with the magnet off
- **THEN** every point of the route, the knot included, has moved 100 document units to the right

### Requirement: Reset path gives the automatic curve back

The system SHALL show in the connector style bar, while one or more selected connectors hold a manual path (a manual curve, or a manual right-angle route held as `waypoints`), an icon-only button `connector-reset-path` named Reset path in English and Réinitialiser le tracé in French. Pressing it SHALL drop the manual path of every selected connector, which takes its automatic route again, keep the selection, and hide the button. It SHALL drop nothing else: the route kind, the ends and their attachments, the style, the heads and the label with its fraction SHALL stay.

#### Scenario: Reset path gives the automatic curve back
- **WHEN** the curve from the right anchor of A at (100, 100) to the left anchor of B at (380, 260) holds a manual path with the knot (320, 230), is selected, and the user presses `connector-reset-path`
- **THEN** the route is (260, 150), (360, 150), (280, 310), (380, 310), no knot is drawn, the document holds no path for it, the connector is still selected and the button is no longer shown

#### Scenario: Reset path is not shown for an automatic curve
- **WHEN** an automatic curve connector is selected
- **THEN** no element with the test id `connector-reset-path` is shown

#### Scenario: Reset path is named in French
- **WHEN** the interface is in French and an edited curve is selected
- **THEN** the button `connector-reset-path` has the accessible name and the tooltip "Réinitialiser le tracé" and no visible word

#### Scenario: Reset path gives the automatic right-angle route back
- **WHEN** the right-angle connector from the right anchor of A at (100, 100) to the left anchor of B at (400, 300), both 160 by 100, drawn red with a dashed line and the label "Yes" at the fraction 0.25, holds the manual route (260, 150), (370, 150), (370, 350), (400, 350), is selected, and the user presses `connector-reset-path`
- **THEN** the route is (260, 150), (330, 150), (330, 350), (400, 350), the document holds no `waypoints` for it and still holds the route `elbow`, the red dashed line and `labelAt` 0.25, the connector is still selected and the button is no longer shown

#### Scenario: Reset path is not shown for an automatic right-angle route
- **WHEN** a right-angle connector that holds no manual route is selected
- **THEN** no element with the test id `connector-reset-path` is shown

### Requirement: Choosing a path drops the manual path

The system SHALL give a connector that holds a manual path (a manual curve or a manual right-angle route) the automatic route of the path chosen in the path palette when that path differs from its own, and drop its manual path; the label SHALL keep its fraction. Choosing the curve entry for an edited curve, or the right angle entry for an edited right-angle route, SHALL change nothing and add no step.

#### Scenario: Choosing straight drops the manual path
- **WHEN** the edited curve from the right anchor of A at (100, 100) to the left anchor of B at (380, 260) is selected and the user chooses the straight entry of the path palette
- **THEN** the route is (260, 150), (380, 310) and the document holds the route `straight` and no path

#### Scenario: Back to curve gives the automatic curve
- **WHEN** the user then chooses the curve entry
- **THEN** the route is (260, 150), (360, 150), (280, 310), (380, 310), the automatic curve

#### Scenario: The label keeps its fraction when the path is dropped
- **WHEN** the edited curve from the right anchor of A at (100, 100) to the left anchor of B at (380, 260) carries the label "Yes" at the fraction 0.25 and the user chooses the straight entry of the path palette
- **THEN** the connector still holds `labelAt` 0.25 and the field of the label is centred on (290, 190), a quarter of the way along the straight line, within half a document unit

#### Scenario: Choosing curve for an edited curve changes nothing
- **WHEN** an edited curve is selected and the user chooses the curve entry
- **THEN** the route and the manual path have not changed and the history holds no new step

#### Scenario: Choosing straight drops the manual right-angle route
- **WHEN** the right-angle connector from the right anchor of A at (100, 100) to the left anchor of B at (400, 300), both 160 by 100, holds the manual route (260, 150), (370, 150), (370, 350), (400, 350), is selected, and the user chooses the straight entry of the path palette
- **THEN** the route is (260, 150), (400, 350) and the document holds the route `straight` and no `waypoints`

#### Scenario: Back to right angle gives the automatic right-angle route
- **WHEN** the user then chooses the right angle entry
- **THEN** the route is (260, 150), (330, 150), (330, 350), (400, 350), the automatic route

#### Scenario: Choosing right angle for an edited right-angle route changes nothing
- **WHEN** a right-angle connector that holds a manual route is selected and the user chooses the right angle entry
- **THEN** the route and the `waypoints` have not changed and the history holds no new step

### Requirement: A reminder of the path shortcuts is shown while a path is edited

The system SHALL show at the bottom of the board, while a connector shows its path handles on the desktop device class, a short reminder `path-hint` in the language of the interface naming the Alt key Option on macOS and Alt elsewhere. It SHALL take no pointer events, SHALL NOT be exported and SHALL disappear with the path handles.

#### Scenario: The reminder appears with the path handles
- **WHEN** the interface is in English on a system other than macOS and the user selects a curve connector
- **THEN** `path-hint` is shown at the bottom of the board and reads "Alt-click the line: add a point · Alt-Shift-click a point: remove it"

#### Scenario: The reminder names Option on macOS
- **WHEN** the interface is in English on macOS and the user selects a curve connector
- **THEN** `path-hint` reads "Option-click the line: add a point · Option-Shift-click a point: remove it"

#### Scenario: The reminder is translated
- **WHEN** the interface is in French on a system other than macOS and the user selects a curve connector
- **THEN** `path-hint` reads "Alt-clic sur la ligne : ajouter un point · Alt-Maj-clic sur un point : le retirer"

#### Scenario: The reminder names Option and Maj in French on macOS
- **WHEN** the interface is in French on macOS and the user selects a curve connector
- **THEN** `path-hint` reads "Option-clic sur la ligne : ajouter un point · Option-Maj-clic sur un point : le retirer"

#### Scenario: The reminder goes with the path handles
- **WHEN** a curve connector is selected and the user clicks the empty canvas, then selects a straight connector
- **THEN** `path-hint` is not shown after either click

#### Scenario: A tablet shows no reminder
- **WHEN** the page runs on the tablet device class and the user taps the line of a curve connector
- **THEN** the connector is selected and `path-hint` is not shown

### Requirement: An edited path travels with its connector

The system SHALL keep the manual path of a connector through a save and an open, a copy, a duplicate, the duplication of its page and the patches of an online board, so that each copy and each participant draws the same curve. The server of an online board SHALL read the path of a connector put by a patch with the lenient reading of the file (an unreadable path is dropped, the rest of the patch applies), store it with the document and send it to every participant, including one who joins later. A path held by a connector whose route is not `curve`, from a file or from a patch, SHALL be ignored by the drawing.

#### Scenario: A duplicated page keeps the edited curve
- **WHEN** a page holds two rectangles joined by an edited curve that holds one knot, and the user duplicates the page
- **THEN** the new page holds a connector joining its two new rectangles with the same route as the original

#### Scenario: Another participant sees the reshaped curve
- **WHEN** two participants join the same online board holding a curve connector, and the first inserts a knot and drags it 100 pixels to the right
- **THEN** the second participant's board draws the connector through the same route, knot included

#### Scenario: The server keeps the edited path for a later participant
- **WHEN** a participant's patch puts a curve connector holding the `path` with the knot (320, 230) on an online board, and a second participant joins the board afterwards
- **THEN** the patch is accepted and the document the second participant receives holds the same `path`

#### Scenario: The server drops a path that cannot be read
- **WHEN** a participant's patch puts a curve connector holding the `path` `{"start": [50, 0], "end": "left", "knots": 7}`
- **THEN** the patch is accepted, and the connector stored and sent to the participants holds no `path`

#### Scenario: A reader sees no path handle
- **WHEN** a reader of the same online board clicks the line of the curve connector
- **THEN** no knot, no control handle and no `path-hint` is shown

### Requirement: Path editing keeps the automatic curve and the other routes

The system SHALL draw a curve connector that holds no manual path as the automatic curve of "The curve route leaves each anchor perpendicular to its side", and a right-angle connector that holds no `waypoints` as the automatic route of "The elbow route is orthogonal and meets in the middle", so that every board saved before this change opens as before, and SHALL keep the straight route one segment.

#### Scenario: A curve saved without a path opens as the automatic curve
- **WHEN** a `.ttufx` file is opened whose curve connector joins the right anchor of A at (100, 100) to the left anchor of B at (380, 260) and holds no `path`
- **THEN** the route is (260, 150), (360, 150), (280, 310), (380, 310) and the document is not marked as modified

#### Scenario: A straight connector stays one segment
- **WHEN** a straight connector from the right anchor of A at (100, 100) to the left anchor of B at (400, 300), both 160 by 100, is selected and the user Alt-clicks its middle
- **THEN** the route is still (260, 150), (400, 350)

#### Scenario: A right-angle connector saved without waypoints opens as the automatic route
- **WHEN** a `.ttufx` file is opened whose right-angle connector joins the right anchor of A at (100, 100) to the left anchor of B at (400, 300), both 160 by 100, and holds no `waypoints`
- **THEN** the route is (260, 150), (330, 150), (330, 350), (400, 350) and the document is not marked as modified

### Requirement: A selected right-angle connector shows its points and segment handles

The system SHALL draw, on a right-angle (`elbow`) connector that is the only selected shape, unlocked and editable by the participant, besides its two end handles: each of its interior points (its elbows and the points the user inserted) as a point handle `[data-part=path-knot]`, drawn as the knots of a curve are, and a segment handle `[data-part=path-segment]` at the middle of each of its segments, a short bar along the segment, all in screen pixels. A right-angle connector with no manual route SHALL show the points and segments of its automatic route. A locked connector, a selection of several shapes and a read-only board SHALL show none; they SHALL hide while the label is open and while the connector or an end is dragged, and SHALL NOT be exported. A press within 7 screen pixels of an end handle SHALL drag the end, else within 7 screen pixels of a point handle SHALL drag the point, else a press on the field of the label SHALL be a press on the label (see "A click on the label of a connector selects the connector"), else within 7 screen pixels of a segment handle SHALL drag the segment; each wins over the line and the shapes under it. A segment handle SHALL be drawn at the middle of its segment, except when the cut of the label (see "The line of a connector is cut behind its label") covers that middle: it SHALL then be drawn at the middle of the longer part of the segment left outside the cut (the part nearer the start on a tie), and SHALL NOT be drawn when neither part is 12 screen pixels long. A press elsewhere on the line SHALL select and move the connector as before, and a double click on the line, on a point handle or on a segment handle SHALL open the label as a double click on the line does (see "A double click on a connector opens its label"). The reminder of "A reminder of the path shortcuts is shown while a path is edited" SHALL be shown with these handles.

#### Scenario: An automatic right-angle route shows its elbows and segment handles
- **WHEN** rectangles A at (100, 100) and B at (400, 300), both 160 by 100, are joined by a right-angle connector from the right anchor of A to the left anchor of B, route (260, 150), (330, 150), (330, 350), (400, 350), and the user clicks its line
- **THEN** a point handle is drawn at (330, 150) and one at (330, 350), a segment handle at (295, 150), (330, 250) and (365, 350), no control handle `[data-part=path-control]` is drawn, and the two end handles are drawn

#### Scenario: An edited right-angle route shows its inserted points
- **WHEN** the same connector holds the route (260, 150), (330, 150), (330, 250), (330, 350), (400, 350) and the user clicks its line
- **THEN** point handles are drawn at (330, 150), (330, 250) and (330, 350), and segment handles at (295, 150), (330, 200), (330, 300) and (365, 350)

#### Scenario: A right-angle connector selected with another shape shows no path handle
- **WHEN** the right-angle connector and rectangle A are selected together
- **THEN** no point handle and no segment handle is drawn

#### Scenario: A locked right-angle connector shows no path handle
- **WHEN** the right-angle connector is locked and the user clicks its line
- **THEN** no point handle and no segment handle is drawn

#### Scenario: A press on the line away from the handles moves the selected right-angle connector
- **WHEN** a right-angle connector has a free start at (300, 300) and a free end at (500, 400), route (300, 300), (500, 300), (500, 400), is the only selected shape, the magnet is off, and the user presses its line at (340, 300), away from its handles, and drags 100 pixels to the right at 100 % zoom
- **THEN** its ends are at (400, 300) and (600, 400), its route has the same shape moved 100 document units to the right, and it holds no manual route

#### Scenario: The label wins over the segment handle it covers
- **WHEN** the right-angle connector from A to B with the automatic route (260, 150), (330, 150), (330, 350), (400, 350) carries the label "Yes" at the default fraction, is selected, and the user drags the label 60 pixels down at 100 % zoom
- **THEN** the segment handle of the middle segment is drawn on that segment outside the cut of the label, the label has slid down along the line, and the route has not changed

#### Scenario: A double click on a segment handle opens the label
- **WHEN** the right-angle connector from A to B carries no label, is selected, and the user double clicks its segment handle at (330, 250)
- **THEN** its label is open for editing, the route has not changed, and no point and no segment handle is drawn

#### Scenario: The segment handles keep their size at every zoom
- **WHEN** the right-angle connector is selected at 50 % and then at 200 % zoom
- **THEN** each segment handle has the same size in screen pixels at both zooms

#### Scenario: The reminder appears with the handles of a right-angle connector
- **WHEN** the interface is in English on a system other than macOS and the user selects the right-angle connector
- **THEN** `path-hint` is shown at the bottom of the board and reads "Alt-click the line: add a point · Alt-Shift-click a point: remove it"

### Requirement: Dragging a segment of a right-angle connector moves it perpendicular to itself

The system SHALL let the user drag a segment handle of a selected right-angle connector with the primary button: the segment SHALL follow the pointer perpendicular to itself only (a horizontal segment up and down, a vertical one left and right), by the offset of the pointer from the press. Each end of the moved segment that is an elbow SHALL slide with it, so that the next segment stretches and stays horizontal or vertical. An end of the moved segment that cannot slide SHALL stay, joined to the moved segment by a new segment: an attached end of the connector keeps a stub of 20 document units along its direction, then turns; a free end of the connector, or an inserted point on a straight run, turns where it is. The magnet and the guides SHALL NOT move the segment. The route SHALL follow the pointer during the drag; Escape SHALL give the route back; a press without a move SHALL change nothing. The ends of the connector SHALL stay attached.

#### Scenario: Dragging the middle segment moves it sideways
- **WHEN** rectangles A at (100, 100) and B at (400, 300), both 160 by 100, are joined by a right-angle connector from the right anchor of A to the left anchor of B, route (260, 150), (330, 150), (330, 350), (400, 350), the magnet is on, and the user drags the segment handle at (330, 250) 40 pixels to the right and 30 pixels down at 100 % zoom and releases
- **THEN** the route is (260, 150), (370, 150), (370, 350), (400, 350) and the connector is still attached to A and to B

#### Scenario: A segment that meets an attached end gets a stub and a corner
- **WHEN** the user drags the segment handle at (365, 350) of the same automatic route 30 pixels down at 100 % zoom and releases
- **THEN** the route is (260, 150), (330, 150), (330, 380), (380, 380), (380, 350), (400, 350), and the connector still reaches the left anchor of B from its left

#### Scenario: Dragging the one segment of an aligned connector makes a detour
- **WHEN** rectangles A at (100, 100) and B at (400, 100), both 160 by 100, are joined by a right-angle connector from the right anchor of A to the left anchor of B, route (260, 150), (400, 150), and the user drags its segment handle at (330, 150) 50 pixels down at 100 % zoom and releases
- **THEN** the route is (260, 150), (280, 150), (280, 200), (380, 200), (380, 150), (400, 150)

#### Scenario: A free end turns where it is
- **WHEN** a right-angle connector has a free start at (300, 300) and a free end at (500, 400), route (300, 300), (500, 300), (500, 400), and the user drags its segment handle at (400, 300) 50 pixels down at 100 % zoom and releases
- **THEN** the route is (300, 300), (300, 350), (500, 350), (500, 400) and the start is still at (300, 300)

#### Scenario: The route follows a segment during the drag
- **WHEN** the user drags the segment handle at (330, 250) of the right-angle connector from A to B 40 pixels to the right without releasing
- **THEN** the line is already drawn through (370, 150) and (370, 350) before the release

#### Scenario: Escape gives the route back during a segment drag
- **WHEN** the user drags the segment handle at (330, 250) 40 pixels to the right, presses Escape before releasing, then releases
- **THEN** the route is (260, 150), (330, 150), (330, 350), (400, 350) again and the history holds no new step

#### Scenario: A press on a segment handle without moving changes nothing
- **WHEN** the user presses on the segment handle at (330, 250) and releases without moving
- **THEN** the route has not changed, the connector is still the only selected shape and the history holds no new step

### Requirement: Dragging a point of a right-angle connector keeps the route orthogonal

The system SHALL let the user drag a point handle of a selected right-angle connector with the primary button. An elbow SHALL follow the pointer and carry its two segments, each moved perpendicular to itself by the rules of "Dragging a segment of a right-angle connector moves it perpendicular to itself". A point inserted on a straight run SHALL follow the pointer and make an orthogonal detour through it: the route leaves the point before it along the former run up to the level of the pointer, turns to the dragged point, goes on parallel to the former run up to the level of the point after it, and turns back to that point. After each move the route SHALL drop every point that the gesture left on its neighbour, in the middle of a straight run or where the route turns back on itself, except the dragged point, the two ends and the points that already lay in the middle of a straight run before the gesture (points the user inserted). The magnet and the guides SHALL NOT move the point; Escape SHALL give the route back; a press without a move SHALL change nothing.

#### Scenario: Dragging an elbow moves its two segments
- **WHEN** rectangles A at (100, 100) and B at (400, 300), both 160 by 100, are joined by a right-angle connector from the right anchor of A to the left anchor of B, route (260, 150), (330, 150), (330, 350), (400, 350), the magnet is on, and the user drags the point at (330, 350) 30 pixels to the right and 30 pixels down at 100 % zoom and releases
- **THEN** the route is (260, 150), (360, 150), (360, 380), (380, 380), (380, 350), (400, 350) and the connector is still attached to A and to B

#### Scenario: Moving an inserted point makes an orthogonal detour
- **WHEN** the same connector holds the route (260, 150), (330, 150), (330, 250), (330, 350), (400, 350) and the user drags the inserted point at (330, 250) 30 pixels to the left and 30 pixels down at 100 % zoom and releases
- **THEN** the route is (260, 150), (330, 150), (330, 280), (300, 280), (300, 350), (400, 350), and a point handle is drawn at (300, 280)

#### Scenario: Escape gives the route back during a point drag
- **WHEN** the user drags the point at (330, 350) of the automatic route 30 pixels down, presses Escape before releasing, then releases
- **THEN** the route is (260, 150), (330, 150), (330, 350), (400, 350) again and the history holds no new step

### Requirement: An Alt click on a segment of a right-angle connector inserts a point

The system SHALL insert a point when the user Alt-clicks (Option-clicks on macOS) the line of a right-angle connector that shows its path handles, at the point of the segment nearest the press, so that the drawn route does not change; the connector then holds a manual route. An Alt click on a segment handle SHALL insert the point at the press as well. A press that moves 4 screen pixels or more, or that lands on an end handle, a point handle or the label, SHALL insert nothing.

#### Scenario: An Alt click inserts a point without changing the route
- **WHEN** rectangles A at (100, 100) and B at (400, 300), both 160 by 100, are joined by a right-angle connector from the right anchor of A to the left anchor of B, route (260, 150), (330, 150), (330, 350), (400, 350), the connector is selected, and the user holds Alt and clicks (332, 220)
- **THEN** the route is (260, 150), (330, 150), (330, 220), (330, 350), (400, 350), a point handle is drawn at (330, 220), the line is drawn through the same corners as before, and the connector is still the only selected shape

#### Scenario: An Alt click on a segment handle inserts a point
- **WHEN** the same connector holds its automatic route and is selected, and the user holds Alt and clicks its segment handle at (330, 250)
- **THEN** the route is (260, 150), (330, 150), (330, 250), (330, 350), (400, 350) and a point handle is drawn at (330, 250)

#### Scenario: An Alt click on an unselected right-angle connector only selects it
- **WHEN** the right-angle connector is not selected and the user Alt-clicks its line
- **THEN** the connector is selected, its route has not changed and no shape was added

#### Scenario: An Alt click on a right-angle connector selected with another shape inserts nothing
- **WHEN** the right-angle connector and rectangle A are selected and the user Alt-clicks the line of the connector
- **THEN** the route has not changed and the connector is the only selected shape

### Requirement: An Alt Shift click on a point of a right-angle connector removes it

The system SHALL remove an interior point when the user clicks it with Alt and Shift held (Option and Shift on macOS). When the two points next to it lie on one horizontal or vertical line, they SHALL be joined by one segment; otherwise the removed point SHALL be replaced by the opposite corner of the rectangle the two points span. An attached end SHALL still be left along its direction: when the new route would leave it otherwise, the route SHALL leave it over a stub of 20 document units and the next point SHALL move to the level of the stub. The route SHALL then drop the points the removal left on their neighbour, in the middle of a straight run or where the route turns back on itself, except the points that already lay in the middle of a straight run before the removal (points the user inserted). An Alt Shift click elsewhere SHALL change nothing in the document.

#### Scenario: Removing an inserted point gives the former route back
- **WHEN** the right-angle connector from the right anchor of A at (100, 100) to the left anchor of B at (400, 300), both 160 by 100, holds the route (260, 150), (330, 150), (330, 220), (330, 350), (400, 350), is selected, and the user holds Alt and Shift and clicks the point at (330, 220)
- **THEN** the route is (260, 150), (330, 150), (330, 350), (400, 350)

#### Scenario: Removing a moved point joins its neighbours orthogonally
- **WHEN** the same connector holds the route (260, 150), (330, 150), (330, 280), (300, 280), (300, 350), (400, 350), is selected, and the user Alt Shift clicks the point at (300, 280)
- **THEN** the route is (260, 150), (330, 150), (330, 350), (400, 350)

#### Scenario: Removing a point keeps the points the user inserted
- **WHEN** the same connector holds the route (260, 150), (330, 150), (330, 200), (330, 300), (330, 350), (400, 350), is selected, and the user Alt Shift clicks the point at (330, 200)
- **THEN** the route is (260, 150), (330, 150), (330, 300), (330, 350), (400, 350) and a point handle is still drawn at (330, 300)

#### Scenario: Removing an elbow next to an attached end keeps its direction
- **WHEN** the same connector holds its automatic route (260, 150), (330, 150), (330, 350), (400, 350), is selected, and the user Alt Shift clicks the point at (330, 150)
- **THEN** the route is (260, 150), (280, 150), (280, 350), (400, 350) and it still leaves the right anchor of A going right

#### Scenario: An Alt Shift click on the line of a right-angle connector removes nothing
- **WHEN** the same connector is selected and the user holds Alt and Shift and clicks its line away from every handle
- **THEN** the route has not changed, no shape was added, and the history holds no new step

### Requirement: An edited right-angle route is the line of the connector everywhere

The system SHALL draw a right-angle connector that holds a manual route through its ends and its interior points, in that order, with sharp corners, in place of the automatic route of "The elbow route is orthogonal and meets in the middle", and SHALL use that same line for the hit band, the box of the connector, the direction of the arrowheads (the last segment at each end), the place of the label (its fraction of the whole length) and the exports. A point inserted on a straight run SHALL NOT show as a corner.

#### Scenario: An edited right-angle route is hit along its length and not along its chord
- **WHEN** a right-angle connector with free ends at (300, 300) and (500, 300) holds the manual route (300, 300), (300, 200), (500, 200), (500, 300), nothing is selected, and the user clicks (400, 201), then the empty canvas, then (400, 299)
- **THEN** the first click selects the connector and the last click selects nothing

#### Scenario: The box of an edited right-angle route holds the route
- **WHEN** the same edited route exists
- **THEN** the box of the connector runs from x 300 to x 500 and from y 200 to y 300

#### Scenario: The label sits at its fraction of the edited right-angle route
- **WHEN** the same edited route carries the label "Yes" at the default fraction
- **THEN** the field of the label is centred on (400, 200), within half a document unit

#### Scenario: The end arrowhead follows the last segment of the edited route
- **WHEN** the same edited route has the width 2 and the default heads
- **THEN** the open arrow at its end points down and is drawn as two strokes from (500, 300) to (495, 290) and to (505, 290), within one hundredth of a document unit

### Requirement: An edited right-angle route keeps its attachments as its shapes move

The system SHALL keep each end of a right-angle connector that holds a manual route on its anchor when its shape moves, is resized or is turned, and when the end is moved to another anchor by its end handle: the point next to that end SHALL slide to stay in line with it, so that the first (or last) segment stays horizontal or vertical, together with the points that lay on one straight line with it along the slide (a point the user inserted on the first or last segment and the elbow after it), so that every segment stays horizontal or vertical, and the other points SHALL stay. When the direction of the anchor no longer lies along that segment, the route SHALL leave the end over a stub of 20 document units along its direction and the next point SHALL move to the level of the stub. When the connector itself is moved, or both its ends move by the same offset in one move, every point SHALL move by that offset. A manual route that has no interior point left SHALL be dropped, and the connector takes its automatic route again.

#### Scenario: An attached shape carries its end and the point next to it
- **WHEN** the right-angle connector from the right anchor of A at (100, 100) to the left anchor of B at (400, 300), both 160 by 100, holds the manual route (260, 150), (370, 150), (370, 350), (400, 350), the magnet is off, and the user drags B 100 pixels down at 100 % zoom and releases
- **THEN** the route is (260, 150), (370, 150), (370, 450), (400, 450), during the drag as after the release, and the connector is still attached to B

#### Scenario: A point inserted next to an attached end keeps the route at right angles when the shape moves
- **WHEN** the same connector holds the manual route (260, 150), (300, 150), (330, 150), (330, 350), (400, 350), the point (300, 150) inserted on its first segment, the magnet is off, and the user drags A 30 pixels down at 100 % zoom and releases
- **THEN** the route is (260, 180), (300, 180), (330, 180), (330, 350), (400, 350) and every segment is horizontal or vertical

#### Scenario: An end moved to another anchor keeps leaving along its direction
- **WHEN** the same connector holds the manual route (260, 150), (370, 150), (370, 350), (400, 350) and the user drags its end handle from the left anchor of B to the top anchor of B at (480, 300)
- **THEN** the route is (260, 150), (370, 150), (370, 280), (480, 280), (480, 300) and the connector is attached to the top anchor of B

#### Scenario: A moved edited right-angle route carries its points
- **WHEN** the right-angle connector with free ends at (300, 300) and (500, 300) and the manual route (300, 300), (300, 200), (500, 200), (500, 300) is selected, the magnet is off, and the user presses ArrowRight with Shift
- **THEN** every point of its route has moved 10 document units to the right

#### Scenario: The points of a right-angle route between members follow their Base
- **WHEN** a Base holds two Crew bars joined by a right-angle connector that holds a manual route with one inserted point, and the user drags the Base 100 pixels to the right at 100 % zoom with the magnet off
- **THEN** every point of the route, the inserted point included, has moved 100 document units to the right

### Requirement: An edited right-angle route travels with its connector

The system SHALL keep the manual route of a right-angle connector through a save and an open, a copy, a duplicate, the duplication of its page and the patches of an online board, so that each copy and each participant draws the same route. The server of an online board SHALL read the `waypoints` of a connector put by a patch with the lenient reading of the file (see "The edited right-angle route of a connector travels in the file" in `document-file`): waypoints that cannot be read, an empty list and a list two consecutive points of which lie on neither one horizontal nor one vertical line are dropped and the rest of the patch applies, as the curve's `path` is, and it SHALL store the waypoints with the document and send them to every participant, including one who joins later. Waypoints held by a connector whose route is not `elbow`, from a file or from a patch, SHALL be ignored by the drawing.

#### Scenario: A duplicated page keeps the edited right-angle route
- **WHEN** a page holds two rectangles joined by a right-angle connector that holds a manual route with one inserted point, and the user duplicates the page
- **THEN** the new page holds a connector joining its two new rectangles with the same route as the original

#### Scenario: Another participant sees the reshaped right-angle route
- **WHEN** two participants join the same online board holding a right-angle connector, and the first drags its middle segment 40 pixels to the right
- **THEN** the second participant's board draws the connector through the same route

#### Scenario: The server keeps the waypoints for a later participant
- **WHEN** a participant's patch puts a right-angle connector holding the `waypoints` `[[370, 150], [370, 350]]` on an online board, and a second participant joins the board afterwards
- **THEN** the patch is accepted and the document the second participant receives holds the same `waypoints`

#### Scenario: The server drops waypoints that cannot be read
- **WHEN** a participant's patch puts a right-angle connector holding the `waypoints` `"left"`
- **THEN** the patch is accepted, and the connector stored and sent to the participants holds no `waypoints`

#### Scenario: The server drops waypoints that are not orthogonal
- **WHEN** a participant's patch puts a right-angle connector holding the `waypoints` `[[330, 150], [360, 350]]`
- **THEN** the patch is accepted, and the connector stored and sent to the participants holds no `waypoints`

#### Scenario: A reader sees no point and no segment handle
- **WHEN** a reader of the same online board clicks the line of the right-angle connector
- **THEN** no point handle, no segment handle and no `path-hint` is shown
