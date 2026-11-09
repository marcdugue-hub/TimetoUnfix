## MODIFIED Requirements

### Requirement: The Base keeps its ellipse in any box

Every Base type SHALL keep the geometric primitive of its definition, an ellipse inscribed in its box, whatever the box: the outline SHALL be the ellipse of the box and the type of the Base SHALL stay read from the pattern of that outline (V8, `unfix/02-lire-le-schema.md`). The definition of a Base SHALL carry the resize part with a minimum size of 40 by 40 document units, so that every Base becomes resizable through the generic mechanism (`shape-resize`). The house and the label SHALL follow `shape-icons`: the house keeps its size and its anchor, centered on the bottom of the outline, and the label stays centered at the top inside the outline. A change of size SHALL NOT change the kind, the fill, the disc colour, the font, the text colour, the label or the type of a Base; it SHALL change the mode of the Base when it crosses the threshold of its definition, so that the role the Base plays and its place in the paint order follow its mode (see `base-marker`), and the drawing of the house and of the label SHALL follow the mode (see `shape-icons`).

#### Scenario: A resized Base keeps the outline pattern of its type
- **WHEN** the user resizes a Strongly Aligned Base and then a Fully Segregated Base
- **THEN** the first still shows long dashes and the second still shows dots, and each stays a Base of its type in the document

#### Scenario: A Base made tall keeps its house at the bottom
- **WHEN** the user drags the bottom handle of a Base 200 pixels down
- **THEN** the Base is 416 wide and 600 high, and its house still has its former size and is centered on the new bottom of the outline

#### Scenario: A resized Base keeps its place in the layering
- **WHEN** the user resizes a Base that lies behind a Crew and a Post-it
- **THEN** the Base is still behind both of them in the paint order

#### Scenario: Crossing the threshold changes no field of a Base
- **WHEN** a Strongly Aligned Base with the fill `#bfbfbf`, the disc colour Violet, the font Lora and the label "Payments" is shrunk under the threshold and then grown back
- **THEN** the shape is a Strongly Aligned Base with the same fill, disc colour, font, label and size as before the shrink
