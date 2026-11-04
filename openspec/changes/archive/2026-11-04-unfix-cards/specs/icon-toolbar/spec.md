# Spec Delta

## MODIFIED Requirements

### Requirement: The palette is a side panel of tiles grouped by family

The system SHALL show the palette as a panel along the left edge of the board, below the top bar, with one tile per kind that the palette shows (28 shape tiles) and, as the norm says for the kit, no text on it, and with two buttons after them in the Notes group, one that inserts the legend and one that opens the cards dialog. The shape tiles SHALL be grouped in this order, with a visible separation between the groups: **Base and Turf** (one Base tile, which creates a Strongly Aligned Base, then one Turf tile, which creates a Team of Teams Turf), **Forums** (ten), **Crews** (seven), **Notes** (two tiles, the Post-it then the Text, and then the Legend button and the Cards button, in that order, which are commands and not tiles, see `legend` and `unfix-cards`), **Avatars** (four) and **Annotations** (three: the Maintenance star, see `investment-stars`, then the lifecycle badge, see `lifecycle-badges`, then the Steady Team, see `teaming-options`). The palette SHALL hold these six groups and no other control than the Legend button and the Cards button of the Notes group: the laser pointer is a page mode and has no tile (see "The cluster holds the laser toggle" in `zoom-controls`). Within a group the tiles SHALL follow the order of the layer ranks of the definitions, then the order of the table. The shape tiles SHALL be laid out on two columns, and the Legend button SHALL sit in the same grid, right after the Text tile, and the Cards button right after the Legend button, each with the same size as a tile. The panel SHALL start below the whole top bar — below the wrapped Display group too — SHALL scroll vertically when the window is too short to show it all, and SHALL NOT cover the formatting toolbar of a text. Pressing a shape tile SHALL arm the creation tool of its kind and mark the tile as pressed, with the same rules as before (one tool at a time, a click creates, Escape disarms, a pressed tile disarms: see `shape-lifecycle`). The three other Base types, the three other Turf types and the old `turf` kind SHALL NOT have a tile: they are reached from the toolbar of their shape (see `base-toolbar` and `shape-toolbar`).

#### Scenario: The palette lists every kind in groups
- **WHEN** the board is opened
- **THEN** the palette shows 28 shape tiles, in the order Base and Turf (one Base then one Turf), Forum (10), Crew (7), Note (2: the Post-it then the Text), Avatar (4) and Annotation (3: the Maintenance star, then the lifecycle badge, then the Steady Team), and no other tile, the Legend button right after the Text tile and the Cards button right after the Legend button

#### Scenario: The palette shows the five groups in order
- **WHEN** the board is opened
- **THEN** the panel holds six groups, named Base and Turf, Forums, Crews, Notes, Avatars and Annotations, in that order, each separated from the next, and no group follows them

#### Scenario: The palette holds no laser pointer tile
- **WHEN** the board is opened
- **THEN** the palette holds the 28 shape tiles, the Legend button and the Cards button and nothing else, and no control of the palette turns the laser pointer mode on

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
- **THEN** the Annotations group is the last group of the palette, after the Avatars group, it holds three tiles, the first named after the Maintenance star, the second after the lifecycle badge and the third after the Steady Team

#### Scenario: The Annotations tile arms the star tool
- **WHEN** the user presses the Annotations tile
- **THEN** that tile is pressed and no other tile is pressed

#### Scenario: The lifecycle badge tile arms the badge tool
- **WHEN** the user presses the second tile of the Annotations group
- **THEN** that tile is pressed and no other tile is pressed

#### Scenario: The Steady Team tile arms the team tool
- **WHEN** the user presses the third tile of the Annotations group
- **THEN** that tile is pressed and no other tile is pressed
