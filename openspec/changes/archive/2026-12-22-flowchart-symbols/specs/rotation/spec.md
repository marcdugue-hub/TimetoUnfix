# Spec Delta

## MODIFIED Requirements

### Requirement: Only a Post-it, a free text, an image, a card and a free shape rotate

The system SHALL decide whether a shape can rotate from the definition of its kind and from nothing else: the Post-it, the free text, the image (see `image-import`), the card (see `unfix-cards`) and the free shapes of `shapes`, SHALL carry that property, and no other kind SHALL have it. The rotation of this capability SHALL NOT be offered for a Base, a Turf, a Crew, a Forum, an avatar, a star, a lifecycle badge, a teaming option, the legend or any other kind, because orientation carries the role in the norm of `unfix/02-lire-le-schema.md` (V6) and a symbol is read from its shape and its colour. A user SHALL turn a Post-it, a free text, an image, a card and a free shape by any angle, in both directions, with no limit other than a full turn and no warning: the editor keeps the user free (no hard unFIX constraint). An `angle` that a file or a clipboard gives a shape of a kind that does not rotate SHALL be kept as written and SHALL NOT be drawn, used by the hit test, by a resize or by any other rule, so that no value is lost and no symbol turns. The angle of a shape SHALL be a field of its own (see `document-file`), it SHALL NOT change the kind, the size, the position, the text, the fill, the style, the asset, the parent, the members or the place in the paint order of the shape, and it SHALL NOT be an undo step by itself.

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
