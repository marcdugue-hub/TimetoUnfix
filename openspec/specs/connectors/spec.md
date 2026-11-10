# connectors Specification

## Purpose
Defines the connector, a free annotation line outside the unFIX norm: its row in the table, its two ends (free or attached at an anchor of a connectable element), its elbow and straight routes, its default look, how it follows its elements live, how moving it moves its free ends only, its end handles, undo, native replay, and fluidity.

## Requirements

### Requirement: The connector is a free element of the table

The system SHALL know one kind of connector, `connector`, a row of the table of definitions (see `shape-definitions`) read through its data and never through its key. A connector is a line between two ends (see "Each end of a connector is free or attached at an anchor"). It is not an unFIX symbol: the visual norm draws no arrows and no connectors, relations being given by position and overlap (V9, `unfix/02-lire-le-schema.md`); connectors are a free annotation layer outside the norm, chosen by the owner of the product, and the system SHALL show no warning about them. The connector SHALL be a **free element** of `stacking-order` (rank 100), drawn in front of every unFIX element and reordered with the commands of that capability (see "A connector takes its place in the free stack by its line" in `stacking-order`). It SHALL never be contained: it takes no parent, whatever lies under it, and a container that moves never carries it; it SHALL contain nothing and take no part in the footprint of a Base. It SHALL cast no shadow (see `shape-shadows`), SHALL NOT be turned (see `rotation`), SHALL have no resize handle, SHALL carry no text and SHALL be listed in no legend (see `legend`). The palette SHALL show no tile for it: a connector comes from a document, a file or the clipboard, or is drawn from the connection handles of a selected element (see "Dragging a connection handle draws a connector"). Its box SHALL be the bounding box of its route, kept by the system and never set by hand. Each definition SHALL say whether a connector may be attached to the shapes of its kind (**connectable**): the four Base types, the four Turf types and the old Turf kind, the seven Crews, the ten Forums, the four free shapes of `shapes`, the image, the Post-it, the free text and the card SHALL be connectable, and the avatars, the stars, the lifecycle badge, the teaming options, the legend and the connector itself SHALL NOT be.

#### Scenario: The table holds the connector
- **WHEN** the board is opened
- **THEN** the definitions hold the kind `connector`, not shown in the palette, with the rank 100 of the free stack, which cannot be contained, contains nothing, is hit on its line, casts no shadow, cannot be turned, has no resize part, carries no text and states no heading of the legend

#### Scenario: The connectable kinds are marked in the table
- **WHEN** the board is opened
- **THEN** the definitions of the Bases, the Turf types and the old Turf kind, the Crews, the Forums, the four free shapes, the image, the Post-it, the free text and the card say that they are connectable, and those of the avatars, the stars, the lifecycle badge, the teaming options, the legend and the connector say that they are not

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

The system SHALL draw a connector as an open line through the points of its route, with no fill, with the stroke color, the stroke width in document units and the dash style of the shape when it holds them, read from the same optional fields as a free shape (`stroke`, `strokeWidth`, `dash`, see "The style of a free shape travels in the file" in `document-file`), and otherwise with the defaults of its kind: the stroke `#000000`, the width 2 document units and the solid style. The width SHALL follow the zoom like every length of the document. A connector SHALL be drawn with no arrowhead at either end and with sharp corners; heads and other styles come with a later change (`connector-style`). The selection SHALL be drawn over the line without changing its color or its width.

#### Scenario: A new connector is black, 2 wide and solid
- **WHEN** a page holds a connector that holds no style field
- **THEN** its line has the stroke `#000000`, the width 2 in document units, no dash pattern, no fill and no marker at either end

#### Scenario: A style read from a file is drawn on a connector
- **WHEN** a `.ttufx` file is opened whose connector holds the stroke `#bf3a39`, the stroke width 4 and the dash `dashed`
- **THEN** the line of the connector is drawn red, 4 document units wide and dashed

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

### Requirement: A selected connector shows a handle on each end

The system SHALL draw a selected connector with a handle on each of its two ends, at the points where its route starts and ends, drawn in screen pixels so that their size does not follow the zoom, in place of the box outline, the eight resize handles and the rotation handle that a selected shape shows; it SHALL show none of these for a connector. A press within 7 screen pixels of the centre of an end handle SHALL start the drag of that end (see "Dragging an end of a selected connector detaches and attaches it") and SHALL win over the line and over every shape under it; a press elsewhere on the line SHALL select and drag the connector as before. A connector SHALL show no shape toolbar, and a double click or Enter on a selected connector SHALL open no text.

#### Scenario: A selected connector shows two end handles
- **WHEN** the user clicks the line of a connector from (300, 300) to (500, 400)
- **THEN** a handle is drawn at (300, 300) and one at (500, 400), and no resize handle, no rotation handle and no box outline is drawn for it

#### Scenario: A connector opens no text
- **WHEN** the user double clicks the line of a connector and then presses Enter
- **THEN** no text editor is open and the connector is still the only selected shape

### Requirement: Every change of a connector is one undo step

The system SHALL make every change of a connector by a user gesture part of exactly one undo step, the step of the gesture: its creation from a connection handle (see "Dragging a connection handle draws a connector"); the move of one of its ends by its end handle (see "Dragging an end of a selected connector detaches and attaches it"); the re-routing that follows a move, a resize, a turn or a composition command of its shapes; its own move; its deletion alone or with its shapes (see "Deleting an element deletes the connectors attached to it" in `shape-lifecycle`); its copy by a paste, a duplicate or a drag with Alt (see "A copied connector keeps the attachments it can" in `clipboard`); its grouping and ungrouping (see `groups`); and its place in the free stack (see `stacking-order`). An undo SHALL give back the connector, its ends and its route as they were before the step, and a redo as they were after it. Opening a document SHALL compute the routes of its connectors and turn its dangling attachments into free ends (see "A connector travels in the file" in `document-file`) without adding a step and without marking the document as modified.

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

The system SHALL start the drag of one end of a selected connector when the user presses its end handle (see "A selected connector shows a handle on each end") and moves the pointer 4 screen pixels or more. During the drag that end SHALL leave its anchor or its point and follow the pointer, free at the point of the pointer or attached by the rule of "An end snaps to the connection handle of an element", with the route computed again at each move; the other end SHALL NOT change. At the release the end SHALL stay as the last position of the pointer gives it: attached to the anchor of the target handle, or free at the pointer. The selection SHALL NOT change, the connector SHALL keep its place in the free stack, and no shape other than the connector SHALL change: the non-overlap rules of `base-non-overlap`, the magnet and the guides SHALL NOT apply, and moving an end SHALL never move or resize an element. A press on an end handle released before 4 screen pixels of movement SHALL change nothing and SHALL add no undo step. Escape during the drag SHALL give back the end and the route of the press, SHALL add no undo step, and SHALL ignore the rest of the gesture, including the release.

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
