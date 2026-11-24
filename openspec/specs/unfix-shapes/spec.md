# unfix-shapes Specification

## Purpose
Defines the unFIX shapes of the Base level that the palette creates: the four Base types, the seven Crew types and the ten Forum types, with their fill, outline, orientation, default size, role and layer rank. Each is a kind with its own definition; the visual values come from the norm in `unfix/02-lire-le-schema.md`.

## Requirements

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

### Requirement: The seven Crew types differ by fill, orientation and size

The system SHALL offer seven kinds of Crew, each a rounded rectangle with a solid fill, a black outline and no gradient, and the soft shadow of `shape-shadows` (V2, V3, V6 in `unfix/02-lire-le-schema.md`; V3 draws no shadow, the shadow is a choice of the editor). The fill of each type SHALL be the one of the palette in section 2 of that file. Value Stream, Governance and Platform SHALL be horizontal bars created at 452 by 44; Facilitation, Experience and Partnership SHALL be vertical bars created at 56 by 266; Capability SHALL be a block created at 136 by 128 with a larger corner radius than the bars. The Value Stream Crew is the kind formerly called Crew bar. A Crew SHALL be a container and a contained shape at once, like every Crew kind: it is hit on its whole surface, it contains the shapes drawn inside it — avatars, text, the shapes later changes add — which follow it when it moves, and it is itself contained by the topmost container drawn below it, a Base, a Turf or a Forum (see `shape-lifecycle`), whose footprint it adds to (see `base-non-overlap`).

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

#### Scenario: A Crew carries the avatars drawn on it
- **WHEN** the user creates a Governance Crew inside a Base, then two avatars whose centers lie on the Governance Crew, and drags the Governance Crew
- **THEN** both avatars move with the Governance Crew

### Requirement: The ten Forum types are white cards with a double outline

The system SHALL offer ten kinds of Forum, one per type in `unfix/04-forums.md`. A Forum SHALL be drawn as a rounded card filled with white and bordered by two lines: a black inner line and an outer rim in the color of its type (V7 in `unfix/02-lire-le-schema.md`), never as a colored fill. The rim of the four types of the kit SHALL be: Regional `#c3fdbb`, Functional `#fdedbb`, Market `#bbe4fd`, Technological `#fdbbec`. The six types that the kit does not draw (Business Model, Channel, Customer Journey, Organizational, Product, Seasonal) SHALL use a pastel of the color of their card frame, which is an editor choice and not an unFIX fact (evidence level I): Business Model `#bbfdf6`, Channel `#fdbbbb`, Customer Journey `#d5c8fd`, Organizational `#e8bbfd`, Product `#fdd5bb`, Seasonal `#e7fdbb`. A Forum SHALL be created at 143 by 226 document units, SHALL contain the shapes drawn inside it, which follow it when it moves, and SHALL be contained by the topmost container drawn below it (see `shape-lifecycle`): since a Forum is drawn behind the Turf and the Crews, that is a Base in practice. The ten rims SHALL be pairwise different.

#### Scenario: A Regional Forum is a white card with a green rim
- **WHEN** the user creates a Regional Forum
- **THEN** it is drawn white, with a black inner line and an outer rim `#c3fdbb`, 143 wide and 226 high

#### Scenario: A Forum is never a colored fill
- **WHEN** the user creates a Technological Forum
- **THEN** the fill of the card is white and the color `#fdbbec` appears only on the rim

#### Scenario: Every Forum type has its own rim
- **WHEN** the user creates one Forum of each of the ten types
- **THEN** the ten rim colors are different from one another

#### Scenario: A Forum is carried by its Base
- **WHEN** the user creates a Base and a Market Forum inside it, and drags the Base by its outline
- **THEN** the Forum moves with the Base

#### Scenario: A Forum carries the avatars drawn on it
- **WHEN** the user creates a Market Forum inside a Base, then an avatar whose center lies on the Forum, and drags the Forum
- **THEN** the avatar moves with the Forum

### Requirement: Creating each new kind is one undo step

The system SHALL treat the creation of any kind of this capability as one undoable step, like every other kind (see `shape-lifecycle` and `undo-redo`).

#### Scenario: Undo removes a created Forum
- **WHEN** the user creates a Product Forum and presses undo once
- **THEN** the Forum is gone from the document and from the drawing

