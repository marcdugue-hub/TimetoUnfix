# icon-toolbar Specification

## Purpose
Defines the toolbar made of icons instead of text, and the side palette that holds one tile per shape. With about twenty-five commands, icons grouped by family keep the editor usable and follow how the unFIX kit shows its shapes, as tiles (`unfix/15-kit-visuel-et-exemples.md`).

## Requirements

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

### Requirement: The toolbar commands keep their behavior

The system SHALL keep the behavior of Open, Save, the Base non-overlap switch and the language control, and change only how they are shown, and SHALL give the Display group a switch for the member resize rule (`base-non-overlap`), a switch for the member scaling rule (`shape-resize`), a switch for the shadows (`shape-shadows`), then the grid switch and the snap switch (`grid-snap`) and then the guides switch (`alignment-guides`), in the order that "The top bar holds a File group and a Display group" states. The Save and Open buttons SHALL do what their keyboard shortcuts do (`document-file`) on each host: in the web build Save downloads a file and Open uses the browser's file chooser; in the desktop app they use the native dialogs of the shell and Save writes in place when the window has a file. The Save As button SHALL do what its keyboard shortcut and the File menu entry do (`document-file`, "Saving under another name"): in the web build it gives the same download as Save, and in the desktop app it always shows the native save dialog. Each switch SHALL expose its state to assistive technology (`aria-checked`) and show it with the icon itself, which differs between on and off, with no word; the four rule switches, the guides switch and the two toggles SHALL have pairwise different icons and pairwise different names. The Base switch is named for the Bases ("Bases do not overlap" in English), the member switch for the resize ("Resizing stops at other Bases" in English), the member scaling switch for its rule ("Scale members with the Base" in English), the shadows switch for its rule ("Shapes cast a shadow" in English) and the guides switch for its own ("Alignment guides" in English). The language control SHALL be an icon button that opens a menu with the languages; choosing a language SHALL take effect at once, close the menu, keep the shapes, the settings, the selection, the armed tool, the camera and an open text exactly as they were, and record the chosen language in the document of the window (`i18n`, `document-file`). Escape or a press outside SHALL close the menu without changing the language. Every command of the two groups SHALL keep its `data-testid`, and the File group SHALL sit at the top left of the board while the Display group sits at the top right (see "The top bar holds a File group and a Display group").

#### Scenario: Save still downloads the document
- **WHEN** in the web build the user presses the Save button
- **THEN** a `.ttufx` file with the document is offered, as before this change

#### Scenario: The Save As button downloads the document in the web build
- **WHEN** in the web build the user presses the Save As button
- **THEN** a `.ttufx` file with the document is offered, the same file as from the Save button

#### Scenario: Open still loads a file
- **WHEN** in the web build the user presses the Open button and chooses a valid file
- **THEN** the document of the file opens in a new window

#### Scenario: Desktop: The buttons use the native dialogs
- **WHEN** in the desktop app the user presses the Save button of a window that has no file, and then the Open button, with the dialogs stubbed
- **THEN** the save dialog and the open dialog were each shown once, the document was written to the chosen path, and the opened file shows in a new window

#### Scenario: Desktop: The Save As button uses the native dialog
- **WHEN** in the desktop app the user opens a file in a window and presses the Save As button, with the dialogs stubbed
- **THEN** the save dialog was shown once, and the document was written to the chosen path

#### Scenario: The switch shows its state with the icon
- **WHEN** the user presses the non-overlap switch
- **THEN** its `aria-checked` value changes and its drawing changes, and no word appears

#### Scenario: The switch still turns the rule off
- **WHEN** the user turns the switch off and drags a Base over another Base
- **THEN** the two Bases overlap, and the setting is stored in the document

#### Scenario: The member resize switch shows its state with the icon
- **WHEN** the user presses the member resize switch
- **THEN** its `aria-checked` value changes and its drawing changes, and no word appears

