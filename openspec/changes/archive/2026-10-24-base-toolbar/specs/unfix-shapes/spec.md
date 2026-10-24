# Spec Delta

## MODIFIED Requirements

### Requirement: The four Base types are four outlines

The system SHALL offer four kinds of Base, which differ only by the pattern of their outline (V8, section 3.1 of `unfix/02-lire-le-schema.md`): Fully Integrated, solid; Strongly Aligned, long dashes; Loosely Aligned, short dashes; Fully Segregated, dotted. The existing Base is the Fully Integrated Base. Every Base kind SHALL be an ellipse with no fill of its own and a black outline, SHALL be created at 416 by 400 document units, and SHALL behave as a Base in every rule: hit by its outline, carries members, owns a footprint, never overlaps another Base by default. A Base MAY carry a fill given by the user (see `base-toolbar`): the fill SHALL be drawn inside the ellipse, under the outline so that the pattern of the type stays visible, and under the members, which are drawn in front of their Base in the paint order. A fill is a choice of the user and not an unFIX fact: `unfix/` states only that a Base has no fill of its own (V1 in `unfix/02-lire-le-schema.md`). A fill SHALL NOT change the hit area of a Base, which stays its outline: a press inside a filled Base, away from its outline and from its members, SHALL select nothing. The long dashes SHALL be longer than the short dashes, and the short dashes longer than the dots. The Base type is not written on the shape.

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
- **THEN** the Crew moves with the Base, and a click inside the Base away from the Crew selects nothing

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
- **THEN** nothing is selected

#### Scenario: The house shows no patch of the board on a filled Base
- **WHEN** a Base with a fill is selected and deselected
- **THEN** its house is drawn on the fill color, with no patch of the color of the board around it
