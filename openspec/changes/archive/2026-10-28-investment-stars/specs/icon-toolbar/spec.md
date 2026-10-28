# Spec Delta

## MODIFIED Requirements

### Requirement: The palette is a side panel of tiles grouped by family

The system SHALL show the palette as a panel along the left edge of the board, below the top bar, with one tile per kind that the palette shows (26 shape tiles) and, as the norm says for the kit, no text on it. The shape tiles SHALL be grouped in this order, with a visible separation between the groups: **Base and Turf** (one Base tile, which creates a Strongly Aligned Base, then one Turf tile, which creates a Team of Teams Turf), **Forums** (ten), **Crews** (seven), **Notes** (two: the Post-it, then the Text), **Avatars** (four) and **Annotations** (one: the Maintenance star, see `investment-stars`). The palette SHALL hold these six groups and no other control: the laser pointer is a page mode and has no tile (see "The cluster holds the laser toggle" in `zoom-controls`). Within a group the tiles SHALL follow the order of the layer ranks of the definitions, then the order of the table. The shape tiles SHALL be laid out on two columns. The panel SHALL start below the whole top bar — below the wrapped Display group too — SHALL scroll vertically when the window is too short to show it all, and SHALL NOT cover the formatting toolbar of a text. Pressing a shape tile SHALL arm the creation tool of its kind and mark the tile as pressed, with the same rules as before (one tool at a time, a click creates, Escape disarms, a pressed tile disarms: see `shape-lifecycle`). The three other Base types, the three other Turf types and the old `turf` kind SHALL NOT have a tile: they are reached from the toolbar of their shape (see `base-toolbar` and `shape-toolbar`).

#### Scenario: The palette lists every kind in groups
- **WHEN** the board is opened
- **THEN** the palette shows 26 shape tiles, in the order Base and Turf (one Base then one Turf), Forum (10), Crew (7), Note (2: the Post-it then the Text), Avatar (4) and Annotation (1: the Maintenance star), and no other tile

#### Scenario: The palette shows the five groups in order
- **WHEN** the board is opened
- **THEN** the panel holds six groups, named Base and Turf, Forums, Crews, Notes, Avatars and Annotations, in that order, each separated from the next, and no group follows them

#### Scenario: The palette holds no laser pointer tile
- **WHEN** the board is opened
- **THEN** the palette holds the 26 shape tiles and nothing else, and no control of the palette turns the laser pointer mode on

#### Scenario: The Base tile creates a Strongly Aligned Base
- **WHEN** the user presses the Base tile and clicks the empty canvas
- **THEN** exactly one Strongly Aligned Base is created and no tile is pressed

#### Scenario: The palette sits on the left, below the toolbar
- **WHEN** the board is opened
- **THEN** the palette lies along the left edge of the board, below both groups of the top bar, and overlaps neither of them

#### Scenario: The palette uses two columns
- **WHEN** the board is opened
- **THEN** the shape tiles of the palette lie on two columns

#### Scenario: The palette scrolls in a short window
- **WHEN** the window is 400 pixels high
- **THEN** every tile can be reached by scrolling the palette, and the top bar stays in place

#### Scenario: Pressing a tile arms its tool
- **WHEN** the user presses the Governance Crew tile
- **THEN** that tile is pressed and no other tile is pressed

#### Scenario: A click creates the shape of the armed tile
- **WHEN** the user presses the Strongly Aligned Base tile and clicks the empty canvas
- **THEN** one Strongly Aligned Base is created and no tile is pressed

#### Scenario: Pressing another tile replaces the tool
- **WHEN** the user presses the Platform Crew tile and then the Market Forum tile
- **THEN** only the Market Forum tile is pressed

#### Scenario: Escape disarms the tile
- **WHEN** the user presses a tile and then Escape
- **THEN** no tile is pressed and nothing is created

#### Scenario: A tile leaves the edit mode
- **WHEN** a post-it is open for editing with the text "Plan" and the user presses the Turf tile
- **THEN** the edit mode is closed, the text is kept and the Turf tool is armed

#### Scenario: The avatar tile arms the avatar tool
- **WHEN** the user presses the Lead avatar tile
- **THEN** that tile is pressed and no other tile is pressed

#### Scenario: The Annotations group closes the palette
- **WHEN** the board is opened
- **THEN** the Annotations group is the last group of the palette, after the Avatars group, it holds one tile, and that tile is named after the Maintenance star

#### Scenario: The Annotations tile arms the star tool
- **WHEN** the user presses the Annotations tile
- **THEN** that tile is pressed and no other tile is pressed

### Requirement: The Text tile shows lines on a transparent square

