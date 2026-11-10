# rotation Specification

## Purpose

Lets the user turn a Post-it and a free text by any angle about its centre with one handle, and makes every other rule of the board read a turned shape by its turned outline, while every unFIX symbol stays upright because orientation carries meaning in the norm.

## Requirements

### Requirement: Only a Post-it, a free text, an image, a card and a free shape rotate

The system SHALL decide whether a shape can rotate from the definition of its kind and from nothing else: the Post-it, the free text, the image (see `image-import`), the card (see `unfix-cards`) and the four free shapes, the oval, the rectangle, the diamond and the triangle (see `shapes`), SHALL carry that property, and no other kind SHALL have it. The rotation of this capability SHALL NOT be offered for a Base, a Turf, a Crew, a Forum, an avatar, a star, a lifecycle badge, a teaming option, the legend or any other kind, because orientation carries the role in the norm of `unfix/02-lire-le-schema.md` (V6) and a symbol is read from its shape and its colour. A user SHALL turn a Post-it, a free text, an image, a card and a free shape by any angle, in both directions, with no limit other than a full turn and no warning: the editor keeps the user free (no hard unFIX constraint). An `angle` that a file or a clipboard gives a shape of a kind that does not rotate SHALL be kept as written and SHALL NOT be drawn, used by the hit test, by a resize or by any other rule, so that no value is lost and no symbol turns. The angle of a shape SHALL be a field of its own (see `document-file`), it SHALL NOT change the kind, the size, the position, the text, the fill, the style, the asset, the parent, the members or the place in the paint order of the shape, and it SHALL NOT be an undo step by itself.

#### Scenario: A selected Post-it shows the rotation handle
- **WHEN** the user clicks a Post-it that is not open for editing
- **THEN** the Post-it is the only selected shape, the eight resize handles are shown, and a rotation handle is shown outside its bottom-left corner

#### Scenario: A selected free text shows the rotation handle
- **WHEN** the user clicks a free text that is not open for editing
- **THEN** the free text is the only selected shape and a rotation handle is shown outside its bottom-left corner

#### Scenario: A selected image shows the rotation handle
- **WHEN** the user imports a PNG and the image is the only selected shape
- **THEN** the eight resize handles are shown and a rotation handle is shown 12 screen pixels outside its bottom-left corner

#### Scenario: A selected card shows the rotation handle
- **WHEN** the user adds a card and the card is the only selected shape
- **THEN** the eight resize handles are shown and a rotation handle is shown 12 screen pixels outside its bottom-left corner

#### Scenario: A Crew shows no rotation handle
- **WHEN** the user selects a Governance Crew, then a Business Model Forum, then a Turf, then an avatar
- **THEN** no rotation handle is shown for any of them

#### Scenario: An angle on a Crew is kept and not drawn
- **WHEN** a document that gives a Governance Crew the angle 30 is opened and the Crew is selected
- **THEN** the Crew is drawn upright with its label and its pictogram in their places, no rotation handle is shown, and the document still holds the angle 30 for it

#### Scenario: A selected free shape shows the rotation handle
- **WHEN** the user creates an oval, a rectangle, a diamond and a triangle and selects each alone in turn
- **THEN** the eight resize handles and a rotation handle 12 screen pixels outside its bottom-left corner are shown each time

### Requirement: The rotation handle of a selected note

The system SHALL show exactly one rotation handle when exactly one shape is selected, its definition says that it rotates, no gesture is running, no creation tool is armed and its text is not open for editing — the conditions of the eight handles of `shape-resize`. The handle SHALL be a round disc of the light green `#5afa84`, with a white ring around it and a circular arrow drawn inside in `#1f1f1f`, drawn in screen pixels so that its size does not follow the zoom, above the shapes and below the outline of a text box. Its centre SHALL sit 12 screen pixels from the bottom-left corner of the shape, along the outward diagonal of that corner in the shape's own frame, so that the handle follows the corner when the shape turns, and it SHALL be shown at that place for a turned shape as well. A press within 9 screen pixels of its centre SHALL start the rotation and SHALL win over the eight resize handles and over the shape; a press elsewhere SHALL behave as if there were no handle. The handle SHALL NOT be a shape, SHALL NOT be in the document and SHALL NOT be an undo step.

