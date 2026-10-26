# Spec Delta

## REMOVED Requirements

### Requirement: The avatar tile shows the default smiley
**Reason**: The palette now offers four avatar tiles, one per face and role that the user starts from, so a requirement about one tile that always creates the same Member is no longer true. Its name and scenarios cannot be carried over.
**Migration**: The tile look and its names are stated by "The four avatar tiles show their faces and roles", which keeps the rule that a tile shows a small version of the shape it creates. "The avatar tile shows the default face" becomes "The first avatar tile shows the default face"; "The avatar tile has a name" becomes "The avatar tiles are named in both languages".

### Requirement: A tile looks like its shape
**Reason**: The palette no longer offers the four Base tiles: it offers one Base tile that creates a Strongly Aligned Base. The scenario "The Base tiles differ" has no meaning with a single Base tile, and "A Base tile shows the outline of its type" stays true but under the requirement that states the new palette. The scenarios of the old requirement cannot all be carried over under its name.
**Migration**: The requirement is replaced by "A tile looks like the shape it creates", which keeps "A Crew tile has the fill of its type", "The Base tile shows the outline of its type", "A Forum tile shows the rim of its type" and "The Forum tiles differ" under their names and adds the Turf tile "The Turf tile shows the Team of Teams pictogram" and the four avatar tiles "The four avatar tiles differ".

## MODIFIED Requirements

### Requirement: The palette is a side panel of tiles grouped by family

The system SHALL show the palette as a panel along the left edge of the board, below the toolbar, with one tile per kind that the palette shows (25 shape tiles) and, as the norm says for the kit, no text on it. The shape tiles SHALL be grouped in this order, with a visible separation between the groups: **Base and Turf** (one Base tile, which creates a Strongly Aligned Base, then one Turf tile, which creates a Team of Teams Turf), **Forums** (ten), **Crews** (seven), **Notes** (two: the Post-it, then the Text) and **Avatars** (four). After the five groups a group of its own SHALL hold the laser pointer tile, which is not a kind (see "The laser pointer tile has a group of its own"). Within a group the tiles SHALL follow the order of the layer ranks of the definitions, then the order of the table. The shape tiles SHALL be laid out on two columns. The panel SHALL scroll vertically when the window is too short to show it all, and SHALL NOT cover the formatting toolbar of a text. Pressing a shape tile SHALL arm the creation tool of its kind and mark the tile as pressed, with the same rules as before (one tool at a time, a click creates, Escape disarms, a pressed tile disarms: see `shape-lifecycle`). The three other Base types, the three other Turf types and the old `turf` kind SHALL NOT have a tile: they are reached from the toolbar of their shape (see `base-toolbar` and `shape-toolbar`).

#### Scenario: The palette lists every kind in groups
- **WHEN** the board is opened
- **THEN** the palette shows 25 shape tiles, in the order Base and Turf (one Base then one Turf), Forum (10), Crew (7), Note (2: the Post-it then the Text) and Avatar (4), and then the laser pointer tile in its own group

#### Scenario: The palette shows the five groups in order
- **WHEN** the board is opened
- **THEN** the panel holds five groups, named Base and Turf, Forums, Crews, Notes and Avatars, in that order, each separated from the next, and the laser pointer group comes after them

#### Scenario: The Base tile creates a Strongly Aligned Base
- **WHEN** the user presses the Base tile and clicks the empty canvas
- **THEN** exactly one Strongly Aligned Base is created and no tile is pressed

#### Scenario: The palette sits on the left, below the toolbar
- **WHEN** the board is opened
- **THEN** the palette lies along the left edge of the board and does not overlap the toolbar

#### Scenario: The palette uses two columns
- **WHEN** the board is opened
- **THEN** the shape tiles of the palette lie on two columns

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
- **WHEN** the user presses the Lead avatar tile
- **THEN** that tile is pressed and no other tile is pressed

### Requirement: The laser pointer tile has a group of its own

The system SHALL show the laser pointer tile in the palette in a group of its own, after the five groups of shapes, below the Avatar group that holds the four avatar tiles, in the same panel and with the same visible separation from the Avatar group as between the groups. The group SHALL hold this single tile. The tile SHALL be a toggle: it keeps a pressed state exposed to assistive technology (`aria-pressed`), and pressing it turns the mode on or off (see `laser-pointer`). Its pictogram SHALL be an open-license icon of the pointer recorded in `assets/pictos/README.md` with its set and its license, it SHALL be drawn on a tile like the other tiles and hold no word, and its accessible name and tooltip SHALL be "Laser pointer" in English and "Pointeur laser" in French. The group SHALL be named "Presentation" in English and "Présentation" in French. The tile SHALL NOT be a shape kind: it SHALL NOT come from the definitions, SHALL NOT be one of the 25 shape tiles, SHALL NOT arm a creation tool, and pressing it SHALL add nothing to the table of definitions, the document or the file. The palette SHALL keep its two columns and its scrolling, and the laser tile SHALL be reachable by scrolling in a short window like the other tiles.

#### Scenario: The laser tile closes the palette
- **WHEN** the board is opened
- **THEN** the laser tile is in the last group of the palette, below the Avatar group, and that group holds the laser tile alone

#### Scenario: The laser tile is not a shape tile
- **WHEN** the board is opened
- **THEN** the palette holds the 25 shape tiles named after their kinds and the laser tile outside them, and pressing the laser tile leaves every shape tile unpressed

