# Spec Delta

## MODIFIED Requirements

### Requirement: The Shapes tiles show the outline of their shape

The system SHALL draw each tile of the Shapes group as a simple pictogram of the shape it creates, drawn in the color of the interface text with no visible word. The oval, rectangle, diamond and triangle SHALL be outlines. Start SHALL show its outer circle and filled disc, and Subprocess SHALL show its rectangle and the two upright lines. The pictograms SHALL be original drawings of the project, kept as files of `assets/pictos/` and recorded in the table of `assets/pictos/README.md` with their source ("original drawing") and their license, like the other pictograms of the interface, and SHALL NOT be taken from a Microsoft Office icon set. Each tile SHALL have an accessible name and a tooltip in the language of the interface, which name the shape it creates (see `i18n`), SHALL carry the test id of its kind as every tile does, and SHALL be reachable and operable with the keyboard (Tab, then Enter or Space).

#### Scenario: The four Shapes tiles are four outlines
- **WHEN** the board is opened
- **THEN** the first four tiles of the Shapes group show an oval, a rectangle, a diamond and a triangle drawn as outlines with no fill and no disc, no visible text, and four different drawings

#### Scenario: The Shapes tiles are named
- **WHEN** the board is opened in English
- **THEN** the first four tiles of the Shapes group are named "Oval", "Rectangle", "Diamond" and "Triangle", each with a tooltip of the same name

#### Scenario: A Shapes tile works with the keyboard
- **WHEN** the focus is on the triangle tile and the user presses Enter, then clicks the empty canvas
- **THEN** one triangle is created at its default size and no tile is pressed

#### Scenario: The flowchart tiles show their defining marks
- **WHEN** the user opens the board in English and scrolls the Shapes group into view
- **THEN** Start has a circle and a centred solid disc, Subprocess has a rectangle and two inset lines, both have no visible text and each accessible name and tooltip is its English name

#### Scenario: The flowchart tiles work with the keyboard
- **WHEN** the user focuses Start and presses Enter and places it on the canvas, then focuses Subprocess and presses Space and places it on the canvas
- **THEN** each action creates one shape of the corresponding kind and disarms the tool

### Requirement: The palette is a side panel of tiles in family groups

The system SHALL show the palette as a panel along the left edge of the board, below the top bar, with one tile per kind that the palette shows (35 shape tiles) and, as the norm says for the kit, no text on it, and with three buttons after them in the Facilitation tools group, one that inserts the legend, one that opens the cards dialog and one that opens the image chooser. The shape tiles SHALL be grouped in this order, with a visible separation between the groups: **Base and Turf** (one Base tile, which creates a Strongly Aligned Base, then one Turf tile, which creates a Team of Teams Turf), **Crews** (seven), **Forums** (ten), **Avatars** (four), **Annotations** (three: the Maintenance star, see `investment-stars`, then the lifecycle badge, see `lifecycle-badges`, then the Steady Team, see `teaming-options`, and nothing else) **Facilitation tools** (three tiles, the Post-it, the Text and the Frame, see `frames`, and then the Legend button, the Cards button and the Import image button, in that order, which are commands and not tiles, see `legend`, `unfix-cards` and `image-import`) and **Shapes** (six tiles: the oval, the rectangle, the diamond, the triangle, Start and Subprocess, in that order, and no button, see `shapes`). The palette SHALL hold these seven groups and no other control than the Legend button, the Cards button and the Import image button of the Facilitation tools group: the laser pointer is a page mode and has no tile (see "The cluster holds the laser toggle" in `zoom-controls`). The order of the groups, the families each one draws and the buttons it holds SHALL come from one ordered list of groups, so that a group added by a later change joins the list as one entry. Within a group the tiles SHALL follow the order of the families the group draws, then the order of the table: the Frame tile, whose family comes after the family of the Post-it and the Text, follows the Text tile although its layer rank is the lowest of the table. The tiles of the Shapes group SHALL arm their tool like every tile; a click on the canvas then creates the shape at its default size and a drag draws it (see `shapes`). The shape tiles SHALL be laid out on two columns, and the Legend button SHALL sit in the same grid, right after the Frame tile, the Cards button right after the Legend button and the Import image button right after the Cards button, each with the same size as a tile. The panel SHALL start below the whole top bar — below the wrapped Display group too — SHALL scroll vertically when the window is too short to show it all, and SHALL NOT cover the formatting toolbar of a text. Pressing a shape tile SHALL arm the creation tool of its kind and mark the tile as pressed, with the same rules as before (one tool at a time, a click creates, Escape disarms, a pressed tile disarms: see `shape-lifecycle`). The three other Base types, the three other Turf types and the old `turf` kind SHALL NOT have a tile: they are reached from the toolbar of their shape (see `base-toolbar` and `shape-toolbar`).