#### Scenario: The handle sits 12 screen pixels outside the bottom-left corner
- **WHEN** an upright Post-it is selected at 100 % zoom
- **THEN** the centre of the rotation handle is 12 screen pixels from its bottom-left corner, outside the shape, and the eight resize handles are shown as before

#### Scenario: The handle follows the corner when the shape turns
- **WHEN** a Post-it is turned to 90 degrees and is selected
- **THEN** the rotation handle is 12 screen pixels outside the bottom-left corner of the turned shape, not outside the corner of its axis-aligned bounding box

#### Scenario: The handle keeps its size at every zoom
- **WHEN** the camera is at 200 % and a Post-it is selected
- **THEN** the rotation handle is the same size on the screen as at 100 %, and it is still 12 screen pixels from the corner

#### Scenario: The handle is hidden while the text is open
- **WHEN** the user double clicks a selected Post-it so that its text is open for editing
- **THEN** no rotation handle is shown, and it is back after the user leaves the edit mode

#### Scenario: The handle is hidden for two shapes and for a kind that does not rotate
- **WHEN** the user selects two Post-its with Shift, then selects a Crew bar alone
- **THEN** no rotation handle is shown in either case

#### Scenario: The handle is not shown while a gesture runs
- **WHEN** the user drags a selected Post-it and, still holding the pointer, looks at the board
- **THEN** no rotation handle is shown during the drag, and it is shown again at the corner of the Post-it after the release

### Requirement: Dragging the rotation handle turns the shape about its centre

The system SHALL turn the shape when the user presses the rotation handle and moves the pointer 4 screen pixels or more, as for any drag. The handle SHALL be captive on a circle centred on the centre of the shape: the shape SHALL turn about that centre by the angle the pointer travels around it, so that the angle of the pointer around the centre at each move, less the angle of the press, is added to the angle the shape had at the press. The centre of the shape SHALL stay exactly where it was, the angle SHALL be free in both directions with no step when Shift is not held, the width and the height SHALL NOT change, and no press of the handle SHALL resize anything. Shift held at the press SHALL snap the resulting angle to the nearest multiple of 15 degrees for the whole gesture; releasing Shift does not change it. A second press on the handle within 450 ms and within 4 screen pixels of the first SHALL reset the angle to 0, drawn upright again. A press on the handle released before 4 screen pixels of movement SHALL change nothing and SHALL keep the selection. The gesture SHALL be one undo step, recorded at the release (see `undo-redo`), and Escape during it SHALL give the shape back the angle and the position it had at the press and SHALL ignore the rest of the gesture. The angle SHALL be kept in `[0, 360)` degrees, clockwise on the screen, and a full turn SHALL leave the shape upright. A rotation SHALL NOT change the size, the text, the fill, the style, the parent, the members, the containment of the shape or its place in the paint order.

#### Scenario: Dragging the handle turns the shape about its centre
- **WHEN** the user presses the rotation handle of a 200 by 200 Post-it at 100 % zoom and drags the pointer to a point 30 degrees clockwise around its centre
- **THEN** the Post-it carries the angle 30, it is drawn turned by 30 degrees, and its centre has not moved

#### Scenario: Shift snaps the angle to 15 degrees
- **WHEN** the user holds Shift at the press of the rotation handle and drags the pointer to a point 37 degrees clockwise around the centre
- **THEN** the Post-it carries the angle 30, and it is drawn at 30 degrees

#### Scenario: A double click on the handle resets the angle
- **WHEN** a Post-it carries the angle 30 and the user double clicks its rotation handle
- **THEN** the Post-it carries no angle, it is drawn upright, its centre has not moved and the history holds one more step

#### Scenario: Escape gives the angle back
- **WHEN** the user drags the rotation handle of a Post-it and presses Escape before releasing the pointer
- **THEN** the Post-it has the angle and the position it had before the press, it is drawn as before, and the history holds no new step

