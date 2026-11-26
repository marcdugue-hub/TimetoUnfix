# base-marker Specification

## Purpose

Defines the **marker**: the way a Base is drawn and behaves when its box is under the threshold of `unfix/17-regles-implicites.md` (B4) — a small ring, a house inside and the name below — the role and the layer it then takes, the threshold a resize may not cross, and the two commands of the Base toolbar that reduce a Base to a marker and enlarge it back. The mode is one rule of the shape read from its box, so that every rule of the editor and the legend change that follows read the same answer.

## Requirements

### Requirement: A Base under the threshold is drawn as a marker

The system SHALL draw a Base whose box is under 96 document units on either side — a width under 96 or a height under 96 — as a **marker**, whatever its type, following B4 in `unfix/17-regles-implicites.md`: the ellipse outline of its type with the dash pattern of its type (V8 in `unfix/02-lire-le-schema.md`), the house pictogram inside the ring, and its name below the ring. A box that reaches 96 on both sides SHALL be a Base, not a marker. The box of a marker at rest SHALL be 64 by 64 document units, so that its ring is a circle (see "A marker is always a circle of 64 by 64"). The house SHALL sit inside the ring, centred, smaller than the outline, with the disc of the shape behind it, so that the icon colour button keeps acting on it. The fill that the shape holds SHALL be drawn inside the ring, under the outline, as on a Base. The name SHALL be one plain line in the font and the text colour of the shape, centred under the ring in a field 96 document units wide, cut at the edge of that field, and the marker SHALL NOT grow because of it. The name SHALL open for editing on a double click, and on Enter while the marker is the only selected shape, exactly as the label of a Base does. The name below the ring SHALL be part of the hit area of the marker, as the name of an avatar is, so that a click on it selects the marker. A marker SHALL have no action on a click beyond its selection: it opens no detailed Base, since v1 links a marker to nothing (`docs/prd.md`). A Base whose box is at least 96 on both sides SHALL be drawn as the Base of its kind: the ellipse outline, the label at the top inside the outline, and the house astride the bottom of the outline.

#### Scenario: An empty Base shrunk under the threshold is drawn as a marker
- **WHEN** the user drags the bottom right handle of an empty Base far towards its top left corner and releases
- **THEN** the Base is 64 by 64 and it is drawn as a ring with a house inside and its name below the ring

#### Scenario: The pattern of the type is drawn on the ring
- **WHEN** the user shrinks a Strongly Aligned Base and then a Fully Segregated Base under the threshold
- **THEN** the ring of the first is drawn with the long dashes of its type and the ring of the second with the dots of its type

#### Scenario: The fill of the Base is drawn inside the ring
- **WHEN** a Base with the fill `#bfbfbf` and the label "Payments" is shrunk under the threshold
- **THEN** the inside of the ring is filled with `#bfbfbf` and the name "Payments" is drawn below the ring

#### Scenario: The name of a marker is one plain line under the ring
- **WHEN** a marker holds its name and the user selects it
- **THEN** the name is drawn on one line, centred under the ring, and it is cut at the edge of its field instead of growing the shape

#### Scenario: Growing a marker back restores the Base drawing
- **WHEN** the user drags the bottom right handle of a marker out until its width and its height are both 96
- **THEN** the shape is drawn as the Base of its kind again, with its label at the top inside the outline and its house astride the bottom of the outline

#### Scenario: A double click on the name of a marker opens it
- **WHEN** the user double clicks the name below the ring of a marker
- **THEN** the name is open for editing, with its text in the editor

#### Scenario: The name of a marker follows the font and the text colour
- **WHEN** a marker is selected and the user presses the font button then Caveat, and the text colour button then Violet
- **THEN** the name below the ring is drawn in Caveat and in `#6c3faf`

### Requirement: The mode is a function of the box and nothing is stored

The system SHALL read the mode of a Base from its box alone and SHALL NOT write it in the document: no field SHALL record it, the document and the file SHALL hold only the position and the size of the shape, and the format version SHALL NOT change. The mode SHALL follow the size whatever changed it — a resize, a composition command or a file — so that a document opened with a Base under the threshold draws a marker, whose box is 64 by 64 once opened (see `document-file`). A copy, a duplicate, a paste, a save and an open SHALL keep a marker as they keep a size, and no command SHALL refuse a marker. The mode SHALL be decided by one rule of the editor, which the drawing, the rules and the legend change that follows read, so that no rule names the kind of the shape.

