# shape-definitions Specification

## Purpose
Defines the kinds of shape the board knows, each by a definition rather than by code: what role it plays, how it is drawn, how large it is when created, and where it sits in the layering. The table holds the four Bases, the ten Forums, the Turf, the seven Crews and the Post-it; their fill, outline and layer rank are in `unfix-shapes`, their pictogram and label in `shape-icons`, and a further unFIX shape is a new definition.

## Requirements

### Requirement: Kinds are drawn from their definition

The system SHALL draw a Base as an ellipse outline, in the color of the fill that its shape carries when it has one and with no fill when it has none, whose outline pattern is the one of its type (see `unfix-shapes`); a Crew as a rounded rectangle with the solid fill of its type and a black outline (V2, V3 in `unfix/02-lire-le-schema.md`); a Forum as a white rounded card with a black inner line and an outer rim in the color of its type (V7); a Turf as a rectangle with square corners, the fill `#d9d9d9` and the border `#bfbfbf`, whatever its type and its pictogram; a Post-it as a rectangle with square corners, drawn in the fill of its shape when it holds one (see `post-it`) and otherwise in the fill `#fff3a0` of its kind with the border `#d9c24a`, its border being a tone of the fill it draws that is slightly darker than it; a star as an 8-point star filled with the colour of its kind, outlined in black, with its letter in white centred on it (A1 in `unfix/02-lire-le-schema.md`; see `investment-stars`), a lifecycle badge as a dark disc with its number in white and, for the numbers 1 to 10, a small round icon touching its edge (A3 to A5 in `unfix/02-lire-le-schema.md`; see `lifecycle-badges`), a teaming option as a circle outline, plain or dashed, with four black dots inside and two arrows, long or short, one on each side (cards 111 to 114, section 3 of `unfix/07-annotations-du-schema.md`; see `teaming-options`), and a free text as its text alone, with no filled surface and no outline, so that only the text and the selection outline are visible. A Base whose box is under the threshold of its definition SHALL be drawn as the marker of `base-marker` instead of as this ellipse, and SHALL be drawn as the ellipse again as soon as its box reaches the threshold on both sides. The fill of a Base is not part of its definition: it belongs to the shape, so that two Bases of one type may carry different fills, and a kind whose definition gives no fill stays an outline. The fill of a Post-it brings the two together: its kind gives the default color and the border of that color, and a fill held by the shape replaces both, so that two Post-its of the board may carry different colors. The pictogram and the label of a shape are drawn on it (see `shape-icons`). The Post-it and the free text are not unFIX symbols: their colors are a placeholder of the editor and `unfix/` does not define them. Shapes SHALL be drawn in paint order, which the document holds, except a marker, which SHALL be drawn at the place its effective layer gives it (see `base-marker`).

#### Scenario: A Base is an outline
- **WHEN** a Base is shown
- **THEN** it is drawn as an ellipse with a black outline and no fill

#### Scenario: A Base is drawn with the fill of its shape
- **WHEN** two Strongly Aligned Bases are shown, one with the fill `#a6a6a6` and one with no fill
- **THEN** the first is drawn with its inside filled and the second with no fill, and both keep the long dashes of their type

#### Scenario: A Crew bar is a filled rounded rectangle
- **WHEN** a Crew bar, which is the Value Stream Crew, is shown
- **THEN** it is drawn as a rounded rectangle filled with `#fad45a` and outlined in black

#### Scenario: A Forum is a white card with a double outline
- **WHEN** a Market Forum is shown
- **THEN** it is drawn white, with a black inner line and an outer rim `#bbe4fd`

#### Scenario: A Turf is a grey band
- **WHEN** a Turf is shown
- **THEN** it is drawn as a rectangle with square corners filled with `#d9d9d9` and bordered with `#bfbfbf`

#### Scenario: Every Turf type is drawn by the same figure
- **WHEN** one Turf of each of the four types is shown
- **THEN** each is a rectangle with square corners filled with `#d9d9d9` and bordered with `#bfbfbf`, and only their pictograms differ

#### Scenario: A post-it is a pale yellow square
- **WHEN** a post-it is shown
- **THEN** it is drawn as a rectangle with square corners filled with `#fff3a0` and bordered with `#d9c24a`