#### Scenario: A rotation changes nothing else in the shape
- **WHEN** a Post-it that holds a bold paragraph and lies inside the ellipse of a Base is turned by 40 degrees and the document is read
- **THEN** the Post-it holds the same text, size, fill, font and parent as before, it is at the same place in the paint order, the Base and its other members have not moved, and only its angle and its position differ

### Requirement: A turned shape is drawn and taken by its turned outline

The system SHALL draw a shape of a kind that rotates — a Post-it, a free text, an image and a card — turned by its angle about its centre, its text, its picture and its banner with it, and SHALL take its turned outline — and nothing else — as its shape: a click SHALL hit it on the turned box and not on the empty corners of its axis-aligned bounding box, a rectangle and a lasso SHALL touch it when its turned box is crossed or enclosed, and a region that only crosses the empty part of its bounding box SHALL leave it out. The selection outline, the eight handles and the rotation handle SHALL follow the turned outline (see `shape-resize` and "The rotation handle of a selected note"). The text of a turned shape SHALL be drawn with the same font size, the same line breaks and the same formatting as the text of the same shape upright, turned with the box. The picture of a turned image or card SHALL be drawn whole, with the ratio of its box, turned with the box, and the banner of a card SHALL stay under its picture in the frame of the card.

#### Scenario: The text of a turned Post-it is drawn turned
- **WHEN** the user turns a Post-it that holds "Alpha" by 30 degrees and leaves it selected
- **THEN** the drawn group of the Post-it carries the rotation of 30 degrees, the letters are drawn inside the turned box, and their font size is the one the same box gives upright

#### Scenario: A lasso around the turned box selects the Post-it
- **WHEN** a Post-it carries the angle 45 and the user holds Control and draws a lasso around its turned outline only
- **THEN** the Post-it is the only selected shape

#### Scenario: A region over the empty corner of the bounding box takes nothing
- **WHEN** a Post-it carries the angle 45 and the user draws a rectangle over one of the empty corners of its axis-aligned bounding box only
- **THEN** no shape is selected

#### Scenario: A turned image is drawn turned with its picture
- **WHEN** an imported image of 200 by 100 carries the angle 30
- **THEN** the drawn group of the image carries the rotation of 30 degrees, its picture fills the turned box, and the picture is loaded without an error

#### Scenario: A turned card keeps its banner under its picture
- **WHEN** a card carries the angle 90
- **THEN** the drawn group of the card carries the rotation of 90 degrees, and the banner strip lies along the edge that was the bottom of the card before it turned, under its picture in the frame of the card

#### Scenario: A click on the empty corner of a turned image takes nothing
- **WHEN** a 200 by 200 image carries the angle 45 on a board that holds no other shape and the user clicks a point inside the axis-aligned bounding box of its turned outline but outside the turned outline
- **THEN** no shape is selected

#### Scenario: A click inside the turned outline of an image hits it
- **WHEN** a 200 by 200 image carries the angle 45 and the user clicks a point that lies inside its turned outline and outside the box of the image upright
- **THEN** the image is the only selected shape

#### Scenario: A turned image shows its outline and handles on its turned box
- **WHEN** an image carries the angle 45 and is the only selected shape
- **THEN** the selection outline follows the turned outline, each of the eight handles sits on a corner or on the middle of an edge of it, and the rotation handle is outside its turned bottom-left corner

### Requirement: The box of the export follows the turned outline

The system SHALL compute the box of the export (see `export`) from the turned outline of a shape of a kind that rotates — a Post-it, a free text, an image and a card — and nothing else of theirs: the four corners of the box turned by the angle about its centre, not the axis-aligned box the shape has before it turns, widened by the extent of its shadow while the shadows switch is on (see `shape-shadows`). A turned shape whose turned outline reaches beyond the other shapes SHALL therefore widen or heighten the box on the side where it reaches, and a turned shape SHALL never be cut by the box. An angle that a file gives a shape of a kind that does not rotate SHALL NOT change the box, as it changes no other rule (see "Only a Post-it, a free text, an image, a card and a free shape rotate"). The turned shape SHALL be drawn in the file turned by its angle about its centre, with its text, its picture and its banner turned with it, as the board draws it.

