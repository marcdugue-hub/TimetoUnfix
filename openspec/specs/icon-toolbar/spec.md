# icon-toolbar Specification

## Purpose
Defines the toolbar made of icons instead of text, and the side palette that holds one tile per shape. With about twenty-five commands, icons grouped by family keep the editor usable and follow how the unFIX kit shows its shapes, as tiles (`unfix/15-kit-visuel-et-exemples.md`).

## Requirements

### Requirement: The toolbar shows icons, not text

The system SHALL show every command of the toolbar as an icon button: New, Open, Save, the Base non-overlap switch, the member resize switch, the member scaling switch (see `base-non-overlap` and `shape-resize`), the shadows switch (see `shape-shadows`), the grid switch and the snap switch (see `grid-snap`), the guides switch (see `alignment-guides`) and the language control, and every tile of the palette, the laser pointer tile included. The New button SHALL sit immediately before the Open button. The pictogram of the New button SHALL come from the open-license set of `assets/pictos/`, recorded in the table of `assets/pictos/README.md`, like the other pictograms of the interface. No button SHALL show a visible word, except that the menu of the language control lists the names of the languages in their own language. Each button SHALL have an accessible name and a tooltip in the language of the interface, which name the command or the kind, and SHALL be reachable and operable with the keyboard (Tab, then Enter or Space). The tooltip SHALL appear when the pointer rests on the button or when it has the keyboard focus. The alert for a refused file is a message, not a command, and SHALL stay written.

#### Scenario: No button shows text
- **WHEN** the board is opened
- **THEN** no button of the toolbar or of the palette contains visible text

#### Scenario: Every button has a name
- **WHEN** the board is opened in English
- **THEN** each button of the toolbar and of the palette has an accessible name, the names of the New, Open and Save buttons are "New", "Open" and "Save", and the switches have different names

#### Scenario: The names follow the language
- **WHEN** the interface is in French and the user switches to English
- **THEN** the accessible names and the tooltips of the New, Open and Save buttons, the seven switches and the language button change to English at once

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

#### Scenario: The New button comes just before Open
- **WHEN** the board is opened
- **THEN** the New button is the button immediately to the left of Open, and its name is "New" in English and "Nouveau" in French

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

### Requirement: The toolbar commands keep their behavior

The system SHALL keep the behavior of Open, Save, the Base non-overlap switch and the language control, and change only how they are shown, and SHALL add a second switch, for the member resize rule (`base-non-overlap`), a third switch, for the member scaling rule (`shape-resize`), a fourth switch, for the shadows (`shape-shadows`), then, after them, the grid switch and the snap switch (`grid-snap`) and then the guides switch (`alignment-guides`), next to the first four. The Save and Open buttons SHALL do what their keyboard shortcuts do (`document-file`) on each host: in the web build Save downloads a file and Open uses the browser's file chooser; in the desktop app they use the native dialogs of the shell and Save writes in place when the window has a file. The toolbar SHALL have no button for Save As. Each switch SHALL expose its state to assistive technology (`aria-checked`) and show it with the icon itself, which differs between on and off, with no word; the four rule switches, the guides switch and the two toggles SHALL have pairwise different icons and pairwise different names. The Base switch is named for the Bases ("Bases do not overlap" in English), the member switch for the resize ("Resizing stops at other Bases" in English), the member scaling switch for its rule ("Scale members with the Base" in English), the shadows switch for its rule ("Shapes cast a shadow" in English) and the guides switch for its own ("Alignment guides" in English). The language control SHALL be an icon button that opens a menu with the languages; choosing a language SHALL take effect at once, close the menu, and keep the document, the selection, the armed tool, the camera and an open text exactly as they were (`i18n`). Escape or a press outside SHALL close the menu without changing the language. The toolbar SHALL stay at the top left of the board.

#### Scenario: Save still downloads the document
- **WHEN** in the web build the user presses the Save button
- **THEN** a `.ttufx` file with the document is offered, as before this change

#### Scenario: Open still loads a file
- **WHEN** in the web build the user presses the Open button and chooses a valid file
- **THEN** the document of the file opens in a new window

#### Scenario: Desktop: The buttons use the native dialogs
- **WHEN** in the desktop app the user presses the Save button of a window that has no file, and then the Open button, with the dialogs stubbed
- **THEN** the save dialog and the open dialog were each shown once, the document was written to the chosen path, and the opened file shows in a new window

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
- **THEN** the toolbar holds four rule switches with pairwise different names and pairwise different icons, all on, and pressing one leaves the other three as they were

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
- **THEN** the shape is still selected, the tool is still armed and the document is unchanged

#### Scenario: Switching the language keeps an open text open
- **WHEN** a Governance Crew is open for editing and the user chooses another language in the menu
- **THEN** the Crew is still open for editing and its text is unchanged

### Requirement: The grid and the magnet are two switches in the toolbar

The system SHALL give the grid and the magnet a switch each in the top toolbar, after the four rule switches and before the guides switch (`alignment-guides`), with the language control after it. Each switch SHALL be an icon button named for its setting in the language of the interface ("Show the grid" and "Snap to the grid" in English), SHALL show its state with its own on and off drawing and with `aria-checked`, SHALL show no word, SHALL have a tooltip, and SHALL be reachable and operable with the keyboard. The two switches SHALL be off at start, SHALL have pairwise different names and pairwise different on and off drawings, and SHALL be pairwise different from the four rule switches and from the guides switch. Pressing one SHALL change its own document setting only (see `grid-snap`), SHALL move no shape, and SHALL leave the other switches as they were.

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
- **THEN** every switch of the toolbar is pairwise different in name and in icon from the others, the four rule switches and the guides switch are on, and the grid and snap toggles are off

#### Scenario: Pressing a toggle leaves the other switches as they were
- **WHEN** the user presses the grid switch
- **THEN** the snap switch, the guides switch and the four rule switches keep their state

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
