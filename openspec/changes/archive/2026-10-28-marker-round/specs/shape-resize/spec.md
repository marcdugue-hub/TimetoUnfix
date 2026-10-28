## MODIFIED Requirements

### Requirement: The definition of a kind says whether it can be resized, and its minimum size

The system SHALL decide whether a shape can be resized from the definition of its kind and not from its name. The Post-it SHALL be resizable with a minimum size of 60 by 60 document units; every Crew, every Forum, the Turf and the Base of every type SHALL be resizable with a minimum size of 40 by 40 document units, enough to hold the pictogram. A Base that holds at least one shape — a member, a Turf, a Crew or any shape it contains, at every depth — SHALL have a minimum size of 96 by 96 document units while it holds it, so that a Base that carries a shape never becomes the marker of `base-marker`, whose ring contains nothing and which its shapes would leave; a Base that holds no shape SHALL keep the minimum of 40 by 40 and MAY be resized under the threshold, where it is a marker. The 40 by 40 SHALL be the minimum of the box shown while a handle is dragged; when the gesture ends a Base in marker mode SHALL take 64 by 64 around its center (see "A Base that ends a resize as a marker takes 64 by 64"). The same minimum SHALL apply to a Base whose width or height a composition command changes (see `selection-composition`). The minimum size of a kind whose text is allowed to grow its shape (the Post-it) SHALL be raised to the box that holds its text at the smallest font size (see `post-it`); the minimum size of the other kinds SHALL NOT depend on their label (see `shape-icons`). A Crew, a Forum or a Turf SHALL keep its orientation-independent identity when resized: a bar made taller than wide is still a bar of its kind. A Base SHALL NOT be locked to a circle: its width and its height SHALL change independently, and it SHALL stay an ellipse in whatever box it takes, with its house keeping its size and its anchor on the bottom of the outline (`shape-icons`, V5 in `unfix/02-lire-le-schema.md`); a Base drawn as a marker keeps the ring of the ellipse in its box (a circle once the gesture has ended), the house inside it and its name below (see `base-marker`).

#### Scenario: Which kinds are resizable
- **WHEN** the user selects in turn a Base, a Turf, a Value Stream Crew, a Capability Crew, a Forum and a post-it
- **THEN** handles are shown for every one of them

#### Scenario: The minimum size of a post-it is 60 by 60
- **WHEN** the user drags the bottom right handle of an empty post-it far towards its top left corner
- **THEN** the post-it is 60 by 60

#### Scenario: The minimum size of a Crew is 40 by 40
- **WHEN** the user drags the bottom right handle of a Platform Crew far towards its top left corner
- **THEN** the Crew is 40 by 40

#### Scenario: The minimum size of a Base is 40 by 40
- **WHEN** the user presses the bottom right handle of a Base and moves the pointer far towards its top left corner, without releasing
- **THEN** the box shown is 40 by 40, its top left corner has not moved, and it is not flipped

#### Scenario: The label does not raise the minimum of a Crew
- **WHEN** a Governance Crew holds a label of 30 words and the user drags its bottom right handle far towards its top left corner
- **THEN** the Crew is 40 by 40

#### Scenario: A Base is not locked to a circle
- **WHEN** the user drags the right handle of a 416 by 400 Base 200 pixels to the right
- **THEN** the Base is 616 by 400 and is still an ellipse in that box

#### Scenario: The house keeps its size and anchor when the Base is resized
- **WHEN** the user resizes a Base with its bottom right handle
- **THEN** its house has the same size as before and is still centered on the bottom of the outline

#### Scenario: A resized Crew keeps its kind
- **WHEN** the user resizes a Value Stream Crew until it is taller than wide
- **THEN** it keeps its fill and its pictogram, and it is still a Value Stream Crew in the document

#### Scenario: Resizing a Forum is one undo step
- **WHEN** the user resizes a Business Model Forum with a handle and presses undo once
- **THEN** the Forum is back at its size before the resize

#### Scenario: A Base that holds a shape has a minimum of 96 by 96
- **WHEN** the user drags the bottom right handle of a Base that holds a Crew bar far towards its top left corner
- **THEN** the Base is 96 by 96, its top left corner has not moved, and the Crew bar is still its member

#### Scenario: A Base that holds a Turf stops at 96
- **WHEN** the user drags the right handle of a Base that holds a Turf far to the left
- **THEN** the Base is 96 wide, the Turf is still inside it, and the Base is not drawn as a marker

#### Scenario: A composition command stops a Base that holds a shape at 96
- **WHEN** the user presses "Same width" on a Base that holds a Crew bar, with a reference Base that is 80 wide
- **THEN** the Base is 96 wide and the Crew bar is still its member

### Requirement: The text box of a shape scales with the shape