#### Scenario: A turned Post-it widens the box
- **WHEN** the document holds one 200 by 200 Post-it, and the box of an SVG export is read, then the Post-it is turned to 45 degrees and the box is read again
- **THEN** the second box is about 83 units wider and about 83 units higher than the first, centered on the same point, and both keep a margin of 32 units around the outline

#### Scenario: A turned Post-it is not cut by the box
- **WHEN** a Post-it carries the angle 30 and the user exports an SVG
- **THEN** the four corners of the turned Post-it are inside the view box with at least 32 units to spare

#### Scenario: An angle on a Crew does not change the box
- **WHEN** a document that gives a Governance Crew the angle 30 is opened and an SVG is exported
- **THEN** the view box is the one of the upright Crew bar plus 32 units on each side

#### Scenario: A turned image widens the box and is exported turned
- **WHEN** the document holds one 200 by 200 image with the shadows switch off, the box of an SVG export is read, then the image is turned to 45 degrees and the user exports an SVG again
- **THEN** the second box is about 83 units wider and about 83 units higher than the first, centered on the same point, and the picture of the second file is drawn in a group that carries the rotation of 45 degrees

#### Scenario: A turned card is exported turned with its banner
- **WHEN** a card carries the angle 30 and the user exports an SVG
- **THEN** the picture and the banner strip of the card are drawn in one group that carries the rotation of 30 degrees, and the four corners of the turned card are inside the view box with at least 32 units to spare

### Requirement: An image and a card turn like a note

The system SHALL give an image and a card every behavior of the rotation of a Post-it, through the same handle and the same gesture (see "The rotation handle of a selected note" and "Dragging the rotation handle turns the shape about its centre"): the drag of the handle turns the shape about its centre, Shift held at the press snaps the angle to the nearest multiple of 15 degrees, a double click on the handle resets the angle, Escape during the gesture gives back the angle and the position of the press, and the gesture is one undo step recorded at the release (see `undo-redo`). The angle of an image or a card SHALL be saved in the file and given back when it is opened (see `document-file`), and SHALL be kept by a duplicate, a copy and a paste (see `clipboard`). A resize of a turned image or card SHALL keep the ratio its kind keeps (the ratio of the box at the press for an image, 200 to 214 for a card), measured in the frame of the shape, and SHALL keep the opposite corner of its turned outline where it was, as a turned Post-it does (see `shape-resize`). A rotation SHALL NOT change the size, the asset, the banner, the parent, the containment or the place in the paint order of an image or a card: the parent of an image or a card stays the topmost container under its centre (see `shape-lifecycle`), and its centre does not move when it turns.

#### Scenario: Dragging the handle turns an image about its centre
- **WHEN** the user imports a PNG of 200 by 200, presses its rotation handle at 100 % zoom and drags the pointer to a point 30 degrees clockwise around its centre
- **THEN** the image carries the angle 30, it is drawn turned by 30 degrees, and its centre has not moved

#### Scenario: Shift snaps the angle of a card
- **WHEN** the user adds a card, holds Shift at the press of its rotation handle and drags the pointer to a point 37 degrees clockwise around its centre
- **THEN** the card carries the angle 30, and it is drawn at 30 degrees

#### Scenario: Turning an image is one undo step
- **WHEN** the user turns an image by 30 degrees, presses undo once and then redo once
- **THEN** the undo gives the image no angle and its former position, drawn upright, and the redo gives it the angle 30 and the position of the gesture back, the history holding one step for the gesture

#### Scenario: Turning a card is one undo step
- **WHEN** the user turns a card by 45 degrees, presses undo once and then redo once
- **THEN** the undo draws the card upright at its former position, and the redo draws it at 45 degrees again, the history holding one step for the gesture

#### Scenario: Escape gives an image its angle back
- **WHEN** the user drags the rotation handle of an image and presses Escape before releasing the pointer
- **THEN** the image has the angle and the position it had before the press, and the history holds no new step

#### Scenario: A double click on the handle of an image resets its angle
- **WHEN** an image carries the angle 30 and the user double clicks its rotation handle
- **THEN** the image carries no angle, it is drawn upright, its centre has not moved and the history holds one more step

