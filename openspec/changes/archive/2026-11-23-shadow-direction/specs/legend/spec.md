## ADDED Requirements

### Requirement: The legend draws its rows with the figures of the shapes

The system SHALL draw the legend as one column: a header with the name of the legend, then one line per row, or the line of the empty legend. The legend SHALL be drawn on a white card with a thin grey border (an editor choice, `unfix/` does not define the legend), with the header in the font and the text colour of the interface and the names left aligned after the miniatures. The miniature of a row SHALL be drawn by the same figure code as the shape it stands for, at a small scale, in a cell of 24 by 24 document units, with the ratio of its kind kept and centred in the cell, so that the legend never shows a symbol drawn differently from the board: every Crew type, whatever its orientation, as the same square with rounded corners filled with the color of its type and drawn with the thick black outline (V2 and V3 in `unfix/02-lire-le-schema.md`, so that only the color tells the Crew types apart and the orientation of the Crew on the board is not repeated in the legend), a Forum as a white card with its double outline whose colored rim is wide enough to read at the size of the legend (a band of at least 3 screen pixels beyond the black line, for each of the Forum types), the Forum on the board being drawn as before, a Turf in grey, a Base as the outline of its type with the pattern of its type, a star with its colour and its letter, a stage as the disc of its colour with its number and its icon, a Teaming Option as its circle, its dots and its arrows, the Lead row as the light grey disc `#d8d8d8` with its double ring and no face, and the Base marker row as a marker (a ring with a house inside) with no name below. A miniature SHALL hold no text of its own except the letter of a star and the number of a stage. A name wider than its field SHALL be cut at the edge of the legend and SHALL NOT widen it. The legend SHALL cast the shadow of every element under its card (see `shape-shadows`), and its miniatures and its names SHALL cast none of their own; it SHALL show no pictogram of its own and no disc, and SHALL show the selection outline of any shape when it is selected.

#### Scenario: A Crew miniature is the Crew drawing
- **WHEN** a document holds a Governance Crew and a legend
- **THEN** the miniature of its row is a rounded square filled with `#5abdfa` and outlined in black

#### Scenario: Every Crew type has the same rounded square
- **WHEN** a document holds one Crew of each of the seven types, drawn in their own orientation (horizontal bars, vertical bars and a Capability block), and a legend
- **THEN** the legend shows seven Crew rows whose miniatures are all squares with rounded corners of the same size and the same corner radius, each filled with the color of its type (`#fad45a`, `#5abdfa`, `#5afa84`, `#715afa`, `#fa5ad0`, `#e7fa5a`, `#fa5a5a`) and outlined in black, so that the seven miniatures differ by their fill only

#### Scenario: The Crew rows keep their names, their order and their count
- **WHEN** the same document is shown in French
- **THEN** the seven Crew rows are in the order of the table of definitions, each named in French, and the legend is as high as before (56 document units plus 28 for each row)

#### Scenario: A Forum miniature keeps its shape and shows a wide rim
- **WHEN** a document holds a Regional, a Functional, a Market and a Technological Forum and a legend
- **THEN** each of the four Forum miniatures is a white card with a black outline, and its colored rim (`#c3fdbb`, `#fdedbb`, `#bbe4fd` and `#fdbbec`) shows a band of at least 3 screen pixels beyond the black line

#### Scenario: The Forum on the board keeps its rim
- **WHEN** a document holds a Market Forum and a legend
- **THEN** the rim of the Forum on the board is not wider than before, and is narrower than the rim of its miniature in the legend

#### Scenario: A Base miniature carries the pattern of its type
- **WHEN** a document holds a Strongly Aligned Base and a Fully Segregated Base drawn as Bases and a legend
- **THEN** the miniature of the first row has long dashes and the miniature of the second has dots

#### Scenario: A stage miniature is the badge
- **WHEN** a document holds a lifecycle badge numbered 4 and a legend
- **THEN** the miniature of its row is a disc filled with `#033d61` with a white 4 and a small round icon touching its edge

#### Scenario: A star miniature is the star
- **WHEN** a document holds an Improvement star and a legend
- **THEN** the miniature of its row is an 8-point star filled with `#c29506` and outlined in black with a white letter I

#### Scenario: A Teaming Option miniature is the stamp
- **WHEN** a document holds a Dynamic Team and a legend
- **THEN** the miniature of its row is a circle with a dashed outline, four black dots and two long arrows

