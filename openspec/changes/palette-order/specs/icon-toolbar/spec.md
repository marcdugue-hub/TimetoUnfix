# Spec Delta

## MODIFIED Requirements

### Requirement: The top bar holds a File group and a Display group

The system SHALL split the top bar into two groups that keep the look of the bar they come from — icon-only buttons, an accessible name and a tooltip in the language of the interface, the same `data-testid` on every button, and the keyboard path — and SHALL keep every command they hold unchanged in behaviour.

A **File group** SHALL sit at the top left of the page, 12 screen pixels from its left and top edges, and SHALL hold the commands that act on the document: exactly New, Open, Save, Save As, Properties and Export, in that order, from left to right, with no other command today (see `document-file`, "Saving under another name", for the Save As command, `document-properties` for the Properties command and `export` for the Export command). The Import image command is not in this group: it is a button of the Facilitation tools group of the palette (see "The palette is a side panel of tiles grouped by family" and `image-import`). The group SHALL be built from one ordered list of commands rather than a fixed row, so that the commands of later changes join it after Export without changing the group.

A **Display group** SHALL sit at the top right of the page, 12 screen pixels from its right and top edges, and SHALL hold the language control and the seven document switches, from left to right in this order: the language control (see `i18n`), the Base non-overlap switch, the member resize switch, the member scaling switch (see `base-non-overlap` and `shape-resize`), the shadows switch (see `shape-shadows`), the grid switch and the snap switch (see `grid-snap`) and the guides switch (see `alignment-guides`), with a visible separation between the language control and the seven switches, and SHALL end with the Help command, which closes the group (see `help-dialog`).

The two groups SHALL NOT overlap each other, SHALL NOT be moved by a pan or a zoom of the board, and SHALL NOT sit over the palette. Each group SHALL be a toolbar with an accessible name in the language of the interface: "File" and "Display" in English, "Fichier" and "Affichage" in French. A window SHALL show both groups whole at every width: when one row cannot hold them side by side, the Display group SHALL wrap under the File group and the palette SHALL start below the bar, so that no button of either group is cut, hidden, scrolled out of reach or drawn over a tile of the palette. The keyboard path SHALL cross the two groups in the reading order of the page: Tab SHALL go from the last button of the File group to the language control, then through the seven switches of the Display group in their order, then to the Help button, and the alert of a refused file, when it is shown, SHALL come between the File group and the Display group in that path.

#### Scenario: The File group holds New, Open and Save in order
- **WHEN** the board is opened
- **THEN** the group at the top left holds exactly six buttons, and they are, from left to right, New, Open, Save, Save As, Properties and Export, with no other command between them, and the Import image button is not among them

#### Scenario: The Display group holds the language control and the seven switches in order
- **WHEN** the board is opened
- **THEN** the group at the top right holds nine buttons, and they are, from left to right, the language control, the seven switches (Base non-overlap, member resize, member scaling, shadows, grid, snap and guides) and then the Help button

#### Scenario: The Help button closes the Display group
- **WHEN** the board is opened
- **THEN** the Help button is the last button of the Display group, right of the guides switch, and no other control of the group follows it

#### Scenario: The two groups sit in the top corners
- **WHEN** the board is opened
- **THEN** the left and top edges of the File group are 12 screen pixels from the left and top edges of the page, the right and top edges of the Display group are 12 screen pixels from the right and top edges of the page, the two groups do not overlap, and neither covers the palette

#### Scenario: Both groups stay visible in a narrow window
- **WHEN** the window is 620 by 360 and the board is opened
- **THEN** both groups are whole inside the page, side by side on one row, and every button of them is visible

#### Scenario: The Display group wraps under the File group
- **WHEN** the window is 500 by 360 and the board is opened
- **THEN** the Display group is under the File group, both are whole inside the page with no button cut or hidden, and the palette starts below both groups with no tile covered

#### Scenario: The keyboard path crosses both groups
- **WHEN** the focus is on the Save button and the user presses Tab, and then Tab again ten times
- **THEN** the focus reaches the Save As button first, then the Properties button, then the Export button, then the language control, then each of the seven switches in the order of the Display group, with no other control between the Save button and the Save As button, between the Save As button and the Properties button, between the Properties button and the Export button, or between the Export button and the language control

#### Scenario: The keyboard path reaches the Help button
- **WHEN** the focus is on the guides switch of the Display group and the user presses Tab
- **THEN** the focus reaches the Help button, and no other control lies between the guides switch and it

#### Scenario: The two groups are named in the language
- **WHEN** the board is opened in French and the user switches to English
- **THEN** the group at the top left is named "Fichier" and then "File", and the group at the top right is named "Affichage" and then "Display"

### Requirement: The toolbar shows icons, not text