#### Scenario: A Post-it is drawn with the fill of its shape
- **WHEN** two Post-its are shown, one with the fill `#ffd1dc` and one with no fill
- **THEN** the first is drawn `#ffd1dc` with a border darker than it, and the second is drawn `#fff3a0` with the border `#d9c24a` of its kind

#### Scenario: A free text is its text alone
- **WHEN** a free text holding "Plan" is shown, selected and then deselected
- **THEN** only the text is drawn around the box when it is not selected, and only the text and the selection outline when it is

#### Scenario: A Base under the threshold is drawn as its marker
- **WHEN** a 40 by 40 Strongly Aligned Base is shown
- **THEN** it is drawn as a ring with long dashes, a house inside and its name below, and not as a filled ellipse with a label at the top

#### Scenario: A star is an 8-point star with a white letter
- **WHEN** an Improvement star is shown
- **THEN** it is drawn as an 8-point star filled with `#c29506` and outlined in black, with a white letter I centred on it, and not as a rectangle or an ellipse

#### Scenario: A lifecycle badge is a disc with a white number
- **WHEN** a lifecycle badge of the number 4 is shown
- **THEN** it is drawn as a disc filled with `#033d61` with a white 4 centred on it and a small round icon touching its edge, and not as a rectangle or a star

#### Scenario: A teaming option is a circle with dots and two arrows
- **WHEN** a Dynamic Team is shown
- **THEN** it is drawn as a circle with a dashed outline, four black dots inside and two long arrows, one on each side, and not as a rectangle, a star or a disc with a number

### Requirement: Created shapes have the default size of their kind

The system SHALL create each kind at the default size of its definition, taken from the proportions of the kit (`unfix/02-lire-le-schema.md`) where the kit defines them: a Base 416 by 400 document units (about 1.04 to 1), a Crew bar 452 by 44, and a Turf of any type 393 by 112. A star and a lifecycle badge, which the kit does not define either, SHALL be created at 28 by 28, and a teaming option at 56 by 28. A Post-it, which the kit does not define, SHALL be created at 200 by 200. A free text, which the kit does not define either, SHALL be created 200 wide and one line high: 20.8 document units, the font size of 16 with a line height of 1.3.

#### Scenario: A Base is created at its default size
- **WHEN** the user creates a Base
- **THEN** its width is 416 and its height is 400

#### Scenario: A Crew bar is created at its default size
- **WHEN** the user creates a Crew bar
- **THEN** its width is 452 and its height is 44

#### Scenario: A Turf is created at its default size
- **WHEN** the user creates a Turf
- **THEN** its width is 393 and its height is 112

#### Scenario: Every Turf type has the same default size
- **WHEN** the user creates a Turf of each of the four types
- **THEN** each is 393 wide and 112 high

#### Scenario: A post-it is created at its default size
- **WHEN** the user creates a post-it
- **THEN** its width is 200 and its height is 200

#### Scenario: A free text is created one line high
- **WHEN** the user creates a free text
- **THEN** its width is 200 and its height is 20.8

#### Scenario: A star is created at its default size
- **WHEN** the user creates a star of any of the four kinds
- **THEN** its width is 28 and its height is 28

#### Scenario: A lifecycle badge is created at its default size
- **WHEN** the user creates a lifecycle badge
- **THEN** its width is 28 and its height is 28

#### Scenario: A teaming option is created at its default size
- **WHEN** the user creates a teaming option of any of the four kinds
- **THEN** its width is 56 and its height is 28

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

### Requirement: A definition says whether a kind is a Crew or a Forum for the carrying rule

The system SHALL hold, in the role of the definition of every kind, whether the kind is a Crew or a Forum for the carrying rule, that is a kind that neither carries a Crew or a Forum nor is carried by one: the seven Crews and the ten Forums SHALL say so, and the four Bases, the four Turf types, the old Turf kind, the four avatars, the four stars, the lifecycle badge, the four teaming options, the Post-it, the free text and the legend SHALL not. The rule "A Crew or a Forum leaves the Crews and Forums it holds in place" of `board-interaction` SHALL read this property of the role and SHALL NOT read the key or the name of a kind, so that a new kind of that class is a new row of the table and no change to a rule. The property is data of the table: it SHALL NOT be written in a document or in a file.