#### Scenario: The Lead miniature is a grey disc with a double ring
- **WHEN** a document holds a Lead avatar and a legend
- **THEN** the miniature of the row "Lead" is a disc filled with `#d8d8d8` with a double ring, and it shows no face

#### Scenario: The Base marker miniature is a marker
- **WHEN** a document holds a Base drawn as a marker and a legend
- **THEN** the miniature of the row "Base marker" is a ring with a house inside, and no name is drawn below the ring

#### Scenario: A long name is cut
- **WHEN** a document holds a Business Unit Turf and a legend in French
- **THEN** the name is drawn on one line inside the card of the legend, and the legend is not wider than before

#### Scenario: The legend casts the shadow under its card
- **WHEN** the shadows switch is on and a legend that lists a Governance Crew is on the board
- **THEN** the card of the legend is drawn with the shadow of every element, the board just under the bottom edge of the card is darker than the board color, and the miniature and the name of the row are drawn outside the shadowed card with no shadow of their own

### Requirement: The legend is exported like the other shapes

The system SHALL export the legend (see `export`) as a shape like the others, drawn by the same figure code as on the board from the rows it derives at that moment, in the language of the document, so that the exported legend never shows a symbol, a name or a count that the board does not show. The file SHALL hold the header, the line of the empty legend or one line per row, and the miniatures of the rows with the shapes, colors, patterns and letters that the legend draws (see "The legend draws its rows with the figures of the shapes"), and the legend SHALL be in the paint order of the board, in front of the shapes of a lower rank. The legend SHALL cast in the file the shadow that it casts on the board (see `shape-shadows`), under its card only, and its card SHALL be inside the box of the export with the margin and the extent of its shadow while the shadows switch is on. A legend that is selected on the board SHALL be exported without its selection outline. The export SHALL NOT recompute the rows in a second place: it SHALL take the drawing of the legend that the board holds.

#### Scenario: The exported legend lists the symbols used
- **WHEN** a document holds a Governance Crew and a Strongly Aligned Base and a legend, and the user exports an SVG
- **THEN** the file holds the header "Legend" and the rows "Governance Crew" and "Strongly Aligned Base" as text, and a miniature filled with `#5abdfa` for the first row

#### Scenario: The exported legend is in the language of the document
- **WHEN** a document whose language is French holds a Governance Crew and a legend, and the user exports an SVG
- **THEN** the file holds the header "Légende" and the row "Crew gouvernance", and no English name of the legend

#### Scenario: The exported legend casts the shadow under its card
- **WHEN** the shadows switch is on, the document holds a legend, and the user exports an SVG
- **THEN** the card of the legend in the file refers to the shadow filter of the file, and its miniatures and its names do not

#### Scenario: The legend counts in the box of the export
- **WHEN** a document holds a legend at (0, 0) of size 300 by 84 and nothing else, with the shadows switch off, and the user exports an SVG
- **THEN** the view box is -32 -32 364 148

#### Scenario: A selected legend is exported without its outline
- **WHEN** the legend is the only selected shape and the user exports an SVG
- **THEN** the file holds the legend and no selection outline

## REMOVED Requirements

### Requirement: The legend is drawn from its rows with the figures of the shapes

**Reason**: Replaced by "The legend draws its rows with the figures of the shapes" (change `shadow-direction`, issue #176): the scenario "The legend casts no shadow" kept a name that contradicts its THEN lines, and the validator refuses a renamed scenario inside a MODIFIED requirement and the same requirement name in REMOVED and ADDED.

**Migration**: The requirement text and every scenario are kept word for word; only the requirement name, the scenario name listed in the design (D6) change, and the note "(the scenario keeps its name, ...)" is removed. No behavior changes. Tests named after the old requirement are renamed after the new one.

### Requirement: The legend is part of the export

**Reason**: Replaced by "The legend is exported like the other shapes" (change `shadow-direction`, issue #176): the scenario "The exported legend has no shadow" kept a name that contradicts its THEN lines, and the validator refuses a renamed scenario inside a MODIFIED requirement and the same requirement name in REMOVED and ADDED.

**Migration**: The requirement text and every scenario are kept word for word; only the requirement name, the scenario name listed in the design (D6) change, and the note "(the scenario keeps its name, ...)" is removed. No behavior changes. Tests named after the old requirement are renamed after the new one.
