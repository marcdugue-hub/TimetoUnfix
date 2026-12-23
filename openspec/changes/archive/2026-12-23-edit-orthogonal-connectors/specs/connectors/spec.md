## ADDED Requirements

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

## MODIFIED Requirements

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