The system SHALL show every command of the top bar as an icon button — the six commands of the File group and the nine commands of the Display group (see "The top bar holds a File group and a Display group") — every tile and every button of the palette, and the laser pointer toggle of the zoom cluster (see `zoom-controls`): New, Open, Save, Save As, Properties, Export, the language control, the Base non-overlap switch, the member resize switch and the member scaling switch (see `base-non-overlap` and `shape-resize`), the shadows switch (see `shape-shadows`), the grid switch and the snap switch (see `grid-snap`), the guides switch (see `alignment-guides`) and the Help button (see `help-dialog`), the laser pointer toggle, which is not a tile, and the Legend button, the Cards button and the Import image button of the palette, which are buttons and not tiles (see "The palette is a side panel of tiles grouped by family"). The New button SHALL sit immediately before the Open button, the Save As button SHALL sit immediately after the Save button, and the Export button SHALL sit immediately after the Properties button. The pictograms of the New, the Save As, the Properties, the Import image, the Export and the Help buttons SHALL come from the open-license set of `assets/pictos/`, recorded in the table of `assets/pictos/README.md`, like the other pictograms of the interface. No button SHALL show a visible word, except that the menu of the language control lists the names of the languages in their own language. Each button SHALL have an accessible name and a tooltip in the language of the interface, which name the command or the kind, and SHALL be reachable and operable with the keyboard (Tab, then Enter or Space). The tooltip SHALL appear when the pointer rests on the button or when it has the keyboard focus. The alert for a refused file is a message, not a command, and SHALL stay written.

#### Scenario: No button shows text
- **WHEN** the board is opened
- **THEN** no button of the two groups of the top bar, of the palette or of the laser pointer toggle contains visible text

#### Scenario: Every button has a name
- **WHEN** the board is opened in English
- **THEN** each button of the two groups of the top bar and of the palette has an accessible name, the names of the New, Open, Save, Save As, Properties and Export buttons are "New", "Open", "Save", "Save As", "Properties" and "Export", the name of the Import image button of the palette is "Import image", the Help button is named "Help", and the switches have different names

#### Scenario: The names follow the language
- **WHEN** the interface is in French and the user switches to English
- **THEN** the accessible names and the tooltips of the New, Open, Save, Save As, Properties and Export buttons, of the Import image button of the palette, of the seven switches, of the Help button and of the language button change to English at once

#### Scenario: A tooltip shows on rest
- **WHEN** the pointer rests on the Save button
- **THEN** a tooltip with the name of the command is shown

#### Scenario: A tooltip shows on keyboard focus
- **WHEN** the user presses Tab until a palette tile has the focus
- **THEN** a tooltip with the name of that tile is shown

#### Scenario: A button works with the keyboard
- **WHEN** the focus is on a palette tile and the user presses Enter
- **THEN** that tile is pressed and its tool is armed

#### Scenario: A refused file still shows its message
- **WHEN** the user opens a file that is not a valid document
- **THEN** an alert written in the language of the interface is shown

#### Scenario: The Save As button comes just after Save
- **WHEN** the board is opened
- **THEN** the Save As button is the button immediately to the right of Save, the Properties button is the one immediately to its right, its name is "Save As" in English and "Enregistrer sous" in French, and it shows no visible text

#### Scenario: A tooltip shows on the Save As button
- **WHEN** the pointer rests on the Save As button, and then the focus is moved to it with the keyboard
- **THEN** a tooltip with the name of the command is shown each time

#### Scenario: The New button comes just before Open
- **WHEN** the board is opened
- **THEN** the New button is the button immediately to the left of Open, and its name is "New" in English and "Nouveau" in French

#### Scenario: The Import image button comes just after Properties
- **WHEN** the board is opened
- **THEN** the button immediately to the right of Properties is the Export button, the File group holds no Import image button (it is the last item of the Facilitation tools group of the palette), and the Import image button shows no visible text and is named "Import image" in English and "Importer une image" in French

#### Scenario: The Export button comes just after Import image
- **WHEN** the board is opened
- **THEN** the Export button is the button immediately to the right of Properties and the last button of the File group, its name is "Export" in English and "Exporter" in French, and it shows no visible text

### Requirement: The palette is a side panel of tiles grouped by family