#### Scenario: The laser tile is named in both languages
- **WHEN** the interface is in French and the user switches to English
- **THEN** the laser tile is named "Pointeur laser" then "Laser pointer", and its group "Présentation" then "Presentation"

#### Scenario: The laser tile shows its pressed state
- **WHEN** the user presses the laser tile
- **THEN** the tile is marked `aria-pressed="true"` and no shape tile is pressed

#### Scenario: The laser tile is reachable in a short window
- **WHEN** the window is 400 pixels high
- **THEN** the laser tile can be reached by scrolling the palette, and the toolbar stays in place

### Requirement: The Text tile shows lines on a transparent square

The system SHALL draw the Text tile as the writing it creates: a few plain lines on a transparent square, in the color of the text of the free text, with no fill, no outline and no pictogram, so that it is not mistaken for the Post-it tile, which is a pale yellow square with a note pictogram. The Text tile SHALL be the last tile of the Note group, right after the Post-it tile, and its accessible name and tooltip SHALL be the name of the kind in the language of the interface (see `i18n`).

#### Scenario: The Text tile shows lines and no fill
- **WHEN** the board is opened
- **THEN** the Text tile shows plain lines on a transparent square, with no filled surface, no outline and no pictogram

#### Scenario: The Text tile follows the Post-it tile
- **WHEN** the board is opened
- **THEN** the Text tile is the tile right after the Post-it tile, in the same group, and the board shows 25 tiles

#### Scenario: The Text tile arms the creation of a free text
- **WHEN** the user presses the Text tile and clicks the empty canvas
- **THEN** one free text is created and the Text tile is no longer pressed

#### Scenario: The Text tile differs from the Post-it tile
- **WHEN** the board is opened
- **THEN** the Post-it tile is a pale yellow square with a note pictogram and the Text tile is a transparent square with lines, and the two are different drawings

### Requirement: A palette tile shows the default disc of its kind

The system SHALL draw, in the palette, the default white disc (`#ffffff`) behind the pictogram of every tile whose kind has one: the Base tile, the ten Forum tiles, the Turf tile and the seven Crew tiles. The disc of a tile SHALL be centered on the pictogram of the tile, SHALL be larger than it in the proportion that the disc of the shape has around its own pictogram (see `shape-icons`), SHALL have no outline, and SHALL be drawn above the figure of the tile and under its pictogram, so that the tile looks like a small version of its shape. A tile that draws no pictogram — each of the four avatar tiles, the Post-it, the free text and the laser pointer — SHALL draw no disc. The disc of a tile SHALL always be white, since a tile shows the default look of its kind and carries no disc color of a document.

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
- **THEN** the four avatar tiles, the Post-it tile, the Text tile and the laser pointer tile show no disc

## ADDED Requirements

### Requirement: The four avatar tiles show their faces and roles

The system SHALL draw one tile per avatar kind, in the Avatar group, as a small version of the avatar that the tile creates. The first three tiles SHALL show a white Member disc, with no ring, and the face of their kind: "grinning-face", "slightly-smiling-face" and "smiling-face" (see `assets/avatars/smyley/flat/` and `assets/README.md`). The fourth tile SHALL show a Lead avatar: the light grey disc `#d8d8d8` with the double black ring, and the face "smiling-face-with-smiling-eyes" (P2 in `unfix/02-lire-le-schema.md`). The tiles SHALL hold no text, and the four SHALL be drawn differently from one another. Each tile SHALL have an accessible name and a tooltip in the language of the interface, and no two tiles SHALL share a name (see `i18n`).

#### Scenario: The first avatar tile shows the default face
- **WHEN** the board is opened
- **THEN** the first avatar tile shows a white disc with no ring and the "grinning-face" smiley

#### Scenario: The other Member avatar tiles show their faces
- **WHEN** the board is opened
- **THEN** the second and third avatar tiles show a white disc with no ring and the "slightly-smiling-face" and "smiling-face" smileys

#### Scenario: The Lead avatar tile shows the grey disc
- **WHEN** the board is opened
- **THEN** the fourth avatar tile shows a light grey disc with a double black ring and the "smiling-face-with-smiling-eyes" smiley

#### Scenario: The avatar tiles are named in both languages
- **WHEN** the board is opened in English and then in French
- **THEN** the four avatar tiles are named "Avatar", "Slightly smiling avatar", "Smiling avatar" and "Lead avatar", then "Avatar", "Avatar légèrement souriant", "Avatar souriant" and "Avatar Lead", and each has a tooltip with its name

### Requirement: A tile looks like the shape it creates

The system SHALL draw each tile as a small version of its kind, so that the shape is recognized without text, as the kit does with its tiles (section 2 of `unfix/15-kit-visuel-et-exemples.md`): a Base tile as a circle with the long dashes of the Strongly Aligned type and the house; a Crew tile as a rounded square in the fill of its type with a black outline and its pictogram; a Forum tile as a white rounded square with the double outline of its type and its tinted pictogram; a Turf tile as a grey square with the pictogram of the Team of Teams type; a Post-it tile as a pale yellow square; an avatar tile as the disc, the ring and the face of its kind. The Base tile SHALL show the outline pattern of the type it creates. The ten Forum tiles SHALL be different from one another, and the four avatar tiles SHALL be different from one another.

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
