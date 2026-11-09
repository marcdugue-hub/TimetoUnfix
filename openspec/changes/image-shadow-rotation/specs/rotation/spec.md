## RENAMED Requirements

- FROM: `### Requirement: Only a Post-it and a free text rotate`
- TO: `### Requirement: Only a Post-it, a free text, an image and a card rotate`

## MODIFIED Requirements

### Requirement: Only a Post-it, a free text, an image and a card rotate

The system SHALL decide whether a shape can rotate from the definition of its kind and from nothing else: the Post-it, the free text, the image (see `image-import`) and the card (see `unfix-cards`) SHALL carry that property, and no other kind SHALL have it. The rotation of this capability SHALL NOT be offered for a Base, a Turf, a Crew, a Forum, an avatar, a star, a lifecycle badge, a teaming option, the legend or any other kind, because orientation carries the role in the norm of `unfix/02-lire-le-schema.md` (V6) and a symbol is read from its shape and its colour. A user SHALL turn a Post-it, a free text, an image and a card by any angle, in both directions, with no limit other than a full turn and no warning: the editor keeps the user free (no hard unFIX constraint). An `angle` that a file or a clipboard gives a shape of a kind that does not rotate SHALL be kept as written and SHALL NOT be drawn, used by the hit test, by a resize or by any other rule, so that no value is lost and no symbol turns. The angle of a shape SHALL be a field of its own (see `document-file`), it SHALL NOT change the kind, the size, the position, the text, the fill, the style, the asset, the parent, the members or the place in the paint order of the shape, and it SHALL NOT be an undo step by itself.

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

The system SHALL compute the box of the export (see `export`) from the turned outline of a shape of a kind that rotates — a Post-it, a free text, an image and a card — and nothing else of theirs: the four corners of the box turned by the angle about its centre, not the axis-aligned box the shape has before it turns, widened by the extent of its shadow while the shadows switch is on (see `shape-shadows`). A turned shape whose turned outline reaches beyond the other shapes SHALL therefore widen or heighten the box on the side where it reaches, and a turned shape SHALL never be cut by the box. An angle that a file gives a shape of a kind that does not rotate SHALL NOT change the box, as it changes no other rule (see "Only a Post-it, a free text, an image and a card rotate"). The turned shape SHALL be drawn in the file turned by its angle about its centre, with its text, its picture and its banner turned with it, as the board draws it.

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

## ADDED Requirements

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
