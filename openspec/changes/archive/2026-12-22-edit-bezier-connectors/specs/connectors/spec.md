## ADDED Requirements

### Requirement: A selected curve connector shows its knots and control handles

The system SHALL draw, on a curve connector that is the only selected shape, unlocked and editable by the participant, its interior knots and the control handles of its curve, in screen pixels, besides its two end handles. Elbow and straight connectors, locked ones, a selection of several shapes and a read-only board SHALL show none. They SHALL hide while the label is open and while the connector or an end is dragged, and SHALL NOT be exported.

#### Scenario: An automatic curve shows its two control handles
- **WHEN** rectangles A at (100, 100) and B at (380, 260), both 160 by 100, are joined by a curve connector from the right anchor of A to the left anchor of B, and the user clicks its line
- **THEN** a control handle `[data-part=path-control]` is drawn at (360, 150) and one at (280, 310), each with a thin arm `[data-part=path-arm]` to its end, no knot `[data-part=path-knot]` is drawn, and the two end handles are drawn

#### Scenario: An edited curve shows its knots and all its control handles
- **WHEN** the same connector holds one interior knot at (320, 230) with the control handles (315, 190) and (325, 270), and the start and end control handles (310, 150) and (330, 310), and the user clicks its line
- **THEN** one knot is drawn at (320, 230) as a white square with a blue outline, and four control handles are drawn at (310, 150), (315, 190), (325, 270) and (330, 310)

#### Scenario: An elbow or a straight connector shows no path handle
- **WHEN** the user selects an elbow connector, then a straight connector
- **THEN** neither shows a knot or a control handle, and each shows its two end handles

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

The system SHALL show in the connector style bar, while one or more selected connectors hold a manual path, an icon-only button `connector-reset-path` named Reset path in English and Réinitialiser le tracé in French. Pressing it SHALL drop the manual path of every selected connector, which takes its automatic route again, keep the selection, and hide the button.

#### Scenario: Reset path gives the automatic curve back
- **WHEN** the curve from the right anchor of A at (100, 100) to the left anchor of B at (380, 260) holds a manual path with the knot (320, 230), is selected, and the user presses `connector-reset-path`
- **THEN** the route is (260, 150), (360, 150), (280, 310), (380, 310), no knot is drawn, the document holds no path for it, the connector is still selected and the button is no longer shown

#### Scenario: Reset path is not shown for an automatic curve
- **WHEN** an automatic curve connector is selected
- **THEN** no element with the test id `connector-reset-path` is shown

#### Scenario: Reset path is named in French
- **WHEN** the interface is in French and an edited curve is selected
- **THEN** the button `connector-reset-path` has the accessible name and the tooltip "Réinitialiser le tracé" and no visible word

### Requirement: Choosing a path drops the manual path

The system SHALL give a connector that holds a manual path the automatic route of the path chosen in the path palette when that path differs from its own, and drop its manual path; the label SHALL keep its fraction. Choosing the curve entry for an edited curve SHALL change nothing and add no step.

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

The system SHALL draw a curve connector that holds no manual path as the automatic curve of "The curve route leaves each anchor perpendicular to its side", so that every board saved before this change opens as before, and SHALL keep the straight route one segment and the elbow route unchanged.

#### Scenario: A curve saved without a path opens as the automatic curve
- **WHEN** a `.ttufx` file is opened whose curve connector joins the right anchor of A at (100, 100) to the left anchor of B at (380, 260) and holds no `path`
- **THEN** the route is (260, 150), (360, 150), (280, 310), (380, 310) and the document is not marked as modified

#### Scenario: A straight connector stays one segment
- **WHEN** a straight connector from the right anchor of A at (100, 100) to the left anchor of B at (400, 300), both 160 by 100, is selected and the user Alt-clicks its middle
- **THEN** the route is still (260, 150), (400, 350)