#### Scenario: No field records the mode
- **WHEN** the user shrinks a Base under the threshold and the document is read
- **THEN** the shape holds the same fields as before, with its new width and height, and no field says that it is a marker

#### Scenario: A duplicated marker is a marker
- **WHEN** the user duplicates a marker and pastes it
- **THEN** the copy is drawn as a marker, with the same name and the same size

#### Scenario: A saved marker opens as a marker
- **WHEN** the user saves a document that holds a 64 by 64 marker and a fresh page opens the file
- **THEN** the shape is 64 by 64 and it is drawn as a ring with its name below

#### Scenario: A composition command that takes a Base under the threshold makes a marker
- **WHEN** the user presses "Same width" on an empty 416 by 400 Base with a reference Base that is 80 wide
- **THEN** the Base is 64 by 64 around the center of the box the command gave it, and it is drawn as a marker (see `selection-composition`)

### Requirement: A marker plays the role of a member, not of a Base

The system SHALL decide the role of a shape from its definition and from its mode, in one rule that every rule of the editor reads, and never from the key of its kind. In marker mode the shape SHALL be contained by the topmost container drawn below it whose outline holds its centre — a Base, a Turf, a Crew or a Forum (see `shape-lifecycle`) — so that it follows that container when the container moves, and it SHALL take that parent when it becomes a marker and when a move of it ends. A marker SHALL NOT be a container: a shape whose centre lies on a marker SHALL take the container below it as its parent. A marker SHALL NOT be a Base for the non-overlap rule: it owns no footprint, it adds nothing to the footprint of the Base it belongs to, it may overlap any Base, and no contact SHALL stop it (see `base-non-overlap`). A marker SHALL be drawn with the avatars, in front of the Bases: its place in the paint order SHALL follow its effective layer when it becomes a marker, when it becomes a Base again, and when a document that holds one is opened. The switch SHALL be reversible: a Base drawn as a marker and grown back to 96 on both sides SHALL take the role, the place and the drawing of a Base again.

#### Scenario: A marker is drawn in front of the Bases
- **WHEN** the user shrinks a Base so that it overlaps a second Base
- **THEN** the marker is drawn in front of the second Base and a click on the ring selects the marker

#### Scenario: A marker of an opened document is drawn in front of the Bases
- **WHEN** a document holding a 40 by 40 Base placed before a larger Base in its paint order is opened
- **THEN** that Base, opened as a 64 by 64 marker, is drawn in front of the larger Base

#### Scenario: A Base grown back stops at contact again
- **WHEN** the user grows a marker back to 96 on both sides and drags it toward another Base
- **THEN** it stops at contact with the other Base, as any Base does

### Requirement: Resizing a Base across the threshold

The system SHALL stop a Base that holds at least one shape — a member, a Turf, a Crew or any shape it contains at any depth — at 96 document units on every side a resize would take under the threshold, so that a Base that holds a shape never becomes a marker and no shape ever leaves it that way. An empty Base SHALL keep the minimum size of 40 by 40 for the box shown while a handle is dragged and MAY be resized under the threshold, since its mode changes; when the gesture ends in marker mode the box becomes 64 by 64 around its center (see "A Base that ends a resize as a marker takes 64 by 64" in `shape-resize`). A marker being resized SHALL be free while its box stays under the threshold, since it owns no footprint and may overlap any Base. A marker that grows back to 96 on both sides SHALL become a Base; while the non-overlap rule is on, if that Base would overlap another Base, the resize SHALL stop at the threshold, as it stops at a contact, and the shape SHALL then be a Base at 96 on the two sides; with the rule off nothing SHALL stop it.

#### Scenario: An empty Base goes down to 40 by 40 as a marker
- **WHEN** the user presses the bottom right handle of an empty Base and moves the pointer far towards its top left corner, without releasing
- **THEN** the box shown is 40 by 40 and the shape is drawn as a marker in it, and at the release the Base becomes 64 by 64 around that center

#### Scenario: A marker cannot regrow over another Base with the rule on
- **WHEN** the rule is on, a marker lies inside another Base, and the user drags its bottom right handle out past the threshold
- **THEN** the shape stops at 96 by 96 and does not grow further

#### Scenario: With the rule off a marker regrows over another Base
- **WHEN** the user turns the non-overlap switch off, a marker lies inside another Base, and the user drags its bottom right handle out past the threshold
- **THEN** the shape takes the size asked and overlaps the other Base