#### Scenario: The angle of an image and of a card survives a save and an open
- **WHEN** an image carries the angle 30 and a card the angle 300, the user saves, and the file is opened in a new window
- **THEN** the image of the new window carries the angle 30, the card the angle 300, both are drawn turned with their pictures loaded, and their centres are where they were

#### Scenario: A duplicate keeps the angle of an image
- **WHEN** the user selects an image that carries the angle 30 and presses the duplicate shortcut
- **THEN** the copy carries the angle 30, names the same asset, is drawn turned by 30 degrees like its original, and the document holds one asset

#### Scenario: A resize of a turned image keeps its ratio
- **WHEN** a 200 by 100 image carries the angle 45 and the user drags its bottom right handle 40 pixels along its own right side, away from its top left corner
- **THEN** the image keeps the ratio 2 to 1, the top left corner of its turned outline has not moved, and its angle is unchanged

#### Scenario: A turned image keeps its parent
- **WHEN** an image belongs to a Turf, the user turns it by 60 degrees and then drags the Turf 100 pixels to the right
- **THEN** the image still has the Turf as its parent, carries the angle 60 and has moved 100 document units with the Turf

#### Scenario: A turned card dropped on a Turf belongs to it
- **WHEN** a card carries the angle 30 outside every container and the user drags it so that its centre lies on a Turf
- **THEN** the card has the Turf as its parent and still carries the angle 30

### Requirement: A free shape turns like a note

The system SHALL give the oval, the rectangle, the diamond and the triangle of `shapes` every behavior of the rotation of a Post-it, through the same handle and the same gesture (see "The rotation handle of a selected note" and "Dragging the rotation handle turns the shape about its centre"): the drag of the handle turns the shape about its centre, Shift held at the press snaps the angle to the nearest multiple of 15 degrees, a double click on the handle resets the angle, Escape during the gesture gives back the angle and the position of the press, and the gesture is one undo step recorded at the release (see `undo-redo`). A turned free shape SHALL be drawn turned about its centre with its figure, its outline style and its label, which keeps the font size and the line breaks it has upright, and SHALL be taken by its turned figure: a click SHALL hit it inside the turned figure and not in the empty parts of its axis-aligned bounding box, and a rectangle or a lasso SHALL touch it when its turned figure is crossed or enclosed. The selection outline, the eight handles and the rotation handle SHALL follow the turned box. The box of the export SHALL follow the turned box (see "The box of the export follows the turned outline"). The angle SHALL be saved in the file, given back when it is opened, and kept by a duplicate, a copy and a paste. A resize of a turned free shape SHALL keep the opposite corner of its turned box where it was and, with Shift on a corner, SHALL give it its canonical proportion in its own frame (see `shapes`). A rotation SHALL NOT change the size, the text, the style fields, the parent, the containment or the place in the paint order of a free shape. The text box of a turned free shape SHALL turn with it.

#### Scenario: Dragging the handle turns a triangle about its centre
- **WHEN** the user creates a triangle, presses its rotation handle at 100 % zoom and drags the pointer to a point 90 degrees clockwise around its centre
- **THEN** the triangle carries the angle 90, its apex points to the right of the screen, and its centre has not moved

#### Scenario: Shift snaps the angle of a diamond
- **WHEN** the user creates a diamond, holds Shift at the press of its rotation handle and drags the pointer to a point 37 degrees clockwise around its centre
- **THEN** the diamond carries the angle 30

#### Scenario: Turning a free shape is one undo step
- **WHEN** the user turns a rectangle by 45 degrees, presses undo once and then redo once
- **THEN** the undo draws the rectangle upright at its former position, and the redo draws it at 45 degrees again, the history holding one step for the gesture

#### Scenario: A turned diamond is hit by its turned figure
- **WHEN** a diamond of 100 by 100 carries the angle 45 on a board that holds no other shape, so that it is drawn as a square with sides parallel to the screen, and the user clicks a point 5 units inside a corner of that square
- **THEN** the diamond is the only selected shape

#### Scenario: The label of a turned free shape turns with it
- **WHEN** a rectangle holding "Plan" is turned by 30 degrees
- **THEN** the drawn group of the rectangle carries the rotation of 30 degrees, the letters are drawn inside the turned box, and their font size is the one the same box gives upright

