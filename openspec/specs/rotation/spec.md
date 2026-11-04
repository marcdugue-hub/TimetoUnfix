# rotation Specification

## Purpose

Lets the user turn a Post-it and a free text by any angle about its centre with one handle, and makes every other rule of the board read a turned shape by its turned outline, while every unFIX symbol stays upright because orientation carries meaning in the norm.

## Requirements

### Requirement: Only a Post-it and a free text rotate

The system SHALL decide whether a shape can rotate from the definition of its kind and from nothing else: the Post-it and the free text SHALL carry that property, and no other kind SHALL have it. The rotation of this capability SHALL NOT be offered for a Base, a Turf, a Crew, a Forum, an avatar or any other kind, because orientation carries the role in the norm of `unfix/02-lire-le-schema.md` (V6) and a symbol is read from its shape and its colour. A user SHALL turn a Post-it and a free text by any angle, in both directions, with no limit other than a full turn and no warning: the editor keeps the user free (no hard unFIX constraint). An `angle` that a file or a clipboard gives a shape of a kind that does not rotate SHALL be kept as written and SHALL NOT be drawn, used by the hit test, by a resize or by any other rule, so that no value is lost and no symbol turns. The angle of a shape SHALL be a field of its own (see `document-file`), it SHALL NOT change the kind, the size, the position, the text, the fill, the style, the parent, the members or the place in the paint order of the shape, and it SHALL NOT be an undo step by itself.

#### Scenario: A selected Post-it shows the rotation handle
- **WHEN** the user clicks a Post-it that is not open for editing
- **THEN** the Post-it is the only selected shape, the eight resize handles are shown, and a rotation handle is shown outside its bottom-left corner

#### Scenario: A selected free text shows the rotation handle
- **WHEN** the user clicks a free text that is not open for editing
- **THEN** the free text is the only selected shape and a rotation handle is shown outside its bottom-left corner

#### Scenario: A Crew shows no rotation handle
- **WHEN** the user selects a Governance Crew, then a Business Model Forum, then a Turf, then an avatar
- **THEN** no rotation handle is shown for any of them

#### Scenario: An angle on a Crew is kept and not drawn
- **WHEN** a document that gives a Governance Crew the angle 30 is opened and the Crew is selected
- **THEN** the Crew is drawn upright with its label and its pictogram in their places, no rotation handle is shown, and the document still holds the angle 30 for it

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

The system SHALL draw a Post-it and a free text turned by their angle about their centre, their text with them, and SHALL take their turned outline — and nothing else — as their shape: a click SHALL hit them on the turned box and not on the empty corners of their axis-aligned bounding box, a rectangle and a lasso SHALL touch them when their turned box is crossed or enclosed, and a region that only crosses the empty part of their bounding box SHALL leave them out. The selection outline, the eight handles and the rotation handle SHALL follow the turned outline (see `shape-resize` and "The rotation handle of a selected note"). The text of a turned shape SHALL be drawn with the same font size, the same line breaks and the same formatting as the text of the same shape upright, turned with the box.

#### Scenario: The text of a turned Post-it is drawn turned
- **WHEN** the user turns a Post-it that holds "Alpha" by 30 degrees and leaves it selected
- **THEN** the drawn group of the Post-it carries the rotation of 30 degrees, the letters are drawn inside the turned box, and their font size is the one the same box gives upright

#### Scenario: A lasso around the turned box selects the Post-it
- **WHEN** a Post-it carries the angle 45 and the user holds Control and draws a lasso around its turned outline only
- **THEN** the Post-it is the only selected shape

#### Scenario: A region over the empty corner of the bounding box takes nothing
- **WHEN** a Post-it carries the angle 45 and the user draws a rectangle over one of the empty corners of its axis-aligned bounding box only
- **THEN** no shape is selected

### Requirement: The box of the export follows the turned outline

The system SHALL compute the box of the export (see `export`) from the turned outline of a Post-it and of a free text, and nothing else of theirs: the four corners of the box turned by the angle about its centre, not the axis-aligned box the shape has before it turns. A turned shape whose turned outline reaches beyond the other shapes SHALL therefore widen or heighten the box on the side where it reaches, and a turned shape SHALL never be cut by the box. An angle that a file gives a shape of a kind that does not rotate SHALL NOT change the box, as it changes no other rule (see "Only a Post-it and a free text rotate"). The turned shape SHALL be drawn in the file turned by its angle about its centre, with its text turned with it, as the board draws it.

#### Scenario: A turned Post-it widens the box
- **WHEN** the document holds one 200 by 200 Post-it, and the box of an SVG export is read, then the Post-it is turned to 45 degrees and the box is read again
- **THEN** the second box is about 83 units wider and about 83 units higher than the first, centered on the same point, and both keep a margin of 32 units around the outline

#### Scenario: A turned Post-it is not cut by the box
- **WHEN** a Post-it carries the angle 30 and the user exports an SVG
- **THEN** the four corners of the turned Post-it are inside the view box with at least 32 units to spare

#### Scenario: An angle on a Crew does not change the box
- **WHEN** a document that gives a Governance Crew the angle 30 is opened and an SVG is exported
- **THEN** the view box is the one of the upright Crew bar plus 32 units on each side