The system SHALL draw the Text tile as the writing it creates: a few plain lines on a transparent square, in the color of the text of the free text, with no fill, no outline and no pictogram, so that it is not mistaken for the Post-it tile, which is a pale yellow square with a note pictogram. The Text tile SHALL be the last tile of the Note group, right after the Post-it tile, and its accessible name and tooltip SHALL be the name of the kind in the language of the interface (see `i18n`).

#### Scenario: The Text tile shows lines and no fill
- **WHEN** the board is opened
- **THEN** the Text tile shows plain lines on a transparent square, with no filled surface, no outline and no pictogram

#### Scenario: The Text tile follows the Post-it tile
- **WHEN** the board is opened
- **THEN** the Text tile is the tile right after the Post-it tile, in the same group, and the board shows 26 tiles

#### Scenario: The Text tile arms the creation of a free text
- **WHEN** the user presses the Text tile and clicks the empty canvas
- **THEN** one free text is created and the Text tile is no longer pressed

#### Scenario: The Text tile differs from the Post-it tile
- **WHEN** the board is opened
- **THEN** the Post-it tile is a pale yellow square with a note pictogram and the Text tile is a transparent square with lines, and the two are different drawings

### Requirement: A palette tile shows the default disc of its kind

The system SHALL draw, in the palette, the default white disc (`#ffffff`) behind the pictogram of every tile whose kind has one: the Base tile, the ten Forum tiles, the Turf tile and the seven Crew tiles. The disc of a tile SHALL be centered on the pictogram of the tile, SHALL be larger than it in the proportion that the disc of the shape has around its own pictogram (see `shape-icons`), SHALL have no outline, and SHALL be drawn above the figure of the tile and under its pictogram, so that the tile looks like a small version of its shape. A tile that draws no pictogram of its kind — each of the four avatar tiles, the Post-it, the free text and the Annotations tile, whose star pictogram is the whole of the tile (see "A tile looks like the shape it creates") — SHALL draw no disc. The disc of a tile SHALL always be white, since a tile shows the default look of its kind and carries no disc color of a document.

#### Scenario: A Crew tile shows a white disc behind its pictogram
- **WHEN** the board is opened
- **THEN** the Capability Crew tile shows a white disc centered on its pictogram and drawn over the red fill of the tile

#### Scenario: A Base tile shows a white disc behind its house
- **WHEN** the board is opened
- **THEN** the Base tile shows a white disc behind its house, where the house crosses the circle of the tile

#### Scenario: A Forum and a Turf tile show a white disc
- **WHEN** the board is opened
- **THEN** the Regional Forum tile and the Turf tile each show a white disc behind their pictogram, over the figure of the tile

#### Scenario: A tile without a pictogram shows no disc
- **WHEN** the board is opened
- **THEN** the four avatar tiles, the Post-it tile, the Text tile and the Annotations tile show no disc

### Requirement: A tile looks like the shape it creates

The system SHALL draw each tile as a small version of its kind, so that the shape is recognized without text, as the kit does with its tiles (section 2 of `unfix/15-kit-visuel-et-exemples.md`): a Base tile as a circle with the long dashes of the Strongly Aligned type and the house; a Crew tile as a rounded square in the fill of its type with a black outline and its pictogram; a Forum tile as a white rounded square with the double outline of its type and its tinted pictogram; a Turf tile as a grey square with the pictogram of the Team of Teams type; a Post-it tile as a pale yellow square; an avatar tile as the disc, the ring and the face of its kind; the Annotations tile as an open-license star pictogram (`assets/pictos/README.md`) in the colour `#c20606` of the Maintenance star, with no text and no disc. The Base tile SHALL show the outline pattern of the type it creates. The ten Forum tiles SHALL be different from one another, and the four avatar tiles SHALL be different from one another.

#### Scenario: A Crew tile has the fill of its type
- **WHEN** the board is opened
- **THEN** the Capability Crew tile shows the fill `#fa5a5a` and the Facilitation Crew tile shows `#715afa`

#### Scenario: The Base tile shows the outline of its type
- **WHEN** the board is opened
- **THEN** the Base tile has a dashed outline, with no filled surface, and its house astride the bottom of the circle

#### Scenario: The Turf tile shows the Team of Teams pictogram
- **WHEN** the board is opened
- **THEN** the Turf tile is a grey square with the pictogram of the Team of Teams type, and no other Turf type has a tile

#### Scenario: A Forum tile shows the rim of its type
- **WHEN** the board is opened
- **THEN** the Regional Forum tile is white with a rim `#c3fdbb`

#### Scenario: The Forum tiles differ
- **WHEN** the board is opened
- **THEN** the ten Forum tiles are ten different drawings

#### Scenario: The four avatar tiles differ
- **WHEN** the board is opened
- **THEN** the four avatar tiles are four different drawings

#### Scenario: The Annotations tile shows a red star
- **WHEN** the board is opened
- **THEN** the Annotations tile shows a star pictogram in `#c20606`, with no visible text and no disc