#### Scenario: Every Crew and every Forum says it
- **WHEN** the board is opened
- **THEN** the definitions of the seven Crews and of the ten Forums carry the property, and no other of the 42 definitions does

#### Scenario: A kind of the class leaves its inner Crews in place
- **WHEN** a Forum of the table is dragged over a Crew bar it holds
- **THEN** the Crew bar has not moved, whichever of the ten Forums it is

#### Scenario: The property is not in the file
- **WHEN** a document that holds a Crew bar and a Forum is saved and opened
- **THEN** the document of the new window holds the same shapes and the same fields as before, and no field says that a kind is a Crew or a Forum

### Requirement: A definition says whether the text of a kind offers a vertical alignment

The system SHALL say, in the definition of each kind that carries text, whether the vertical alignment of that text can be chosen and what its default is, as an optional part of the text specification of the kind (see "Every kind has one definition in the table"): absent means that the kind offers no choice, present holds the default among **top**, **middle** and **bottom**. The Base, the Turf (the old kind included), the Crew and the Forum kinds SHALL say **top**; the free shapes with inside labels SHALL say **middle**; Start, the Post-it, the free text and the name of an avatar SHALL say nothing. The rules that read the choice — the command, the toolbar control, the placement of the text, the export — SHALL read this part of the definition and never the key of a kind, so that a new kind offers the choice by adding that part to its row and by no other change. A kind that carries no text SHALL say nothing. The definition SHALL be data only: it SHALL hold no placement rule, which lives with the text box.

#### Scenario: The label kinds opt in with top
- **WHEN** the definitions of the four Base types, the four Turf types and the old Turf kind, the seven Crew types and the ten Forum types are read
- **THEN** each text specification says that the vertical alignment can be chosen and that its default is top

#### Scenario: The kinds whose height follows their text do not opt in
- **WHEN** the definitions of the Post-it, the free text and the four avatar kinds are read
- **THEN** none of their text specifications says that the vertical alignment can be chosen

#### Scenario: A kind opts in by its row alone
- **WHEN** a test table holds a new kind that carries text and says in its row that it offers the vertical alignment with the default middle
- **THEN** the command accepts the three values for a shape of that kind, the text toolbar of the shape shows the group, and the shape with no choice is drawn with the middle default, with no other change in the code

#### Scenario: A kind that carries no text offers none
- **WHEN** the definitions of the stars, the lifecycle badge, the image, the card and the legend are read
- **THEN** none of them offers a vertical alignment

#### Scenario: The free shapes opt in with middle
- **WHEN** the definitions of the oval, the rectangle, the diamond and the triangle are read
- **THEN** each text specification says that the vertical alignment can be chosen and that its default is middle

### Requirement: Every kind has one definition in the table

