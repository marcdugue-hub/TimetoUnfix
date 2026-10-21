# Spec Delta

## MODIFIED Requirements

### Requirement: The palette is a side panel of tiles grouped by family

The system SHALL show the palette as a panel along the left edge of the board, below the toolbar, with one tile per defined kind and, as the norm says for the kit, no text on it. The tiles SHALL be grouped by family in this order, with a visible separation between families: Base (four tiles), Forum (ten), Turf (one), Crew (seven), Avatar (one), Post-it (one). Within a family the tiles SHALL follow the order of the layer ranks of the definitions, then the order of the table. The tiles SHALL be laid out on two columns. The panel SHALL scroll vertically when the window is too short to show it all, and SHALL NOT cover the formatting toolbar of a text. Pressing a tile SHALL arm the creation tool of its kind and mark the tile as pressed, with the same rules as before (one tool at a time, a click creates, Escape disarms: see `shape-lifecycle`).

#### Scenario: The palette lists every kind in groups
- **WHEN** the board is opened
- **THEN** the palette shows 24 tiles, in the order Base (4), Forum (10), Turf (1), Crew (7), Avatar (1), Post-it (1)

#### Scenario: The palette sits on the left, below the toolbar
- **WHEN** the board is opened
- **THEN** the palette lies along the left edge of the board and does not overlap the toolbar

#### Scenario: The palette uses two columns
- **WHEN** the board is opened
- **THEN** the tiles of the palette lie on two columns

#### Scenario: The palette scrolls in a short window
- **WHEN** the window is 400 pixels high
- **THEN** every tile can be reached by scrolling the palette, and the toolbar stays in place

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
- **WHEN** the user presses the avatar tile
- **THEN** that tile is pressed and no other tile is pressed

## ADDED Requirements

### Requirement: The avatar tile shows the default smiley

The system SHALL draw the avatar tile as a small Member avatar: a white disc with the default smiley ("grinning-face") on it, with no text, like the other tiles that show a small version of their shape. The tile SHALL be named "Avatar" in French and in English, and the family SHALL be named "Avatars" in both.

#### Scenario: The avatar tile shows the default face
- **WHEN** the board is opened
- **THEN** the avatar tile shows a white disc with the "grinning-face" smiley

#### Scenario: The avatar tile has a name
- **WHEN** the board is opened in French and then in English
- **THEN** the avatar tile is named "Avatar" in both