A text box held in fractions of its shape (see `text-box`) SHALL follow the shape when the shape is resized: the box SHALL keep its fractions, the opposite edge of the shape SHALL stay where it is, and the box SHALL have the same relative place and the same relative size in the new box, so that the text is fitted again at the new size and lies inside the box. The same SHALL hold for the shapes a container scales with it (see "The shapes a container holds are scaled with it"), at every depth: the text box of a scaled shape SHALL keep its fractions of that shape, whatever scaling the resize gives the shape. An avatar keeps its size when it is not resized, and its name box is held in document units, so its name box SHALL keep its offset from the disc when the avatar moves, when a container that holds it is resized and when the camera moves. A shape resized down to its minimum size SHALL still hold its text box inside it, and a resized shape SHALL NOT lose, gain or move the text box of another shape. A resize of a shape SHALL NOT change the four numbers of its text box, and one undo of the resize SHALL give the shape its former size, with its text box unchanged.

#### Scenario: The label box of a resized Base scales
- **WHEN** the user moves the label box of a Base and then doubles the width of the Base with its right handle
- **THEN** the distance from the left edge of the Base to the left edge of the box is doubled, the box is twice as wide, the top edge of the Base has not moved, and the label is fitted again

#### Scenario: A member's label box scales with its Base
- **WHEN** a Base holds a Governance Crew whose label box was moved and the user doubles the width of the Base
- **THEN** the Crew is twice as wide and its label box is twice as wide at the same relative place in the Crew, and its label is fitted again

#### Scenario: The avatar name keeps its place when its Base is resized
- **WHEN** a Base holds an avatar whose name box was moved and the user doubles the width and the height of the Base
- **THEN** the avatar is still 20 by 20 and its name box is still at the same offset from its disc

#### Scenario: The name box follows an avatar scaled by a Turf
- **WHEN** a Turf holds a Crew bar that holds a named avatar and the user doubles the width and the height of the Turf
- **THEN** the avatar is still 20 by 20 and its name box is still at the same offset from its disc

#### Scenario: A shape narrowed keeps its box inside
- **WHEN** the user drags the bottom right handle of a Base that holds a long label far towards its top left corner
- **THEN** the Base is 64 by 64, the four fractions of its text box are unchanged, the box lies inside the Base and the label does not draw outside the box

#### Scenario: The fit follows the scaled box
- **WHEN** the user doubles the width of a Governance Crew whose label box holds a sentence of 10 words
- **THEN** the drawn font size of the label is larger than before the resize, and the whole text lies inside the box

## ADDED Requirements

### Requirement: A Base that ends a resize as a marker takes 64 by 64

The system SHALL set, when a resize gesture ends (the release of a handle drag), the box of every Base that is in marker mode (see `base-marker`) and whose box the gesture changed to 64 by 64 document units around the center of the box it had at the release: the resized Base, and a Base scaled with a container that was resized (see "The shapes a container holds are scaled with it"). The box shown while the handle is dragged SHALL follow the pointer as before, down to the minimum of the kind, and MAY be an oval; only the final box SHALL reach the history, the clipboard and the file. A marker resized again SHALL end 64 by 64 around its center for as long as the box at the release is under 96 on either side; a Base whose box at the release reaches 96 on both sides SHALL be a Base at the size reached, and nothing is snapped. The snap SHALL be part of the step, the place and the parent of the gesture (see `undo-redo`); Escape SHALL cancel the gesture and SHALL snap nothing; a gesture that ends on the box the shape already had SHALL add no step. The snap SHALL apply after the magnet, the guides and the clamps of the gesture, and SHALL NOT be constrained by the non-overlap rule, since a marker owns no footprint (see `base-non-overlap`).

#### Scenario: Shrinking an empty Base on one side only ends as a 64 by 64 circle
- **WHEN** the user drags the right handle of an empty 416 by 400 Base far to the left and releases
- **THEN** the Base is 64 by 64, it is drawn as a marker, and the center of the box it had at the release has not moved

#### Scenario: Shrinking on both sides ends 64 by 64 around the center
- **WHEN** the user drags the bottom right handle of an empty Base until the box shown is 50 by 70 and releases
- **THEN** the Base is 64 by 64 and its center is the center of the 50 by 70 box

#### Scenario: The box shown during the drag may be an oval
- **WHEN** the user drags the right handle of an empty Base until its width is 60 and holds the pointer
- **THEN** the box shown is 60 wide and as high as the Base was, and the ring is drawn in that box

#### Scenario: A marker resized again ends 64 by 64
- **WHEN** the user drags the bottom right handle of a 64 by 64 marker out until the box shown is 90 by 80 and releases
- **THEN** the shape is 64 by 64 around the center of the 90 by 80 box and it is still a marker

#### Scenario: Growing a marker past 96 on both sides makes a Base
- **WHEN** the user drags the bottom right handle of a 64 by 64 marker out until the box shown is 120 by 110 and releases
- **THEN** the shape is 120 by 110 and it is drawn as a Base

#### Scenario: A marker kept on one side under the threshold ends 64 by 64
- **WHEN** the user drags the bottom right handle of a 64 by 64 marker out until the box shown is 200 by 90 and releases
- **THEN** the shape is 64 by 64 around the center of the 200 by 90 box and it is still a marker

#### Scenario: Escape snaps nothing
- **WHEN** the user shrinks an empty Base under the threshold, presses Escape and releases
- **THEN** the Base has the size it had before the gesture and no step was added
