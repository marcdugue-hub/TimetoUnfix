## MODIFIED Requirements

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
