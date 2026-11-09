## MODIFIED Requirements

### Requirement: An image is a shape that references an asset

The system SHALL represent an imported picture as a shape of the kind `image` that holds the identity of one asset of the document (the SHA-256 of the stored bytes) and no picture of its own, and SHALL draw on its box the picture of that asset, whole, with the ratio of the box. The image SHALL carry no text: it does not open for text editing, and it has no label. It SHALL be hit on its whole surface and moved, selected, deleted, grouped, copied and aligned like any other shape. It SHALL be contained by the topmost container under its center, as a shape created there is (see `shape-lifecycle`), so that it follows the Turf, the Crew or the Base that holds it, and SHALL contain nothing. It SHALL cast the shadow of every element (see `shape-shadows`), the shadow of its picture: the opaque pixels of the picture cast it and a transparent part of the picture casts none. It SHALL rotate like a Post-it, by its rotation handle, about its centre (see `rotation`).

#### Scenario: The image shows its picture
- **WHEN** the user imports a PNG
- **THEN** the board draws the picture of the file in the box of the image, and the picture is loaded without an error

#### Scenario: An image has no text
- **WHEN** the user imports a PNG and double clicks the image
- **THEN** no text edit session opens and the image still has no text

#### Scenario: An image over a Turf follows it
- **WHEN** a Turf lies at the center of the view, the user imports a PNG, and then drags the Turf 100 pixels to the right
- **THEN** the image has the Turf as its parent and has moved 100 document units with it

#### Scenario: An image outside every container has no parent
- **WHEN** the user imports a PNG on an empty board
- **THEN** the image has no parent

#### Scenario: An image dragged off its Turf leaves it
- **WHEN** an image belongs to a Turf and the user drags the image outside every container
- **THEN** the image has no parent, and dragging the Turf no longer moves it

#### Scenario: An image can be deleted
- **WHEN** the user selects an imported image and presses Delete
- **THEN** the image is gone from the document and from the drawing, and nothing is selected

#### Scenario: An image casts the shadow of its picture
- **WHEN** the user imports an opaque PNG of 200 by 100 pixels on an empty board
- **THEN** the image is drawn with the shadow of every element, and the board 6 screen pixels under the middle of its bottom edge is darker than the board color

#### Scenario: A transparent part of a picture casts no shadow
- **WHEN** the user imports a PNG of 200 by 200 pixels whose left half is opaque red and whose right half is transparent, on an empty board
- **THEN** the board 6 screen pixels under the bottom edge of the opaque half is darker than the board color, and the board 6 screen pixels under the middle of the bottom edge of the transparent half, 40 pixels away from the opaque half, is the board color

#### Scenario: An image can be turned
- **WHEN** the user imports a PNG and drags its rotation handle a quarter turn clockwise around its centre
- **THEN** the image carries the angle 90, its picture is drawn turned by 90 degrees, and its centre, its size and its asset are unchanged