#### Scenario: The member scaling switch shows its state with the icon
- **WHEN** the user presses the member scaling switch
- **THEN** its `aria-checked` value changes and its drawing changes, and no word appears

#### Scenario: The member scaling switch turns the rule off
- **WHEN** the user turns the member scaling switch off, then resizes a Base that holds a Crew
- **THEN** the Base takes the size asked and the Crew has not moved, and the setting is stored in the document

#### Scenario: The shadows switch shows its state with the icon
- **WHEN** the user presses the shadows switch
- **THEN** its `aria-checked` value changes and its drawing changes, and no word appears

#### Scenario: The two switches are two controls
- **WHEN** the board is opened
- **THEN** the two non-overlap switches have different names and different icons, both on, and pressing one leaves the other as it was

#### Scenario: The three switches are three controls
- **WHEN** the board is opened
- **THEN** the three rule switches (Bases do not overlap, Resizing stops at other Bases, Scale members with the Base) have pairwise different names and pairwise different icons, all on, and pressing one leaves the other two as they were

#### Scenario: The four switches are four controls
- **WHEN** the board is opened
- **THEN** the Display group holds four rule switches with pairwise different names and pairwise different icons, all on, and pressing one leaves the other three as they were

#### Scenario: The guides switch shows its state with the icon
- **WHEN** the user presses the guides switch
- **THEN** its `aria-checked` value changes and its drawing changes, and no word appears

#### Scenario: The guides switch turns the guides off
- **WHEN** the user turns the guides switch off and drags a shape to an alignment with another shape
- **THEN** the shape does not snap, no guide is drawn, and the setting is stored in the document

#### Scenario: Choosing a language
- **WHEN** the user presses the language button and chooses a language in the menu
- **THEN** the interface changes to that language at once and the menu is closed

#### Scenario: The menu names the languages
- **WHEN** the user presses the language button
- **THEN** the menu lists the languages by their own names, and the current one is marked

#### Scenario: Escape closes the menu
- **WHEN** the language menu is open and the user presses Escape
- **THEN** the menu is closed and the language has not changed

#### Scenario: Switching the language leaves the session as it is
- **WHEN** a shape is selected, a tool is armed and the user chooses another language
- **THEN** the shape is still selected, the tool is still armed, the shapes and the settings of the document are unchanged, and the document records the language that was chosen

#### Scenario: Switching the language keeps an open text open
- **WHEN** a Governance Crew is open for editing and the user chooses another language in the menu
- **THEN** the Crew is still open for editing and its text is unchanged

### Requirement: The grid and the magnet are two switches in the toolbar

The system SHALL give the grid and the magnet a switch each in the Display group, after the four rule switches and before the guides switch (`alignment-guides`), with the language control first in that group, before every switch. Each switch SHALL be an icon button named for its setting in the language of the interface ("Show the grid" and "Snap to the grid" in English), SHALL show its state with its own on and off drawing and with `aria-checked`, SHALL show no word, SHALL have a tooltip, and SHALL be reachable and operable with the keyboard. The two switches SHALL be off at start, SHALL have pairwise different names and pairwise different on and off drawings, and SHALL be pairwise different from the four rule switches and from the guides switch. Pressing one SHALL change its own document setting only (see `grid-snap`), SHALL move no shape, and SHALL leave the other switches as they were.

#### Scenario: The two toggles are off at start
- **WHEN** the board is opened
- **THEN** the grid switch and the snap switch are off, each exposed as `aria-checked="false"` and drawn with its off icon

#### Scenario: The grid switch shows its state with the icon
- **WHEN** the user presses the grid switch
- **THEN** its `aria-checked` value changes and its drawing changes, and no word appears

#### Scenario: The snap switch shows its state with the icon
- **WHEN** the user presses the snap switch
- **THEN** its `aria-checked` value changes and its drawing changes, and no word appears

