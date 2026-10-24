# Spec Delta

## MODIFIED Requirements

### Requirement: The four Base types are four outlines

The system SHALL offer four kinds of Base, which differ only by the pattern of their outline (V8, section 3.1 of `unfix/02-lire-le-schema.md`): Fully Integrated, solid; Strongly Aligned, long dashes; Loosely Aligned, short dashes; Fully Segregated, dotted. The existing Base is the Fully Integrated Base. Every Base kind SHALL be an ellipse with no fill of its own and a black outline, SHALL be created at 416 by 400 document units, and SHALL behave as a Base in every rule: hit anywhere inside its outline, carries members, owns a footprint, never overlaps another Base by default. A Base MAY carry a fill given by the user (see `base-toolbar`): the fill SHALL be drawn inside the ellipse, under the outline so that the pattern of the type stays visible, and under the members, which are drawn in front of their Base in the paint order. A fill is a choice of the user and not an unFIX fact: `unfix/` states only that a Base has no fill of its own (V1 in `unfix/02-lire-le-schema.md`). The fill SHALL NOT change the hit area of a Base, which is its whole inside whether it carries a fill or not. The long dashes SHALL be longer than the short dashes, and the short dashes longer than the dots. The Base type is not written on the shape.

#### Scenario: A Fully Integrated Base has a solid outline
- **WHEN** the user creates a Fully Integrated Base
- **THEN** it is drawn as an ellipse with a solid black outline and no fill

#### Scenario: A Strongly Aligned Base has long dashes
- **WHEN** the user creates a Strongly Aligned Base
- **THEN** its outline is dashed and no fill is drawn

#### Scenario: The three dashed outlines differ
- **WHEN** the user creates a Strongly Aligned, a Loosely Aligned and a Fully Segregated Base
- **THEN** the dash length of the first is larger than that of the second, which is larger than that of the third

#### Scenario: Every Base type is created at the default size
- **WHEN** the user creates a Base of each of the four types
- **THEN** each is 416 wide and 400 high

#### Scenario: A dashed Base carries members and is hit by its outline
- **WHEN** the user creates a Loosely Aligned Base, creates a Value Stream Crew inside it, and drags the Base by its outline
- **THEN** the Crew moves with the Base, and a click inside the Base away from the Crew selects the Base

#### Scenario: Two Bases of different types do not overlap
- **WHEN** the user drags a Fully Segregated Base toward a Strongly Aligned Base past the point of contact
- **THEN** the dragged Base stays touching the other without overlapping it

#### Scenario: A filled Base keeps the pattern of its type
- **WHEN** the user gives a Strongly Aligned Base the fill `#d4d4d4`
- **THEN** the inside of the ellipse is filled and the long dashes of its outline are still drawn over the fill

#### Scenario: The fill leaves the members in front
- **WHEN** a Base with the fill `#bfbfbf` holds a Governance Crew
- **THEN** the Crew is drawn in front of the fill, and a click on the Crew selects the Crew

#### Scenario: The fill is not part of the hit area
- **WHEN** a Base with the fill `#8c8c8c`, that holds no member under the press, is selected and the user clicks inside its ellipse, away from its outline
- **THEN** the Base is the only selected shape: the hit area is the inside of the ellipse, whether the Base carries a fill or not

#### Scenario: A Base with no fill is hit inside its outline
- **WHEN** a Base with no fill, that holds no member under the press, is selected and the user clicks inside its ellipse, away from its outline
- **THEN** the Base is still the only selected shape

#### Scenario: The house shows no patch of the board on a filled Base
- **WHEN** a Base with a fill is selected and deselected
- **THEN** its house is drawn on the fill color, with no patch of the color of the board around it

### Requirement: The seven Crew types differ by fill, orientation and size

The system SHALL offer seven kinds of Crew, each a rounded rectangle with a solid fill, a black outline and no gradient, and the soft shadow of `shape-shadows` (V2, V3, V6 in `unfix/02-lire-le-schema.md`; V3 draws no shadow, the shadow is a choice of the editor). The fill of each type SHALL be the one of the palette in section 2 of that file. Value Stream, Governance and Platform SHALL be horizontal bars created at 452 by 44; Facilitation, Experience and Partnership SHALL be vertical bars created at 56 by 266; Capability SHALL be a block created at 136 by 128 with a larger corner radius than the bars. The Value Stream Crew is the kind formerly called Crew bar. A Crew SHALL be a member of a Base, like the Crew bar: hit on its whole surface, carried by its Base, adds to the footprint.

#### Scenario: A Governance Crew is a blue horizontal bar
- **WHEN** the user creates a Governance Crew
- **THEN** it is drawn as a rounded rectangle filled with `#5abdfa`, outlined in black, 452 wide and 44 high

#### Scenario: A Platform Crew is a green horizontal bar
- **WHEN** the user creates a Platform Crew
- **THEN** its fill is `#5afa84`, and it is 452 wide and 44 high

#### Scenario: A Facilitation Crew is a violet vertical bar
- **WHEN** the user creates a Facilitation Crew
- **THEN** its fill is `#715afa`, and it is 56 wide and 266 high

#### Scenario: An Experience Crew is a pink vertical bar
- **WHEN** the user creates an Experience Crew
- **THEN** its fill is `#fa5ad0`, and it is 56 wide and 266 high

#### Scenario: A Partnership Crew is a lemon vertical bar
- **WHEN** the user creates a Partnership Crew
- **THEN** its fill is `#e7fa5a`, and it is 56 wide and 266 high

#### Scenario: A Capability Crew is a rounded block
- **WHEN** the user creates a Capability Crew
- **THEN** its fill is `#fa5a5a`, it is 136 wide and 128 high, and its corner radius is larger than that of a Value Stream Crew

#### Scenario: The Value Stream Crew keeps its fill
- **WHEN** the user creates a Value Stream Crew
- **THEN** its fill is `#fad45a`, and it is 452 wide and 44 high

#### Scenario: Every Crew type is carried by its Base
- **WHEN** the user creates a Base and one Crew of each type inside it, and drags the Base by its outline
- **THEN** the seven Crews move with the Base
