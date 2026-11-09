## RENAMED Requirements

- FROM: `### Requirement: Only a Post-it, a free text, an image and a card rotate`
- TO: `### Requirement: Only a Post-it, a free text, an image, a card and a free shape rotate`

## MODIFIED Requirements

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


## ADDED Requirements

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
