# Spec Delta

## MODIFIED Requirements

### Requirement: The definition of a kind says whether it can be resized, and its minimum size

The system SHALL decide whether a shape can be resized from the definition of its kind and not from its name. The Post-it SHALL be resizable with a minimum size of 60 by 60 document units; every Crew, every Forum, the Turf and the Base of every type SHALL be resizable with a minimum size of 40 by 40 document units, enough to hold the pictogram. A Base that holds at least one shape — a member, a Turf, a Crew or any shape it contains, at every depth — SHALL have a minimum size of 96 by 96 document units while it holds it, so that a Base that carries a shape never becomes the marker of `base-marker`, whose ring contains nothing and which its shapes would leave; a Base that holds no shape SHALL keep the minimum of 40 by 40 and MAY be resized under the threshold, where it is a marker. The same minimum SHALL apply to a Base whose width or height a composition command changes (see `selection-composition`). The minimum size of a kind whose text is allowed to grow its shape (the Post-it) SHALL be raised to the box that holds its text at the smallest font size (see `post-it`); the minimum size of the other kinds SHALL NOT depend on their label (see `shape-icons`). A Crew, a Forum or a Turf SHALL keep its orientation-independent identity when resized: a bar made taller than wide is still a bar of its kind. A Base SHALL NOT be locked to a circle: its width and its height SHALL change independently, and it SHALL stay an ellipse in whatever box it takes, with its house keeping its size and its anchor on the bottom of the outline (`shape-icons`, V5 in `unfix/02-lire-le-schema.md`); a Base drawn as a marker keeps the ring of the ellipse in its box, the house inside it and its name below (see `base-marker`).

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
- **WHEN** the user drags the bottom right handle of a Base far towards its top left corner
- **THEN** the Base is 40 by 40, its top left corner has not moved, and it is not flipped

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