#### Scenario: Redo gives back the same Crew
- **WHEN** the user creates a Platform Crew, undoes, and redoes
- **THEN** the Crew is back with the same id, position, size and place in the paint order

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

### Requirement: The labels of the unFIX shapes can be aligned vertically, top by default

The system SHALL let the user choose the vertical alignment of the label (see "The vertical alignment belongs to the shape and not to its text" in `text-style`) of every unFIX shape that carries a label: the four Base types, the four Turf types (and the old Turf kind that old files still hold, see `document-file`), the seven Crew types and the ten Forum types, and SHALL give each of them **top** as its default, which is the place its label has always had (V4 and "The label is anchored at the top and avoids the pictogram" in `shape-icons`). A kind SHALL get the choice from its definition and not from its key (see `shape-definitions`), so that a kind added later has it as soon as its definition says so. The choice SHALL change nothing else of the shape: not its type, its fill, its orientation, its size, its pictogram or its place in the layering (L1 to L11 in `unfix/02-lire-le-schema.md`). The editor SHALL encode no rule on where a label should sit: the norm establishes no spacing or alignment rule, so every value is allowed for every kind. A new unFIX shape of any of these kinds SHALL be created with no vertical alignment.

#### Scenario: Every label kind draws its label at the top by default
- **WHEN** a shape of each of the 25 label kinds is made with the palette and the type buttons of the Base and Turf toolbars, with a label and no choice of alignment
- **THEN** the first line of each label starts at the top of the default area of its kind, and the document holds no vertical alignment for any of them

#### Scenario: Every label kind accepts the three values
- **WHEN** the user gives a Fully Integrated Base, a Business Unit Turf, a Platform Crew and a Technological Forum, in turn, the middle then the bottom alignment
- **THEN** each label is drawn lower after each choice and each shape keeps its kind, its size and its place in the paint order

#### Scenario: Choosing the alignment keeps the look of the kind
- **WHEN** the user gives a Facilitation Crew and a Capability Crew the bottom alignment
- **THEN** their fills, their outlines, their pictograms and their white labels are unchanged

#### Scenario: The vertical bars and the Forums align inside their own area
- **WHEN** the user gives an Experience Crew and a Regional Forum, each holding a label, the bottom alignment
- **THEN** each label ends above the disc of its pictogram, at the bottom of the default area of its kind

### Requirement: Each kind takes the layer rank of the norm

The system SHALL give each kind a layer rank that follows the layering L of `unfix/02-lire-le-schema.md`, back to front, in steps of 10 so that future layers can be placed between them: Base 20, Forum 30, every Turf type and the old Turf kind 40, Value Stream Crew 50, Governance Crew and Platform Crew 60, Capability Crew and the vertical Crews 70, every avatar kind, every Investment Horizon star, the lifecycle badge and every teaming option 80. The stars, the lifecycle badge and the teaming options take the rank of the avatars, so that the layer of the people and the annotations (L8) is one layer in which the newest shape is in front. The rank 90 stays reserved for any layer that the norm puts in front of the avatars and no kind uses it: the lifecycle badges (A3) and the teaming options share the rank 80 with the avatars and the stars. The kinds that are not unFIX elements — the Post-it, the free text, the image, the card and the legend — SHALL share one rank, 100, the rank of the free stack, above every unFIX rank (see `stacking-order`): their relative order is the order of the document, which the user changes with the commands of `stacking-order`, and they SHALL NOT be ranked against one another by kind. A shape SHALL be created in front of the shapes of the same or a lower rank and behind the shapes of a higher rank, as it already is for the Turf and the Crew bar, so that a new free element goes on top of the free stack and a new unFIX element goes below every free element. The rank is a property of the kind and SHALL NOT be written in the document. The unFIX elements SHALL keep this layering by type and SHALL NOT be reordered by the user; only the free elements are (see `stacking-order`). The free kinds are kinds of the editor and not unFIX symbols: their rank is an editor choice.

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

#### Scenario: A Post-it created later goes in front of a free text
- **WHEN** a document holds a free text and the user creates a Post-it
- **THEN** the Post-it is after the free text in the paint order, since the free kinds share one rank and the newest is in front

