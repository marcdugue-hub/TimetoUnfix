# Spec Delta

## MODIFIED Requirements

### Requirement: The four Base types are four outlines

The system SHALL offer four kinds of Base, which differ only by the pattern of their outline (V8, section 3.1 of `unfix/02-lire-le-schema.md`): Fully Integrated, solid; Strongly Aligned, long dashes; Loosely Aligned, short dashes; Fully Segregated, dotted. The existing Base is the Fully Integrated Base. The palette SHALL offer one Base tile only, which creates a Strongly Aligned Base, and the four types SHALL be reached with the four type buttons of the Base toolbar (see `base-toolbar`); the four kinds SHALL stay four rows of the table so that every file opens unchanged. Every Base kind SHALL be an ellipse with no fill of its own and a black outline, SHALL be created at 416 by 400 document units, and SHALL behave as a Base in every rule while its box reaches 96 on both sides: hit anywhere inside its outline, carries members, owns a footprint, never overlaps another Base by default. A Base whose box is under 96 on either side SHALL stay a Base of its kind in the document and SHALL be drawn and behave as the marker of `base-marker`, its ring keeping the pattern of its type. A Base MAY carry a fill given by the user (see `base-toolbar`): the fill SHALL be drawn inside the ellipse, under the outline so that the pattern of the type stays visible, and under the members, which are drawn in front of their Base in the paint order; the fill of a marker SHALL be drawn inside its ring, the same way. A fill is a choice of the user and not an unFIX fact: `unfix/` states only that a Base has no fill of its own (V1 in `unfix/02-lire-le-schema.md`). The fill SHALL NOT change the hit area of a Base, which is its whole inside whether it carries a fill or not, nor the hit area of a marker, which is its ring and its name below. The long dashes SHALL be longer than the short dashes, and the short dashes longer than the dots. The Base type is not written on the shape.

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