### Requirement: The Base toolbar reduces a Base to a marker and enlarges it back

The system SHALL offer, in the toolbar of a Base (see `base-toolbar`), one command that sets the size of the only selected Base to 64 by 64 document units around its centre — the size of a marker — and, in marker mode, one command that gives it the default size of its kind, 416 by 400, around its centre, subject to the stop at the threshold of "Resizing a Base across the threshold". A command SHALL be one undo step (see `undo-redo`), whatever it changes besides the size — the mode, the place in the paint order and the parent — SHALL keep the shape the only selected shape, and SHALL change no other field of it: its kind, its type, its fill, its disc colour, its font, its text colour, its name and its text box SHALL be as they were. The kind, the fill, the icon colour, the font and the text colour buttons of the toolbar SHALL keep working in marker mode.

#### Scenario: Reduce sets a Base to 64 by 64 around its centre
- **WHEN** a 416 by 400 Base is selected and the user presses "Reduce to marker"
- **THEN** the Base is 64 by 64, its centre has not moved, and it is drawn as a marker with its name below

#### Scenario: Enlarge gives a marker the default size around its centre
- **WHEN** a 64 by 64 marker is selected away from every other Base and the user presses "Enlarge"
- **THEN** the shape is 416 by 400, its centre has not moved, and it is drawn as the Base of its kind

#### Scenario: Enlarge stops at the threshold over another Base
- **WHEN** the rule is on, a marker lies inside another Base, and the user presses "Enlarge"
- **THEN** the shape is 96 by 96 and the Base toolbar offers "Reduce to marker" again

#### Scenario: A type change on a marker keeps the marker
- **WHEN** a marker is selected and the user presses the "Fully Segregated Base" button
- **THEN** the ring is drawn with dots, the shape is still a marker, and its size has not changed

#### Scenario: The fill of a marker is chosen with its toolbar
- **WHEN** a marker is selected and the user presses the fill button then "Medium grey"
- **THEN** the inside of the ring is filled with `#bfbfbf` and the shape is still a marker

### Requirement: A marker is always a circle of 64 by 64

The system SHALL give a marker at rest the size of the `marker` part of its definition, 64 by 64 document units (see "The Base toolbar reduces a Base to a marker and enlarges it back"), so that its ring is a circle and never an oval. A box under the threshold of 96 on either side SHALL exist only while a gesture is running (the box shown during a handle drag follows the pointer and MAY be an oval, down to the minimum of the kind, and is not stored) or in a document the page has not yet opened; at the end of a resize (see `shape-resize`), at the end of a composition command (see `selection-composition`) and at the opening of a file (see `document-file`) it SHALL become 64 by 64 around its center. The threshold of 96, the reading of the mode from the box alone, and the Base that holds a shape and cannot go below 96 SHALL be as they are. The snap SHALL write no field and SHALL NOT change the format version.

#### Scenario: The ring of a marker is a circle
- **WHEN** the user drags the right handle of an empty Base far to the left, so that only its width goes under the threshold, and releases
- **THEN** the Base is 64 by 64 and the ring drawn is a circle: its two radii are equal

### Requirement: The name of a marker follows the Base marker names size of the document

The name below the ring of a marker (B4 in `unfix/17-regles-implicites.md`) that holds no size of its own SHALL be drawn at the size the document gives to the Base marker names (see "The document gives a text size to each family of elements" in `text-style`), and at 8 when the document gives none; the size of the Base and Turf titles SHALL NOT apply to it. The same Base drawn as a Base SHALL take the size of the Base and Turf titles instead, so that the family follows the mode of the shape and not its kind (see "The mode is a function of the box and nothing is stored"). At a size of the family, the name SHALL be one plain line centred under the ring, drawn beyond both sides of its field when it is wider, visible and never cut, and the marker SHALL keep its 64 by 64 box.

#### Scenario: Marker names at 12 are drawn at 12
- **WHEN** a Base named "Sales" is drawn as a marker, and the user sets the Base marker names size to 12 and the Base and Turf titles size to 20 in the Properties dialog and presses Apply
- **THEN** "Sales" is drawn at 12 under the ring and the marker is still 64 by 64

#### Scenario: Enlarging a marker gives it the title size
- **WHEN** the Base marker names size is 12, the Base and Turf titles size is 20, and the user enlarges the marker "Sales" back to a Base from the Base toolbar
- **THEN** "Sales" is drawn at 20 in the label of the Base