The system SHALL describe each kind of shape by one definition holding whether it is a container, whether it can be contained and how it is hit, its geometric primitive, its layer rank, the layer rank its kind had before the free stack of `stacking-order` (read only to open a document written before it), its default size, its style, the key of its name, whether the palette shows it, whether it carries text (and then how the text is fitted, where it sits relative to the shape, inside it, under it or on the line of a connector (see "The label of a connector sits on its line" in `connectors`), whether it is rich or plain, whether its formatting toolbar is the short toolbar of a label (see "The label of a connector has a short formatting toolbar" in `rich-text`), and whether it has a second layout: an auto mode with a fixed font whose height follows the wrapped text, and the range of fitted font sizes that a shape of the kind may enter instead), whether it has a pictogram (and then which one, how large and where it is anchored), whether it is an avatar (and then its default face, its default role and the look of its discs), whether it casts the shadow of every element (see `shape-shadows`; the shadow does not depend on a fill), whether it can be turned (see `rotation`), whether it can be resized (and then its minimum size), whether its kind is drawn as a marker under a threshold (and then that threshold, the size the toolbar gives it and the text of its name below, see `base-marker`), whether its box keeps a ratio when it is resized (a square for the stars and the lifecycle badge, two to one for the teaming options, and then its minimum size, see `investment-stars`, `lifecycle-badges` and `teaming-options`), whether the shapes of its kind carry a number that the shape stores (see `lifecycle-badges`), and whether it takes part in the footprint of a Base, whether the shapes of its kind are listed in the legend and under which heading of it (see `legend`), and whether its size is automatic, that is derived by the editor from the document and not set by hand (see `legend`), and whether the shapes of its kind show a picture stored as an asset of the document (see `image-import`) and then keep the ratio their box has when a resize begins, whatever it is, or a ratio that the kind fixes (see `shape-resize`), and whether a banner strip is drawn under that picture (see `unfix-cards`), and whether the kind is placed with a cascade that skips the places already taken or in a grid (see `unfix-cards`), and whether the shapes of its kind are drawn by a drag of their tool and then the proportion, width over height, that Shift forces on them while they are drawn and on a corner of a resize, and whether they take a corner radius and then its default (see `shapes`), and whether the default text area of its kind is given as shares of its box rather than as fixed distances (see `shapes`), and whether a connector may be attached to the shapes of its kind (**connectable**, see `connectors`), and whether the shapes of its kind are frames (see `frames`), and then their default height, their minimum width and the size of the band of their line that a press hits, their width over height being the frame ratio of the document and not a ratio of the table, and they being drawn by a drag with that ratio and drawn in no export. The style of a free shape — its stroke color, its fill color, its stroke width in document units, its dash style and its corner radius — SHALL have its defaults in the definition of its kind (black `#000000`, white `#ffffff` or black `#000000` for the Start disc, the medium thickness 3, solid, and the corner radius 4 for the rectangle and Subprocess) and SHALL be held by the shape only when it differs (see `shapes`); whether a free shape has no fill is a field of the shape, off by default, and not a part of the definition. A kind SHALL be a container when the shapes drawn inside it, in front of it, are contained by it: the four Bases, the four Turf types and the old Turf kind, the seven Crews and the ten Forums are, and every other kind is not, the four Investment Horizon stars, the lifecycle badge, the four teaming options, the image, the free shapes, the connector and the frame included. A kind SHALL be able to be contained when a parent may be given to it: every kind can, except the Post-it and the legend, which stay annotation layers that follow nobody, and the connector, which follows the shapes its ends are attached to and no container (see `connectors`), and the frame, which marks a slide and follows nobody (see `frames`). A kind SHALL be hit inside its closed outline when it is a Base, on its line when it is the connector (see "A connector is selected by its line or by both of its ends" in `board-interaction`), on the band of its line and on its name when it is the frame (see "A frame is selected by its border and its name" in `frames`), and on its whole surface otherwise. Containing and being contained SHALL be independent: a Crew contains the avatars and the text drawn on it and is itself contained by the Base or the Turf drawn under it. The system SHALL hit-test, draw, layer, edit and constrain shapes from their definition and from their mode (see `base-marker`) and not from the name of the kind, so that adding a kind requires a new definition and no change to the rules of interaction, whether the new kind contains, is contained, both or neither. The table SHALL hold 53 kinds: the four Base types, the ten Forums, the four Turf types and the old Turf kind, the seven Crews, the four avatar kinds and the old Smiling avatar kind, kept so that a file written before the Robot avatar still opens (see `avatars`), the Post-it, the free text, the four Investment Horizon stars (see `investment-stars`), the lifecycle badge (see `lifecycle-badges`) the four teaming options (see `teaming-options`), the legend (see `legend`), the image (see `image-import`), the card (see `unfix-cards`), the free shapes, the oval, the rectangle, the diamond, the triangle, Start and Subprocess (see `shapes`), the connector (see `connectors`) and the frame (see `frames`). A definition SHALL say whether the palette shows its kind; 35 kinds SHALL be shown, the frame among them, and the three other Base types, the three other Turf types, the old Turf kind, the old Smiling avatar kind, the legend, the image, the card and the connector SHALL be defined but hidden (the legend is inserted by a button of the Facilitation tools group and not by a tile, see `legend`, an image is created by the Import image button of the Facilitation tools group and by a drop, see `image-import`, and a card is created from the cards dialog, which the Cards button of the Facilitation tools group opens, see `unfix-cards`, and a connector comes from a document, a file or the clipboard, see `connectors`), so that every kind that a file or a toolbar names has a definition and a drawing. The palette SHALL list the kinds it shows in the order of the groups of `icon-toolbar`; of the four stars it SHALL show only the Maintenance star, the three others being reached from the toolbar of a selected star, and it SHALL show the lifecycle badge once, whatever its number, since the number is changed from the toolbar of a selected badge, and of the four teaming options only the Steady Team, the three others being reached from the toolbar of a selected team stamp. Only the kinds that a symbol of the diagram stands for are listed in the legend: the four Base types, the four Turf types and the old Turf kind, the seven Crews, the ten Forums, the four stars, the lifecycle badge and the four teaming options state a heading of it, and the avatars, the Post-it, the free text, the image, the card, the free shapes, the connector, the frame and the legend itself state none. Every one of the 53 kinds but the connector and the frame SHALL cast the shadow, with no condition on a fill, so that a kind that a later change adds casts it unless its row says otherwise; the rows of the connector and the frame say that they cast none (see `shape-shadows`). Only the Post-it, the free text, the image, the card and the free shapes SHALL be turned. Only the legend SHALL have an automatic size; the box of a connector is the box of its route, kept by the editor (see `connectors`), and is no size of the table. Only the four Base types SHALL state a marker, so that no other kind changes its drawing or its size when it is made small. The free shapes SHALL be drawn by a drag and SHALL state the proportion Shift forces. Start SHALL state a fixed drawing and resize proportion of 1 and a below-shape text area. Free shapes with inside labels SHALL state their default text area in their definition. The rectangle and Subprocess SHALL take a corner radius with the default 4; the frame is drawn by a drag too, always with the ratio of the document, which its frame part says and no proportion of the table. A kind SHALL belong to the free stack of `stacking-order` when its layer rank is the rank of the free stack, 100: the Post-it, the free text, the image, the card, the legend, the free shapes and the connector do. The frame SHALL have the rank 10, lower than every other kind, so that it is drawn behind them all, and is neither a free element nor an unFIX element (see `stacking-order`); every other kind is an unFIX element whose rank is 20 to 80. The rank a kind had before the free stack SHALL be its own rank for every unFIX kind and for the Post-it and the legend, 90 for the image and the card, and 110 for the free text, which are the ranks a document written before `stacking-order` was ordered by, and 100 for the free shapes and the connector, and 10 for the frame, which no such document holds. The four Base types, the four Turf types and the old Turf kind, the seven Crews, the ten Forums, the free shapes, the image, the Post-it, the free text and the card SHALL be connectable, and the avatars (the old Smiling avatar kind included), the four stars, the lifecycle badge, the four teaming options, the legend, the connector and the frame SHALL NOT be; the rules that attach an end read this part of the row and never the key of a kind (see `connectors`). The system SHALL decide whether a shape may be reordered from the rank of its definition and from its mode (a Base drawn as a marker keeps the rank of the avatars, see `base-marker`), never from the name of its kind.

