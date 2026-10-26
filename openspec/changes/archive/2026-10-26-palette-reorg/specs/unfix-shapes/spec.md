# Spec Delta

## MODIFIED Requirements

### Requirement: The four Base types are four outlines

The system SHALL offer four kinds of Base, which differ only by the pattern of their outline (V8, section 3.1 of `unfix/02-lire-le-schema.md`): Fully Integrated, solid; Strongly Aligned, long dashes; Loosely Aligned, short dashes; Fully Segregated, dotted. The existing Base is the Fully Integrated Base. The palette SHALL offer one Base tile only, which creates a Strongly Aligned Base, and the four types SHALL be reached with the four type buttons of the Base toolbar (see `base-toolbar`); the four kinds SHALL stay four rows of the table so that every file opens unchanged. Every Base kind SHALL be an ellipse with no fill of its own and a black outline, SHALL be created at 416 by 400 document units, and SHALL behave as a Base in every rule: hit anywhere inside its outline, carries members, owns a footprint, never overlaps another Base by default. A Base MAY carry a fill given by the user (see `base-toolbar`): the fill SHALL be drawn inside the ellipse, under the outline so that the pattern of the type stays visible, and under the members, which are drawn in front of their Base in the paint order. A fill is a choice of the user and not an unFIX fact: `unfix/` states only that a Base has no fill of its own (V1 in `unfix/02-lire-le-schema.md`). The fill SHALL NOT change the hit area of a Base, which is its whole inside whether it carries a fill or not. The long dashes SHALL be longer than the short dashes, and the short dashes longer than the dots. The Base type is not written on the shape.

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

### Requirement: Layer ranks follow the layering of the norm

The system SHALL give each kind a layer rank that follows the layering L of `unfix/02-lire-le-schema.md`, back to front, in steps of 10 so that future layers can be placed between them: Base 20, Forum 30, every Turf type and the old Turf kind 40, Value Stream Crew 50, Governance Crew and Platform Crew 60, Capability Crew and the vertical Crews 70, every avatar kind 80, Post-it 100, free text 110. The rank 90 is reserved for the layers that the norm puts in front of the avatars (stars and badges, L8) and no kind uses it yet. A shape SHALL be created in front of the shapes of the same or a lower rank and behind the shapes of a higher rank, as it already is for the Turf and the Crew bar. The rank is a property of the kind and SHALL NOT be written in the document. The user SHALL still be able to change the order by hand where the editor allows it. The free text and the Post-it are kinds of the editor and not unFIX symbols: their ranks are editor choices, and the free text sits in front so that a sentence drawn over a note stays readable.

#### Scenario: A Forum is drawn behind a Turf
- **WHEN** a document holds a Turf and the user creates a Forum
- **THEN** the Forum is before the Turf in the paint order and is drawn behind it

#### Scenario: A Governance Crew is drawn in front of a Value Stream Crew
- **WHEN** a document holds a Value Stream Crew and the user creates a Governance Crew
- **THEN** the Governance Crew is after the Value Stream Crew in the paint order

#### Scenario: A Capability Crew is drawn in front of a Platform Crew
- **WHEN** a document holds a Capability Crew and the user creates a Platform Crew
- **THEN** the Platform Crew is before the Capability Crew in the paint order

#### Scenario: A post-it is in front of every unFIX shape
- **WHEN** a document holds one Capability Crew and one avatar and the user creates a Post-it
- **THEN** the post-it is after the Capability Crew and after the avatar in the paint order

#### Scenario: An avatar is in front of every Crew
- **WHEN** a document holds a Capability Crew and a Value Stream Crew and the user creates an avatar
- **THEN** the avatar is after both Crews in the paint order

#### Scenario: A Crew created later stays behind an avatar
- **WHEN** a document holds an avatar and the user creates a Capability Crew
- **THEN** the Capability Crew is before the avatar in the paint order

#### Scenario: A free text is in front of a Post-it
- **WHEN** a document holds a Post-it and the user creates a free text
- **THEN** the free text is after the Post-it in the paint order and is drawn in front of it

#### Scenario: A Post-it created later stays behind a free text
- **WHEN** a document holds a free text and the user creates a Post-it
- **THEN** the Post-it is before the free text in the paint order

## ADDED Requirements

### Requirement: The four Turf types are four grey bands

The system SHALL offer four kinds of Turf, one per type of `unfix/05-base-turf-gouvernance.md` ("Les 4 types de Turf", cards 209 to 212): **Team of Teams**, **House**, **Product Area** and **Business Unit**. Each SHALL be a rectangle with square corners, filled with `#d9d9d9`, bordered with `#bfbfbf`, and created at 393 by 112 document units, with the label at the top and the pictogram at the bottom center (V5, L8 in `unfix/02-lire-le-schema.md`). The four kinds SHALL differ only by their pictogram: people with waves for Team of Teams, a house with a window for House, a dashed square with diagonal arrows for Product Area, a gear with a curve for Business Unit. The type SHALL be read from the pictogram, never from the label. Every Turf type SHALL be a container and a contained shape at once, like the old Turf: it contains the shapes drawn inside it, which follow it when it moves, and it is contained by the topmost container drawn below it. A Turf type SHALL be resizable through its definition with a minimum of 40 by 40 document units. The palette SHALL offer one Turf tile only, which creates a Team of Teams Turf, the first type of the list; the other three types SHALL be reached with the four type buttons of the Turf toolbar (see `shape-toolbar`). The kind `turf` that exists today SHALL stay a row of the table, hidden from the palette, drawn with its fence, so that a file written before this change still opens; it SHALL NOT be one of the four types, and choosing a type SHALL convert it. The type of a Turf is a fact of unFIX (`unfix/05-base-turf-gouvernance.md`); its grey band and its size are the ones of the visual norm (section 2 of `unfix/02-lire-le-schema.md`).

#### Scenario: A Team of Teams Turf is a grey band
- **WHEN** the user creates a Team of Teams Turf with the Turf tile
- **THEN** it is a rectangle with square corners, filled with `#d9d9d9`, bordered with `#bfbfbf`, 393 wide and 112 high

#### Scenario: Every Turf type is the same grey band
- **WHEN** the user creates one shape of each of the four Turf types
- **THEN** all four are rectangles with square corners, with the fill `#d9d9d9`, the border `#bfbfbf` and the size 393 by 112

#### Scenario: The four Turf types have four pictograms
- **WHEN** one shape of each of the four Turf types is shown
- **THEN** each shows exactly one pictogram, at the bottom center, and the four pictograms are different from one another

#### Scenario: The Turf tile creates a Team of Teams
- **WHEN** the user presses the Turf tile and clicks the empty canvas
- **THEN** one Turf of the Team of Teams kind is created, and no tile is pressed

#### Scenario: The old Turf kind is not a Turf type
- **WHEN** a document holds a shape of the old `turf` kind and the user selects it
- **THEN** it is drawn as a grey band with the fence, and no type button of its toolbar is pressed

#### Scenario: A Turf type carries its members
- **WHEN** the user creates a House Turf inside a Base, a Value Stream Crew inside the Turf, and drags the Turf
- **THEN** the Crew moves with the Turf, and dragging the Base moves both

#### Scenario: Every Turf type is resizable
- **WHEN** the user drags the right handle of a Product Area Turf
- **THEN** its width changes, it stays a Product Area Turf, and it keeps its grey fill and its pictogram

#### Scenario: A Turf type is one undo step to create
- **WHEN** the user creates a Business Unit Turf and presses undo once
- **THEN** the Turf is gone from the document and from the drawing, and one redo gives it back with the same id, position, size and place in the paint order