#### Scenario: The six switches are six different controls
- **WHEN** the board is opened
- **THEN** every switch of the Display group is pairwise different in name and in icon from the others, the four rule switches and the guides switch are on, and the grid and snap toggles are off

#### Scenario: Pressing a toggle leaves the other switches as they were
- **WHEN** the user presses the grid switch
- **THEN** the snap switch, the guides switch and the four rule switches keep their state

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

### Requirement: The four avatar tiles show their faces and roles

The system SHALL draw one tile per avatar kind, in the Avatar group, as a small version of the avatar that the tile creates. The first three tiles SHALL show a white Member disc, with no ring, and the face of their kind: "grinning-face" and "slightly-smiling-face" (see `assets/avatars/smyley/flat/`), and, for the third, the robot "robot-01" (see `assets/avatars/robots/` and `assets/README.md`). The fourth tile SHALL show a Lead avatar: the light grey disc `#d8d8d8` with the double black ring, and the face "smiling-face-with-smiling-eyes" (P2 in `unfix/02-lire-le-schema.md`). The tiles SHALL hold no text, and the four SHALL be drawn differently from one another. Each tile SHALL have an accessible name and a tooltip in the language of the interface, and no two tiles SHALL share a name (see `i18n`).

#### Scenario: The first avatar tile shows the default face
- **WHEN** the board is opened
- **THEN** the first avatar tile shows a white disc with no ring and the "grinning-face" smiley

#### Scenario: The other Member avatar tiles show their faces
- **WHEN** the board is opened
- **THEN** the second avatar tile shows a white disc with no ring and the "slightly-smiling-face" smiley, and the third shows a white disc with no ring and the "robot-01" robot

#### Scenario: The Lead avatar tile shows the grey disc
- **WHEN** the board is opened
- **THEN** the fourth avatar tile shows a light grey disc with a double black ring and the "smiling-face-with-smiling-eyes" smiley

#### Scenario: The avatar tiles are named in both languages
- **WHEN** the board is opened in English and then in French
- **THEN** the four avatar tiles are named "Avatar", "Slightly smiling avatar", "Robot avatar" and "Lead avatar", then "Avatar", "Avatar légèrement souriant", "Avatar robot" and "Avatar Lead", and each has a tooltip with its name

### Requirement: A tile looks like the shape it creates

The system SHALL draw each tile as a small version of its kind, so that the shape is recognized without text, as the kit does with its tiles (section 2 of `unfix/15-kit-visuel-et-exemples.md`): a Base tile as a circle with the long dashes of the Strongly Aligned type and the house; a Crew tile as a rounded square in the fill of its type with a black outline and its pictogram; a Forum tile as a white rounded square with the double outline of its type and its tinted pictogram; a Turf tile as a grey square with the pictogram of the Team of Teams type; a Post-it tile as a pale yellow square; an avatar tile as the disc, the ring and the face of its kind; the Annotations tile as an open-license star pictogram (`assets/pictos/README.md`) in the colour `#c20606` of the Maintenance star, with no text and no disc; the lifecycle badge tile as a badge of the number 1, a disc of the colour `#610348` of the first stage with a white 1 and the bulb touching its edge (see `lifecycle-badges`), with no other text; the Steady Team tile as the drawing of a Steady Team, a plain circle with its dots and two long arrows, the figure the board draws (see `teaming-options`), with no text, no pictogram and no disc. The Base tile SHALL show the outline pattern of the type it creates. The ten Forum tiles SHALL be different from one another, and the four avatar tiles SHALL be different from one another.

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

#### Scenario: The lifecycle badge tile shows the first stage
- **WHEN** the board is opened
- **THEN** the lifecycle badge tile shows a disc filled with `#610348` with a white 1 and a small round icon touching its edge, with no other visible text

#### Scenario: The Steady Team tile shows its circle and arrows
- **WHEN** the board is opened
- **THEN** the Steady Team tile shows a plain circle with four black dots and two long arrows, one on each side, with no visible text and no disc
