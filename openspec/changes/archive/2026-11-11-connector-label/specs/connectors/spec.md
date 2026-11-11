## MODIFIED Requirements

### Requirement: The connector is a free element of the table

The system SHALL know one kind of connector, `connector`, a row of the table of definitions (see `shape-definitions`) read through its data and never through its key. A connector is a line between two ends (see "Each end of a connector is free or attached at an anchor"). It is not an unFIX symbol: the visual norm draws no arrows and no connectors, relations being given by position and overlap (V9, `unfix/02-lire-le-schema.md`); connectors are a free annotation layer outside the norm, chosen by the owner of the product, and the system SHALL show no warning about them. The connector SHALL be a **free element** of `stacking-order` (rank 100), drawn in front of every unFIX element and reordered with the commands of that capability (see "A connector takes its place in the free stack by its line" in `stacking-order`). It SHALL never be contained: it takes no parent, whatever lies under it, and a container that moves never carries it; it SHALL contain nothing and take no part in the footprint of a Base. It SHALL cast no shadow (see `shape-shadows`), SHALL NOT be turned (see `rotation`), SHALL have no resize handle, and SHALL be listed in no legend (see `legend`). It SHALL carry at most one text, its **label**, drawn on its line (see "The label of a connector sits on its line"): the text part of its row SHALL give it a fixed font size of 14 document units with the line height 1.3, the centred alignment for the paragraphs typed in it, the default text color `#000000`, the placement on the line with a maximum width of 200 document units (see "The label of a connector wraps at 200 units"), the short formatting toolbar of `rich-text`, and no vertical alignment; the label SHALL cast no shadow. The palette SHALL show no tile for it: a connector comes from a document, a file or the clipboard, or is drawn from the connection handles of a selected element (see "Dragging a connection handle draws a connector"). Its box SHALL be the bounding box of its route, kept by the system and never set by hand; the field of its label is not part of its box. Each definition SHALL say whether a connector may be attached to the shapes of its kind (**connectable**): the four Base types, the four Turf types and the old Turf kind, the seven Crews, the ten Forums, the four free shapes of `shapes`, the image, the Post-it, the free text and the card SHALL be connectable, and the avatars, the stars, the lifecycle badge, the teaming options, the legend and the connector itself SHALL NOT be.

#### Scenario: The table holds the connector
- **WHEN** the board is opened
- **THEN** the definitions hold the kind `connector`, not shown in the palette, with the rank 100 of the free stack, which cannot be contained, contains nothing, is hit on its line, casts no shadow, cannot be turned, has no resize part, carries a text placed on its line at the fixed font size 14 with the line height 1.3, centred, `#000000`, wrapped at 200, with the short toolbar and no vertical alignment, and states no heading of the legend

#### Scenario: The connectable kinds are marked in the table
- **WHEN** the board is opened
- **THEN** the definitions of the Bases, the Turf types and the old Turf kind, the Crews, the Forums, the four free shapes, the image, the Post-it, the free text and the card say that they are connectable, and those of the avatars, the stars, the lifecycle badge, the teaming options, the legend and the connector say that they are not

#### Scenario: A connector is never contained
- **WHEN** a page holds a Base and a connector with two free ends whose whole route lies inside the Base, and the user drags the Base 100 pixels to the right
- **THEN** the connector has no parent and its ends and route have not moved

#### Scenario: The palette offers no connector
- **WHEN** the board is opened
- **THEN** the palette holds no tile for the connector

### Requirement: A selected connector shows a handle on each end