#### Scenario: The angle of a free shape survives a save and an open
- **WHEN** an oval carries the angle 60, the user saves, and the file is opened in a new window
- **THEN** the oval of the new window carries the angle 60 and is drawn turned, its centre where it was

#### Scenario: Shift on a corner of a turned rectangle makes a square in its frame
- **WHEN** a rectangle of 160 by 100 carries the angle 30 and the user drags its bottom right handle 40 pixels along its own right side with Shift held
- **THEN** the rectangle is a square in its own frame, the top left corner of its turned box has not moved, and its angle is unchanged

### Requirement: A connector follows a turned element

The system SHALL turn the anchors of a shape with it (see "Each end of a connector is free or attached at an anchor" in `connectors`), so that the connectors attached to a shape that the user turns follow it live, at each move of the rotation handle, in the undo step of the turn: each attached end stays on its turned anchor and the route leaves it along the horizontal or vertical direction nearest to the turned outward direction of the anchor. A connector SHALL itself never be turned: it has no rotation handle and no angle, whatever the shapes it is attached to.

#### Scenario: Turning an element turns the end of its connector
- **WHEN** rectangles A at (100, 100) and B at (400, 100), both 160 by 100, are joined by an elbow connector from the right anchor of A to the left anchor of B, and the user turns B by 90 degrees clockwise with its rotation handle and Shift, without releasing
- **THEN** the connector already ends at (480, 70), the turned left anchor of B, its last segment arrives there vertically from above, and every segment is horizontal or vertical

#### Scenario: A turn and its connector are undone together
- **WHEN** the user releases that turn, presses undo once and then redo once
- **THEN** the undo gives back the angle 0 of B and the route (260, 150), (400, 150), and the redo the angle 90 and the route that ends at (480, 70)

#### Scenario: A connector shows no rotation handle
- **WHEN** the user selects a connector
- **THEN** no rotation handle is drawn and the document gives it no angle

### Requirement: The connection handles turn with the element

The system SHALL draw the connection handles of a selected turned shape (see "A selected element shows four connection handles" in `connectors`) outside its turned anchors, each 14 screen pixels from its anchor along the outward direction of the anchor turned by the angle of the shape, so that they turn with it; a connector drawn from one of them SHALL start attached at the turned anchor. The rotation handle SHALL keep its place and its meaning: a press on it SHALL turn the shape and SHALL draw no connector, and it SHALL win over a connection handle where the two overlap. No connection handle SHALL be drawn while the shape is turned by its rotation handle; they SHALL be drawn again, at their turned places, after the release.

#### Scenario: The connection handles of a turned element turn with it
- **WHEN** a rectangle of 160 by 100 at (100, 100) carries the angle 90 and is the only selected shape at 100 % zoom
- **THEN** the connection handles of its top, right, bottom and left anchors are centred at (244, 150), (180, 244), (116, 150) and (180, 56)

#### Scenario: A connector drawn from a turned element starts on its turned anchor
- **WHEN** the same turned rectangle is selected and the user draws from the connection handle of its top anchor to (600, 150), away from every shape, and releases
- **THEN** the connector starts attached to the top anchor of the rectangle, at (230, 150), and its route is (230, 150), (600, 150)

#### Scenario: A press on the rotation handle still turns
- **WHEN** a 200 by 200 Post-it is the only selected shape and the user drags its rotation handle to a point 30 degrees clockwise around its centre and releases
- **THEN** the Post-it carries the angle 30 and the document holds no connector

#### Scenario: The rotation handle wins over a connection handle
- **WHEN** a Post-it of 60 by 60 is the only selected shape at 10 % zoom, and the user presses the point halfway between its rotation handle and the connection handle of its left anchor and drags the pointer around its centre
- **THEN** the Post-it turns and the document holds no connector

#### Scenario: The connection handles hide while the element turns
- **WHEN** the user drags the rotation handle of a selected rectangle without releasing, then releases
- **THEN** no connection handle is drawn during the turn, and after the release the four handles are drawn outside the turned anchors