#### Scenario: The table holds the shown and the hidden kinds
- **WHEN** the board is opened
- **THEN** the definitions hold 53 kinds, 35 of them shown in the palette and 18 hidden

#### Scenario: The palette lists the defined kinds
- **WHEN** the board is opened
- **THEN** the palette shows one tile for the Strongly Aligned Base, one Team of Teams Turf, ten Forums, the seven Crews, the Post-it, the free text, the frame, the four avatar kinds, the Maintenance star, the lifecycle badge, the Steady Team, the oval, the rectangle, the diamond, the triangle, Start and Subprocess, in the order of the groups of `icon-toolbar`, 35 in all, and no tile for the legend, the image, the card or the connector

#### Scenario: A hidden kind keeps its definition
- **WHEN** a document holds a Fully Integrated Base and a shape of the old `turf` kind
- **THEN** both shapes are drawn from their definitions, and the palette holds no tile for either kind

#### Scenario: A free shape is hit on its whole surface
- **WHEN** the user clicks the middle of a Post-it, which is a free kind, away from its edge
- **THEN** the Post-it becomes the only selected shape

#### Scenario: A Turf is hit on its whole surface
- **WHEN** the user clicks the middle of a Turf, away from its edge
- **THEN** the Turf becomes the only selected shape

#### Scenario: A container is hit inside its outline
- **WHEN** the user clicks the middle of the ellipse of a Base, away from its members
- **THEN** the Base becomes the only selected shape