The system SHALL show the palette as a panel along the left edge of the board, below the top bar, with one tile per kind that the palette shows (28 shape tiles) and, as the norm says for the kit, no text on it, and with three buttons after them in the Facilitation tools group, one that inserts the legend, one that opens the cards dialog and one that opens the image chooser. The shape tiles SHALL be grouped in this order, with a visible separation between the groups: **Base and Turf** (one Base tile, which creates a Strongly Aligned Base, then one Turf tile, which creates a Team of Teams Turf), **Crews** (seven), **Forums** (ten), **Avatars** (four), **Annotations** (three: the Maintenance star, see `investment-stars`, then the lifecycle badge, see `lifecycle-badges`, then the Steady Team, see `teaming-options`, and nothing else) and **Facilitation tools** (two tiles, the Post-it then the Text, and then the Legend button, the Cards button and the Import image button, in that order, which are commands and not tiles, see `legend`, `unfix-cards` and `image-import`). The palette SHALL hold these six groups and no other control than the Legend button, the Cards button and the Import image button of the Facilitation tools group: the laser pointer is a page mode and has no tile (see "The cluster holds the laser toggle" in `zoom-controls`). The order of the groups, the families each one draws and the buttons it holds SHALL come from one ordered list of groups, so that a group added by a later change joins the list as one entry. Within a group the tiles SHALL follow the order of the layer ranks of the definitions, then the order of the table. The shape tiles SHALL be laid out on two columns, and the Legend button SHALL sit in the same grid, right after the Text tile, the Cards button right after the Legend button and the Import image button right after the Cards button, each with the same size as a tile. The panel SHALL start below the whole top bar — below the wrapped Display group too — SHALL scroll vertically when the window is too short to show it all, and SHALL NOT cover the formatting toolbar of a text. Pressing a shape tile SHALL arm the creation tool of its kind and mark the tile as pressed, with the same rules as before (one tool at a time, a click creates, Escape disarms, a pressed tile disarms: see `shape-lifecycle`). The three other Base types, the three other Turf types and the old `turf` kind SHALL NOT have a tile: they are reached from the toolbar of their shape (see `base-toolbar` and `shape-toolbar`).

#### Scenario: The palette lists every kind in groups
- **WHEN** the board is opened
- **THEN** the palette shows 28 shape tiles, in the order Base and Turf (one Base then one Turf), Crew (7), Forum (10), Avatar (4), Annotation (3: the Maintenance star, then the lifecycle badge, then the Steady Team) and Facilitation tools (2: the Post-it then the Text), and no other tile, the Legend button right after the Text tile, the Cards button right after the Legend button and the Import image button right after the Cards button

#### Scenario: The palette shows the five groups in order
- **WHEN** the board is opened
- **THEN** the panel holds six groups, named Base and Turf, Crews, Forums, Avatars, Annotations and Facilitation tools, in that order, each separated from the next, and no group follows them

#### Scenario: The palette holds no laser pointer tile
- **WHEN** the board is opened
- **THEN** the palette holds the 28 shape tiles, the Legend button, the Cards button and the Import image button and nothing else, and no control of the palette turns the laser pointer mode on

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
- **THEN** the last group of the palette is named Facilitation tools and holds five items, in this order: the Post-it tile, the Text tile, the Legend button, the Cards button and the Import image button, the first two being tiles and the last three buttons that show no pressed state

#### Scenario: The Import image button is in the Facilitation tools group and not in the File group
- **WHEN** the board is opened
- **THEN** the Import image button is the last item of the Facilitation tools group, the File group holds no Import image button, and the Import image button has the pictogram, the accessible name and the tooltip that it had in the File group

#### Scenario: The groups are in the order of the spec
- **WHEN** the board is opened
- **THEN** the six groups of the palette follow each other from the top of the panel to its bottom in the order Base and Turf, Crews, Forums, Avatars, Annotations, Facilitation tools, and the tiles of each group follow the order given for it

#### Scenario: The Import image button is operable with the keyboard
- **WHEN** the focus is on the Import image button of the palette and the user presses Enter, and then Space
- **THEN** the image chooser opens each time, and no tile is pressed

### Requirement: The Text tile shows lines on a transparent square

The system SHALL draw the Text tile as the writing it creates: a few plain lines on a transparent square, in the color of the text of the free text, with no fill, no outline and no pictogram, so that it is not mistaken for the Post-it tile, which is a pale yellow square with a note pictogram. The Text tile SHALL be the last tile of the Facilitation tools group, right after the Post-it tile, and its accessible name and tooltip SHALL be the name of the kind in the language of the interface (see `i18n`).

#### Scenario: The Text tile shows lines and no fill
- **WHEN** the board is opened
- **THEN** the Text tile shows plain lines on a transparent square, with no filled surface, no outline and no pictogram

#### Scenario: The Text tile follows the Post-it tile
- **WHEN** the board is opened
- **THEN** the Text tile is the tile right after the Post-it tile, in the same group, and the board shows 28 tiles

#### Scenario: The Text tile arms the creation of a free text
- **WHEN** the user presses the Text tile and clicks the empty canvas
- **THEN** one free text is created and the Text tile is no longer pressed

#### Scenario: The Text tile differs from the Post-it tile
- **WHEN** the board is opened
- **THEN** the Post-it tile is a pale yellow square with a note pictogram and the Text tile is a transparent square with lines, and the two are different drawings