The system SHALL draw a selected connector with a handle on each of its two ends, at the points where its route starts and ends, drawn in screen pixels so that their size does not follow the zoom, in place of the box outline, the eight resize handles and the rotation handle that a selected shape shows; it SHALL show none of these for a connector. A press within 7 screen pixels of the centre of an end handle SHALL start the drag of that end (see "Dragging an end of a selected connector detaches and attaches it") and SHALL win over the line, over the label and over every shape under it; a press elsewhere on the line SHALL select and drag the connector as before. A connector SHALL show neither the shape toolbar of `shape-toolbar` nor the shape style bar of `shapes`: a selection of connectors shows the connector style bar of "Selecting connectors shows the connector style bar", and the end handles stay drawn while it is shown. A double click on a connector, and Enter while it is the only selected shape, SHALL open its label for editing (see "A double click on a connector opens its label").

#### Scenario: A selected connector shows two end handles
- **WHEN** the user clicks the line of a connector from (300, 300) to (500, 400)
- **THEN** a handle is drawn at (300, 300) and one at (500, 400), and no resize handle, no rotation handle and no box outline is drawn for it

#### Scenario: A connector opens no text
- **WHEN** the user clicks the line of a connector that carries no label and then presses Enter
- **THEN** the label of the connector is open for editing, empty, and the connector is still the only selected shape (the scenario keeps its name, which the validator requires; since `connector-label` a double click and Enter open the label of a connector)

#### Scenario: A selected connector shows no shape toolbar
- **WHEN** the user clicks the line of a connector
- **THEN** no element with the test id `shape-toolbar` or `shape-style-toolbar` is shown, the connector style bar is shown, and the two end handles are drawn

### Requirement: Every change of a connector is one undo step

The system SHALL make every change of a connector by a user gesture part of exactly one undo step, the step of the gesture: its creation from a connection handle (see "Dragging a connection handle draws a connector"); the move of one of its ends by its end handle (see "Dragging an end of a selected connector detaches and attaches it"); the re-routing that follows a move, a resize, a turn or a composition command of its shapes; its own move; its deletion alone or with its shapes (see "Deleting an element deletes the connectors attached to it" in `shape-lifecycle`); its copy by a paste, a duplicate or a drag with Alt (see "A copied connector keeps the attachments it can" in `clipboard`); its grouping and ungrouping (see `groups`); its place in the free stack (see `stacking-order`); each choice of the connector style bar, a line color, a dash style, an arrowhead or a path, with the route it computes again (see "Every connector style choice is one undo step"); and each edit session of its label and each slide of its label along its line (see "Editing and sliding the label of a connector are one undo step each"). An undo SHALL give back the connector, its ends, its style, its route, its label and the place of its label as they were before the step, and a redo as they were after it. Opening a document SHALL compute the routes of its connectors and turn its dangling attachments into free ends (see "A connector travels in the file" in `document-file`) without adding a step and without marking the document as modified.

#### Scenario: Turning an element and its connector is one undo step
- **WHEN** a connector is attached to a rectangle, the user turns the rectangle by its rotation handle, presses undo once and then redo once
- **THEN** the undo gives back the angle of the rectangle and the former route together, and the redo the turned rectangle and the new route

#### Scenario: Bringing a connector to the front is one undo step
- **WHEN** a connector lies under a Post-it that it crosses, the user selects the connector, presses `]`, presses undo once and then redo once
- **THEN** the undo puts the connector back before the Post-it in the paint order, and the redo after it

## ADDED Requirements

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

The system SHALL lay out the label of a connector at the fixed font size of its kind, 14 document units with the line height 1.3, in the font of the system unless the connector holds a font read from a file (see `text-style`), and SHALL wrap its lines at a width of **200 document units**: a word that does not fit on the line goes to the next one, and a word wider than 200 is broken at that width. The field of the label SHALL be the box of its laid out lines: as wide as its widest line and never wider than 200, as high as its lines, and centred on the point of the label (see "The label of a connector sits on its line"); it SHALL grow and shrink with its text, and SHALL never change the route, the ends or the box of the connector. The size of the field SHALL be measured by the page from the drawn text and SHALL reach the system as data of the recorded inputs, as the measure of every other text (decision 0013). The field SHALL have no fill and no outline: only its letters are drawn, and the board shows through between them.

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