#### Scenario: A Turf contains the shapes drawn inside it
- **WHEN** a Turf holds a Crew bar and the user drags the Turf
- **THEN** the Crew bar moves with the Turf

#### Scenario: A free shape carries no members and has no footprint
- **WHEN** the user drags a Post-it, which contains nothing, across a Base
- **THEN** the Post-it follows the pointer without stopping, and the Base does not move

#### Scenario: A free shape moves alone
- **WHEN** a Post-it lies over a Base that has members and the user drags the Post-it
- **THEN** only the Post-it moves

#### Scenario: A contained shape moves without its container
- **WHEN** a Turf holds a Crew bar and the user drags the Crew bar
- **THEN** only the Crew bar moves, and the Turf stays in place

#### Scenario: The Post-it is the only kind that can have no parent
- **WHEN** the user creates a Post-it with its center inside a Crew that lies inside a Base
- **THEN** the Post-it has no parent

#### Scenario: Only the kinds that carry text open for editing
- **WHEN** the user double clicks, in turn, the outline of a Base, a Turf, a Crew, a Forum, an avatar, a post-it and a free text
- **THEN** each of them opens for editing, since every kind of the table now carries text

#### Scenario: A new kind needs no new rule
- **WHEN** the user creates a Capability Crew inside a Base, selects it, and drags it
- **THEN** it is selected and moved like a Value Stream Crew, and it moves with the Base

#### Scenario: A Turf type is a row like the old Turf
- **WHEN** the user creates a House Turf inside a Base, selects it, and drags it
- **THEN** it is selected and moved like the old Turf, and it moves with the Base

#### Scenario: The avatar is a new kind with no new rule
- **WHEN** the user creates an avatar inside a Base, selects it, and drags it
- **THEN** it is selected and moved like a Crew, and it moves with the Base

#### Scenario: Each avatar kind is a row like the first
- **WHEN** the user creates the avatar of each of the four avatar kinds inside a Base, selects each in turn and drags it
- **THEN** each is selected and moved like the first, and each moves with the Base

#### Scenario: The free text follows the two layout modes of its definition
- **WHEN** the user creates a free text and types a word, then drags its bottom handle
- **THEN** the first drawing uses the fixed font size of 16 with the height of the wrapped text, and the second uses a fitted font size between 8 and 72, as the definition of the kind says

#### Scenario: Only a kind whose definition says so draws a marker
- **WHEN** the user shrinks a Base, a Turf, a Crew, a Forum, an avatar, a Post-it, a free text and a star under 96 on both sides
- **THEN** the Base alone is drawn as a marker, and the seven other shapes keep the drawing of their kind

#### Scenario: A star is a contained shape that contains nothing and is hit on its whole surface
- **WHEN** the user creates a Base, a Crew bar inside it and a star on the Crew bar, drags the star and then drags the Crew bar
- **THEN** the star moves alone when it is dragged and with the Crew bar when the Crew bar is dragged, and nothing dropped on the star becomes its member

#### Scenario: A star is the only kind whose box stays square
- **WHEN** the user resizes, in turn, a Crew bar, a Post-it and a star with the same corner handle drag
- **THEN** the Crew bar and the Post-it take the box asked and the star stays a square

#### Scenario: A lifecycle badge is a contained shape that contains nothing and is hit on its whole surface
- **WHEN** the user creates a Base, a Crew bar inside it and a lifecycle badge on the Crew bar, drags the badge and then drags the Crew bar
- **THEN** the badge moves alone when it is dragged and with the Crew bar when the Crew bar is dragged, and nothing dropped on the badge becomes its member

#### Scenario: A lifecycle badge keeps its box square like a star
- **WHEN** the user resizes a lifecycle badge with a corner handle drag
- **THEN** the badge stays a square, as a star does

#### Scenario: Only the lifecycle badge carries a number
- **WHEN** the user creates a lifecycle badge and a Maintenance star, saves the document and reads `document.json`
- **THEN** the badge holds a number and the star holds none