#### Scenario: The palette lists every kind in groups
- **WHEN** the board is opened
- **THEN** the palette shows 35 shape tiles, in the order Base and Turf (one Base then one Turf), Crew (7), Forum (10), Avatar (4), Annotation (3: the Maintenance star, then the lifecycle badge, then the Steady Team), Facilitation tools (3: the Post-it, the Text and the Frame) and Shapes (6: the oval, the rectangle, the diamond, the triangle, Start and Subprocess), and no other tile, the Legend button right after the Frame tile, the Cards button right after the Legend button and the Import image button right after the Cards button

#### Scenario: The palette names its groups in order
- **WHEN** the board is opened
- **THEN** the panel holds seven groups, named Base and Turf, Crews, Forums, Avatars, Annotations, Facilitation tools and Shapes, in that order, each separated from the next, and no group follows them

#### Scenario: The palette holds no laser pointer tile
- **WHEN** the board is opened
- **THEN** the palette holds the 35 shape tiles, the Legend button, the Cards button and the Import image button and nothing else, and no control of the palette turns the laser pointer mode on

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
- **THEN** the Annotations group is the group right after the Avatars group and right before the Facilitation tools group, it holds three tiles, the first named after the Maintenance star, the second after the lifecycle badge and the third after the Steady Team

#### Scenario: The Annotations tile arms the star tool
- **WHEN** the user presses the Annotations tile
- **THEN** that tile is pressed and no other tile is pressed

#### Scenario: The lifecycle badge tile arms the badge tool
- **WHEN** the user presses the second tile of the Annotations group
- **THEN** that tile is pressed and no other tile is pressed

#### Scenario: The Steady Team tile arms the team tool
- **WHEN** the user presses the third tile of the Annotations group
- **THEN** that tile is pressed and no other tile is pressed

#### Scenario: The Annotations group holds exactly the stars, the badges and the Teaming Options
- **WHEN** the board is opened
- **THEN** the Annotations group holds exactly three tiles and no button: the Maintenance star tile, the lifecycle badge tile and the Steady Team tile, in that order, and none of them is in another group

#### Scenario: The Facilitation tools group holds its tiles and buttons in order
- **WHEN** the board is opened
- **THEN** the group right before the Shapes group is named Facilitation tools and holds six items, in this order: the Post-it tile, the Text tile, the Frame tile, the Legend button, the Cards button and the Import image button, the first three being tiles and the last three buttons that show no pressed state

#### Scenario: The Import image button is in the Facilitation tools group and not in the File group
- **WHEN** the board is opened
- **THEN** the Import image button is the last item of the Facilitation tools group, the File group holds no Import image button, and the Import image button has the pictogram, the accessible name and the tooltip that it had in the File group

#### Scenario: The groups are in the order of the spec
- **WHEN** the board is opened
- **THEN** the seven groups of the palette follow each other from the top of the panel to its bottom in the order Base and Turf, Crews, Forums, Avatars, Annotations, Facilitation tools, Shapes, and the tiles of each group follow the order given for it

#### Scenario: The Import image button is operable with the keyboard
- **WHEN** the focus is on the Import image button of the palette and the user presses Enter, and then Space
- **THEN** the image chooser opens each time, and no tile is pressed

#### Scenario: The Shapes group closes the palette
- **WHEN** the board is opened
- **THEN** the last group of the palette is named Shapes, comes right after the Facilitation tools group, and holds exactly six tiles and no button: the oval, the rectangle, the diamond, the triangle, Start and Subprocess, in that order

#### Scenario: A Shapes tile arms its tool
- **WHEN** the user presses the diamond tile
- **THEN** that tile is pressed and no other tile is pressed, and a click on the empty canvas creates one diamond and leaves no tile pressed

#### Scenario: The Frame tile arms the frame tool
- **WHEN** the user presses the Frame tile
- **THEN** that tile is pressed and no other tile is pressed, and a click on the empty canvas creates one frame and leaves no tile pressed