#### Scenario: A Post-it sent to the back goes behind a free text
- **WHEN** a document holds a free text, the user creates a Post-it over it, and sends the Post-it to the back with `[`
- **THEN** the Post-it is before the free text in the paint order: a Post-it created later is in front of the free text until the user sends it behind

#### Scenario: The five free kinds share one rank above every unFIX rank
- **WHEN** the board is opened
- **THEN** the definitions of the Post-it, the free text, the image, the card and the legend hold the rank 100, and every other definition holds a rank of 80 or lower

#### Scenario: A star is in front of every Crew
- **WHEN** a document holds a Capability Crew and a Value Stream Crew and the user creates a star
- **THEN** the star is after both Crews in the paint order

#### Scenario: A star and an avatar share a layer
- **WHEN** a document holds an avatar and the user creates a star, then the user creates a second avatar
- **THEN** the star is after the first avatar and before the second avatar in the paint order, since shapes of the same rank keep the order of creation

#### Scenario: A Post-it is in front of a star
- **WHEN** a document holds a star and the user creates a Post-it
- **THEN** the Post-it is after the star in the paint order

#### Scenario: A lifecycle badge is in front of every Crew
- **WHEN** a document holds a Capability Crew and a Value Stream Crew and the user creates a lifecycle badge
- **THEN** the badge is after both Crews in the paint order

#### Scenario: A lifecycle badge, a star and an avatar share a layer
- **WHEN** a document holds an avatar and the user creates a lifecycle badge, then a star, then a second avatar
- **THEN** the badge is after the first avatar and before the star, and the star is before the second avatar in the paint order, since shapes of the same rank keep the order of creation

#### Scenario: A Post-it is in front of a lifecycle badge
- **WHEN** a document holds a lifecycle badge and the user creates a Post-it
- **THEN** the Post-it is after the badge in the paint order

#### Scenario: A teaming option is in front of every Crew
- **WHEN** a document holds a Capability Crew and a Value Stream Crew and the user creates a teaming option
- **THEN** the stamp is after both Crews in the paint order

#### Scenario: A teaming option, a lifecycle badge and an avatar share a layer
- **WHEN** a document holds an avatar and the user creates a teaming option, then a lifecycle badge, then a second avatar
- **THEN** the stamp is after the first avatar and before the badge, and the badge is before the second avatar in the paint order, since shapes of the same rank keep the order of creation

#### Scenario: A Post-it is in front of a teaming option
- **WHEN** a document holds a teaming option and the user creates a Post-it
- **THEN** the Post-it is after the stamp in the paint order

### Requirement: The labels of the unFIX shapes take an imposed text size

The system SHALL let the label of every unFIX shape that carries one — the four Base types, the four Turf types (and the old Turf kind), the seven Crew types and the ten Forum types — and the name of a Base drawn as a marker (see `base-marker`) hold an imposed text size (see `text-style`). A label at an imposed size SHALL be drawn at that size and SHALL NOT be fitted to its area; when it does not fit, it SHALL be drawn **beyond the box of its label and beyond the shape, visible and never clipped**, on the board and in the exports, and the shape SHALL keep its size, its fill, its outline, its pictogram, which keeps its fixed size (V5 in `unfix/02-lire-le-schema.md`), and its place in the layering (L1 to L11 in the same file). The editor SHALL encode no rule on the size of a label: the norm gives the label its place (V4) and leaves its content to the client (V11), and establishes no size, so every size from 6 to 200 is allowed for every kind and no warning is shown.

#### Scenario: A Crew label at 30 overflows its box visibly and is not clipped
- **WHEN** a Value Stream Crew of 452 by 44 holds the label "Payments and invoicing" and the user gives it the size 30
- **THEN** the label is drawn at 30, the part of it that lies below the bottom edge of the Crew is drawn and visible, the Crew is still 452 by 44, and its pictogram keeps its size

#### Scenario: A Forum label at an imposed size keeps the double outline
- **WHEN** a Regional Forum holds the label "Europe" and the user gives it the size 40
- **THEN** "Europe" is drawn at 40, the Forum keeps its white card, its double outline and its size

#### Scenario: The name of a Base marker takes an imposed size
- **WHEN** a Base named "Sales" is drawn as a marker and the user gives it the size 12
- **THEN** "Sales" is drawn at 12 under its ring, whole and visible, and the marker is still 64 by 64