#### Scenario: A teaming option is a contained shape that contains nothing and is hit on its whole surface
- **WHEN** the user creates a Base, a Crew bar inside it and a Steady Team on the Crew bar, drags the stamp and then drags the Crew bar
- **THEN** the stamp moves alone when it is dragged and with the Crew bar when the Crew bar is dragged, and nothing dropped on the stamp becomes its member

#### Scenario: A teaming option keeps its box at two to one
- **WHEN** the user resizes a Steady Team with a corner handle drag
- **THEN** the stamp stays twice as wide as high, and it is not made a square as a star is

#### Scenario: The legend is the other kind that has no parent
- **WHEN** the user creates a Crew inside a Base and presses the Legend button with the center of the view on that Crew
- **THEN** the legend has no parent, as the Post-it has none

#### Scenario: Only the legend has an automatic size
- **WHEN** the board is opened
- **THEN** the definition of the legend says that its size is automatic and no other of the 53 definitions says so

#### Scenario: The legend lists the kinds that stand for a symbol
- **WHEN** the board is opened
- **THEN** the definitions of the Bases, the Turf types, the Crews, the Forums, the stars, the lifecycle badge and the teaming options state a heading of the legend, and those of the avatars, the Post-it, the free text, the image, the card, the free shapes, the connector, the frame and the legend itself state none

#### Scenario: The image is the only kind that shows an asset
- **WHEN** the board is opened
- **THEN** the definition of the image says that it shows a picture stored as an asset (the card is the only other kind whose definition says so), the image says that its box keeps the ratio it has when a resize begins, the card says that its box keeps the fixed ratio of 200 to 214 and that a banner strip is drawn under its picture, and no other of the 53 definitions says any of this

#### Scenario: The image is a contained shape that contains nothing and is hit on its whole surface
- **WHEN** the user creates a Base, a Crew bar inside it, imports an image whose center lies on the Crew bar, drags the image and then drags the Crew bar
- **THEN** the image moves alone when it is dragged and with the Crew bar when the Crew bar is dragged, and nothing dropped on the image becomes its member

#### Scenario: The image has no text, casts the shadow and rotates
- **WHEN** the user selects an imported image
- **THEN** the shape opens no text edit session on a double click, is drawn with the shadow of every element while the shadows switch is on, and shows a rotation handle

#### Scenario: The image is painted on top of the free stack and above the avatars
- **WHEN** the user imports an image on a board that holds a Post-it, an avatar and a Crew bar
- **THEN** the image is after the Crew bar, the avatar and the Post-it in the paint order

#### Scenario: The image is painted below the Post-it and above the avatars
- **WHEN** the user imports an image on a board that holds a Post-it, an avatar and a Crew bar, and sends the image to the back with `[`
- **THEN** the image is after the Crew bar and the avatar in the paint order and before the Post-it, since sending a free element to the back never takes it below an unFIX element

#### Scenario: The definitions hold the rank of the free stack and the former ranks
- **WHEN** the board is opened
- **THEN** the definitions of the Post-it, the free text, the image, the card, the legend, the free shapes and the connector hold the rank 100, their former ranks are 100, 110, 90, 90, 100, 100 for each free shape and 100 for the connector, the frame holds the rank 10, the lowest of the table, with the former rank 10, and every other definition holds a rank from 20 to 80 with a former rank equal to it

#### Scenario: The card is a contained shape that contains nothing and is hit on its whole surface
- **WHEN** the user creates a Base, a Crew bar inside it, adds a card whose center lies on the Crew bar, drags the card and then drags the Crew bar
- **THEN** the card moves alone when it is dragged and with the Crew bar when the Crew bar is dragged, and nothing dropped on the card becomes its member

#### Scenario: The card has no text, casts the shadow and rotates
- **WHEN** the user selects a card
- **THEN** the shape opens no text edit session on a double click, is drawn with the shadow of every element while the shadows switch is on, and shows a rotation handle

#### Scenario: Every definition but the connector and the frame casts the shadow
- **WHEN** the board is opened
- **THEN** each of the 53 definitions but the connector and the frame says that its kind casts the shadow, the connector and the frame say that they cast none, and none of them makes the shadow depend on a fill

