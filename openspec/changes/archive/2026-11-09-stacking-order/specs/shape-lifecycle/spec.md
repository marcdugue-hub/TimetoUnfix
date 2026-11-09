## MODIFIED Requirements

### Requirement: Created shapes take their place in the paint order

The system SHALL insert a created shape in the paint order according to the layer rank of its kind (L in `unfix/02-lire-le-schema.md`): in front of every shape whose rank is the same or lower, and behind every shape whose rank is higher. Shapes of equal rank keep the order of creation, so the newest is in front. The free kinds (the Post-it, the free text, the image, the card and the legend) share one rank above every unFIX rank (see `unfix-shapes` and `stacking-order`), so that a created free element goes on top of the free stack, whatever its kind and whatever the user did to the order before, and a created unFIX element goes below every free element. The commands of `stacking-order` SHALL be the only way the user changes the order of the free elements afterwards.

#### Scenario: A Turf goes behind existing bars
- **WHEN** a document holds a Crew bar and the user creates a Turf
- **THEN** the Turf is before the Crew bar in the paint order and is drawn behind it

#### Scenario: A Crew bar goes in front of an existing Turf
- **WHEN** a document holds a Turf and the user creates a Crew bar
- **THEN** the Crew bar is after the Turf in the paint order

#### Scenario: Shapes of the same kind stack in creation order
- **WHEN** the user creates two Crew bars one after the other
- **THEN** the second is after the first in the paint order

#### Scenario: A star goes in front of existing Crews
- **WHEN** a document holds a Value Stream Crew and a Capability Crew and the user creates a star
- **THEN** the star is after both Crews in the paint order

#### Scenario: A Crew created later stays behind a star
- **WHEN** a document holds a star and the user creates a Capability Crew
- **THEN** the Capability Crew is before the star in the paint order

#### Scenario: A created Post-it goes on top of the free stack
- **WHEN** a document holds a free text, an image and a legend, and the user creates a Post-it
- **THEN** the Post-it is the last shape of the paint order, after the free text, the image and the legend

#### Scenario: A Crew created later goes below every free element
- **WHEN** a document holds a Post-it and a free text, and the user creates a Value Stream Crew
- **THEN** the Crew is before the Post-it and the free text in the paint order

### Requirement: An imported image takes its place and its parent like an avatar

The system SHALL add an imported image in the paint order after the shapes of its rank or a lower one and before the shapes of a higher one, so that it is in front of the Crews, the Forums, the Turfs, the Bases and the avatars and on top of the free stack, in front of the Post-its, the free texts, the cards, the legend and the other images that the document already holds (see `stacking-order`), and SHALL give it the parent that its place calls for, by the rules of "Created shapes take their place in the paint order", "Membership of a created shape" and "The parent of a shape is recomputed when a move ends" above, since its definition says that it is contained and contains nothing (see `image-import` and `shape-definitions`). The parent of an image SHALL be the topmost container drawn below it whose outline contains its center, or none; an image SHALL NOT be the parent of any shape, so that a shape created over an image belongs to the container below it. When several images are imported at once, each SHALL take its own place and its own parent from its own center, and the images SHALL be in the order of the files in the paint order.

#### Scenario: An image goes in front of existing Crews and avatars
- **WHEN** a document holds a Value Stream Crew and an avatar, and the user imports an image
- **THEN** the image is after both in the paint order

#### Scenario: An image goes in front of an existing Post-it
- **WHEN** a document holds a Post-it and a free text, and the user imports an image
- **THEN** the image is after the Post-it and the free text in the paint order, and a click on the part where it overlaps the Post-it selects the image

#### Scenario: An image goes behind a Post-it
- **WHEN** a document holds a Post-it and the user imports an image over it, then presses `[` with the image selected
- **THEN** the image is before the Post-it in the paint order, and still after every unFIX shape

#### Scenario: A Crew created later stays behind an image
- **WHEN** a document holds an image and the user creates a Capability Crew
- **THEN** the Capability Crew is before the image in the paint order

#### Scenario: An image placed on a Crew bar takes it for parent
- **WHEN** the user creates a Base and a Crew bar inside it, and imports an image whose center lies on the Crew bar
- **THEN** the image has the Crew bar as its parent, and dragging the Crew bar moves the image

#### Scenario: A shape created over an image belongs to the container below
- **WHEN** an image lies on a Crew bar and the user creates an avatar whose center lies on the image
- **THEN** the avatar has the Crew bar as its parent, and not the image

#### Scenario: An image dropped on a Crew bar changes its parent
- **WHEN** a Base holds a Crew bar and an image on the Base away from the Crew bar, and the user drags the image onto the Crew bar
- **THEN** the image has the Crew bar as its parent, and dragging the Crew bar moves the image

#### Scenario: Several images take their own parent
- **WHEN** a Turf covers the center of the view and ends 10 document units to the right of it, and the user imports two images in one import
- **THEN** the first image has the Turf as its parent, and the second image, whose center is 24 units to the right of the first, has no parent

#### Scenario: Deleting the Turf deletes its image
- **WHEN** an image belongs to a Turf and the user deletes the Turf
- **THEN** the image is deleted with it, and one undo brings both back