#### Scenario: Only the Post-it, the free text, the image, the card and the free shapes rotate
- **WHEN** the board is opened
- **THEN** the definitions of the Post-it, the free text, the image, the card and the free shapes say that their kind can be turned, and no other of the 53 definitions says so, the connector included

#### Scenario: The four free shapes are drawn by a drag with their proportion
- **WHEN** the board is opened
- **THEN** the definitions of the oval, the rectangle, the diamond, Start and Subprocess say that their kind is drawn by a drag with the proportion 1, the triangle with the proportion 2 / √3, only the rectangle and Subprocess say that they take a corner radius, with the default 4, and no other of the 53 definitions says any of this, the frame stating no proportion of its own

#### Scenario: A free shape is a contained free element that contains nothing
- **WHEN** the board is opened
- **THEN** the definitions of the free shapes say that their kind can be contained, contains nothing, is hit on its painted figure, takes no part in the footprint of a Base, states no heading of the legend and has the rank 100 of the free stack

#### Scenario: A free shape keeps its default style in its definition
- **WHEN** the board is opened
- **THEN** the definitions of the free shapes give the stroke `#000000`, the fill `#ffffff` or `#000000` for Start, the stroke width 3 in document units and no dash pattern. The rectangle and Subprocess give the corner radius 4. The oval, the diamond, the triangle and Start give no corner radius

#### Scenario: The connector is a free element hit on its line that is never contained
- **WHEN** the board is opened
- **THEN** the definition of the connector says that its kind cannot be contained, contains nothing, is hit on its line, takes no part in the footprint of a Base, states no heading of the legend, casts no shadow, cannot be turned, carries a text placed on its line with a fixed font, the short toolbar and no vertical alignment, has no resize part, is not shown in the palette, is not connectable and has the rank 100 of the free stack

#### Scenario: The connectable kinds are the elements and not the markers
- **WHEN** the board is opened
- **THEN** the definitions of the four Base types, the four Turf types and the old Turf kind, the seven Crews, the ten Forums, the free shapes, the image, the Post-it, the free text and the card say that they are connectable, and the definitions of the five avatar kinds, the four stars, the lifecycle badge, the four teaming options, the legend, the connector and the frame say that they are not

#### Scenario: The frame is a marker hit on its line that is never contained
- **WHEN** the board is opened
- **THEN** the definition of the frame says that its kind cannot be contained, contains nothing, is hit on the band of its line and on its name, takes no part in the footprint of a Base, states no heading of the legend, casts no shadow, cannot be turned, is not connectable, is shown in the palette, has the rank 10, is resizable from 160 units wide, and takes its ratio from the document

### Requirement: A definition names the text size family of its kind

The definition of a kind SHALL name the **text size family** of its text (see "The document gives a text size to each family of elements" in `text-style`), one of eleven: avatar names, Base marker names, Base and Turf titles, Crew titles, Forum titles, Post-its, free texts, free shapes, connector labels, frame names and legend. The four Base types, the four Turf types and the old Turf kind SHALL name the Base and Turf titles; the seven Crews, the Capability Crew included, the Crew titles; the ten Forums the Forum titles; the four avatar kinds and the old Smiling avatar kind the avatar names; the Post-it the Post-its; the free text the free texts; the oval, the rectangle, the diamond, the triangle, Start and Subprocess the free shapes; the connector the connector labels; the frame the frame names; and the legend the legend. The marker part of the four Base types SHALL name the Base marker names, the family of the name drawn below the ring of a marker (see `base-marker`). Every kind that carries text, the frame and the legend SHALL name a family, and no other kind SHALL name one: the four Investment Horizon stars, the lifecycle badge, the four teaming options, the image and the card name none, so that 42 of the 53 kinds name a family. The system SHALL find the family of an element from the definition of its kind and from its mode, never from the name of its kind, so that a new kind that carries text is one new row with its family and needs no change to the rules.

#### Scenario: Every kind with text has a family
- **WHEN** the board is opened and the definitions are read
- **THEN** every kind whose definition carries text, the frame and the legend name a family, the other kinds name none, 42 kinds name one, and every Base type names the Base marker names for its marker

#### Scenario: The Capability Crew is a Crew title
- **WHEN** the definitions are read
- **THEN** the Capability Crew and the Governance Crew name the Crew titles, and the Regional Forum names the Forum titles
