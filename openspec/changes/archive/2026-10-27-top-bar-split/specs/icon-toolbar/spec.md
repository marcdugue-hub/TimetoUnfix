# Spec Delta

## ADDED Requirements

### Requirement: The top bar holds a File group and a Display group

The system SHALL split the top bar into two groups that keep the look of the bar they come from —
icon-only buttons, an accessible name and a tooltip in the language of the interface, the same
`data-testid` on every button, and the keyboard path — and SHALL keep every command they hold
unchanged in behaviour.

A **File group** SHALL sit at the top left of the page, 12 screen pixels from its left and top
edges, and SHALL hold the commands that act on the document: exactly New, Open and Save, in that
order, from left to right, with no other command today. The group SHALL be built from one ordered
list of commands rather than a fixed row, so that the commands of later changes join it after Save
without changing the group; that list SHALL take them in the order Properties, Import image, Export.

A **Display group** SHALL sit at the top right of the page, 12 screen pixels from its right and top
edges, and SHALL hold the language control and the seven document switches, from left to right in
this order: the language control (see `i18n`), the Base non-overlap switch, the member resize switch,
the member scaling switch (see `base-non-overlap` and `shape-resize`), the shadows switch (see
`shape-shadows`), the grid switch and the snap switch (see `grid-snap`) and the guides switch (see
`alignment-guides`), with a visible separation between the language control and the seven switches.
The Help command of a later change SHALL join this group.

The two groups SHALL NOT overlap each other, SHALL NOT be moved by a pan or a zoom of the board, and
SHALL NOT sit over the palette. Each group SHALL be a toolbar with an accessible name in the language
of the interface: "File" and "Display" in English, "Fichier" and "Affichage" in French. A window SHALL
show both groups whole at every width: when one row cannot hold them side by side, the Display group
SHALL wrap under the File group and the palette SHALL start below the bar, so that no button of either
group is cut, hidden, scrolled out of reach or drawn over a tile of the palette. The keyboard path
SHALL cross the two groups in the reading order of the page: Tab SHALL go from the last button of the
File group to the language control, then through the seven switches of the Display group in their
order, and the alert of a refused file, when it is shown, SHALL come between the File group and the
Display group in that path.

#### Scenario: The File group holds New, Open and Save in order

- **WHEN** the board is opened
- **THEN** the group at the top left holds exactly three buttons, and they are, from left to right,
  New, Open and Save, with no other command between them

#### Scenario: The Display group holds the language control and the seven switches in order

- **WHEN** the board is opened
- **THEN** the group at the top right holds eight buttons, and they are, from left to right, the
  language control and then the seven switches: Base non-overlap, member resize, member scaling,
  shadows, grid, snap and guides

#### Scenario: The two groups sit in the top corners

- **WHEN** the board is opened
- **THEN** the left and top edges of the File group are 12 screen pixels from the left and top edges
  of the page, the right and top edges of the Display group are 12 screen pixels from the right and
  top edges of the page, the two groups do not overlap, and neither covers the palette

#### Scenario: Both groups stay visible in a narrow window

- **WHEN** the window is 500 by 360 and the board is opened
- **THEN** both groups are whole inside the page, side by side on one row, and every button of them
  is visible

#### Scenario: The Display group wraps under the File group

- **WHEN** the window is 360 pixels wide and the board is opened
- **THEN** the Display group is under the File group, both are whole inside the page with no button
  cut or hidden, and the palette starts below both groups with no tile covered

#### Scenario: The keyboard path crosses both groups

- **WHEN** the focus is on the Save button and the user presses Tab, and then Tab again seven times
- **THEN** the focus reaches the language control first, then each of the seven switches in the
  order of the Display group, with no other control between the Save button and the language control

#### Scenario: The two groups are named in the language

- **WHEN** the board is opened in French and the user switches to English
- **THEN** the group at the top left is named "Fichier" and then "File", and the group at the top
  right is named "Affichage" and then "Display"

## MODIFIED Requirements

### Requirement: The toolbar shows icons, not text

The system SHALL show every command of the top bar as an icon button — the three commands of the
File group and the eight commands of the Display group (see "The top bar holds a File group and a
Display group") — every tile of the palette, and the laser pointer toggle of the zoom cluster (see
`zoom-controls`): New, Open, Save, the language control, the Base non-overlap switch, the member
resize switch and the member scaling switch (see `base-non-overlap` and `shape-resize`), the shadows
switch (see `shape-shadows`), the grid switch and the snap switch (see `grid-snap`) and the guides
switch (see `alignment-guides`), and the laser pointer toggle, which is not a tile. The New button
SHALL sit immediately before the Open button. The pictogram of the New button SHALL come from the
open-license set of `assets/pictos/`, recorded in the table of `assets/pictos/README.md`, like the
other pictograms of the interface. No button SHALL show a visible word, except that the menu of the
language control lists the names of the languages in their own language. Each button SHALL have an
accessible name and a tooltip in the language of the interface, which name the command or the kind,
and SHALL be reachable and operable with the keyboard (Tab, then Enter or Space). The tooltip SHALL
appear when the pointer rests on the button or when it has the keyboard focus. The alert for a
refused file is a message, not a command, and SHALL stay written.

#### Scenario: No button shows text

- **WHEN** the board is opened
- **THEN** no button of the two groups of the top bar, of the palette or of the laser pointer
  toggle contains visible text

#### Scenario: Every button has a name

- **WHEN** the board is opened in English
- **THEN** each button of the two groups of the top bar and of the palette has an accessible name,
  the names of the New, Open and Save buttons are "New", "Open" and "Save", and the switches have
  different names

#### Scenario: The names follow the language

- **WHEN** the interface is in French and the user switches to English
- **THEN** the accessible names and the tooltips of the New, Open and Save buttons, the seven
  switches and the language button change to English at once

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
- **THEN** the New button is the button immediately to the left of Open, and its name is "New" in
  English and "Nouveau" in French

### Requirement: The palette is a side panel of tiles grouped by family

The system SHALL show the palette as a panel along the left edge of the board, below the top bar,
with one tile per kind that the palette shows (25 shape tiles) and, as the norm says for the kit, no
text on it. The shape tiles SHALL be grouped in this order, with a visible separation between the
groups: **Base and Turf** (one Base tile, which creates a Strongly Aligned Base, then one Turf tile,
which creates a Team of Teams Turf), **Forums** (ten), **Crews** (seven), **Notes** (two: the
Post-it, then the Text) and **Avatars** (four). The palette SHALL hold these five groups and no
other control: the laser pointer is a page mode and has no tile (see "The cluster holds the laser
toggle" in `zoom-controls`). Within a group the tiles SHALL follow the order of the layer ranks of
the definitions, then the order of the table. The shape tiles SHALL be laid out on two columns. The
panel SHALL start below the whole top bar — below the wrapped Display group too — SHALL scroll
vertically when the window is too short to show it all, and SHALL NOT cover the formatting toolbar
of a text. Pressing a shape tile SHALL arm the creation tool of its kind and mark the tile as
pressed, with the same rules as before (one tool at a time, a click creates, Escape disarms, a
pressed tile disarms: see `shape-lifecycle`). The three other Base types, the three other Turf types
and the old `turf` kind SHALL NOT have a tile: they are reached from the toolbar of their shape (see
`base-toolbar` and `shape-toolbar`).

#### Scenario: The palette lists every kind in groups

- **WHEN** the board is opened
- **THEN** the palette shows 25 shape tiles, in the order Base and Turf (one Base then one Turf),
  Forum (10), Crew (7), Note (2: the Post-it then the Text) and Avatar (4), and no other tile

#### Scenario: The palette shows the five groups in order

- **WHEN** the board is opened
- **THEN** the panel holds five groups, named Base and Turf, Forums, Crews, Notes and Avatars, in
  that order, each separated from the next, and no group follows them

#### Scenario: The palette holds no laser pointer tile

- **WHEN** the board is opened
- **THEN** the palette holds the 25 shape tiles and nothing else, and no control of the palette
  turns the laser pointer mode on

#### Scenario: The Base tile creates a Strongly Aligned Base

- **WHEN** the user presses the Base tile and clicks the empty canvas
- **THEN** exactly one Strongly Aligned Base is created and no tile is pressed

#### Scenario: The palette sits on the left, below the toolbar

- **WHEN** the board is opened
- **THEN** the palette lies along the left edge of the board, below both groups of the top bar, and
  overlaps neither of them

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

### Requirement: The toolbar commands keep their behavior

The system SHALL keep the behavior of Open, Save, the Base non-overlap switch and the language
control, and change only how they are shown, and SHALL give the Display group a switch for the member
resize rule (`base-non-overlap`), a switch for the member scaling rule (`shape-resize`), a switch for
the shadows (`shape-shadows`), then the grid switch and the snap switch (`grid-snap`) and then the
guides switch (`alignment-guides`), in the order that "The top bar holds a File group and a Display
group" states. The Save and Open buttons SHALL do what their keyboard shortcuts do (`document-file`)
on each host: in the web build Save downloads a file and Open uses the browser's file chooser; in the
desktop app they use the native dialogs of the shell and Save writes in place when the window has a
file. The File group SHALL have no button for Save As. Each switch SHALL expose its state to
assistive technology (`aria-checked`) and show it with the icon itself, which differs between on and
off, with no word; the four rule switches, the guides switch and the two toggles SHALL have pairwise
different icons and pairwise different names. The Base switch is named for the Bases ("Bases do not
overlap" in English), the member switch for the resize ("Resizing stops at other Bases" in English),
the member scaling switch for its rule ("Scale members with the Base" in English), the shadows
switch for its rule ("Shapes cast a shadow" in English) and the guides switch for its own ("Alignment
guides" in English). The language control SHALL be an icon button that opens a menu with the
languages; choosing a language SHALL take effect at once, close the menu, and keep the document, the
selection, the armed tool, the camera and an open text exactly as they were (`i18n`). Escape or a
press outside SHALL close the menu without changing the language. Every command of the two groups
SHALL keep its `data-testid`, and the File group SHALL sit at the top left of the board while the
Display group sits at the top right (see "The top bar holds a File group and a Display group").

#### Scenario: Save still downloads the document

- **WHEN** in the web build the user presses the Save button
- **THEN** a `.ttufx` file with the document is offered, as before this change

#### Scenario: Open still loads a file

- **WHEN** in the web build the user presses the Open button and chooses a valid file
- **THEN** the document of the file opens in a new window

#### Scenario: Desktop: The buttons use the native dialogs

- **WHEN** in the desktop app the user presses the Save button of a window that has no file, and then
  the Open button, with the dialogs stubbed
- **THEN** the save dialog and the open dialog were each shown once, the document was written to the
  chosen path, and the opened file shows in a new window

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
- **THEN** the Base takes the size asked and the Crew has not moved, and the setting is stored in the
  document

#### Scenario: The shadows switch shows its state with the icon

- **WHEN** the user presses the shadows switch
- **THEN** its `aria-checked` value changes and its drawing changes, and no word appears

#### Scenario: The two switches are two controls

- **WHEN** the board is opened
- **THEN** the two non-overlap switches have different names and different icons, both on, and
  pressing one leaves the other as it was

#### Scenario: The three switches are three controls

- **WHEN** the board is opened
- **THEN** the three rule switches (Bases do not overlap, Resizing stops at other Bases, Scale
  members with the Base) have pairwise different names and pairwise different icons, all on, and
  pressing one leaves the other two as they were

#### Scenario: The four switches are four controls

- **WHEN** the board is opened
- **THEN** the Display group holds four rule switches with pairwise different names and pairwise
  different icons, all on, and pressing one leaves the other three as they were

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

The system SHALL give the grid and the magnet a switch each in the Display group, after the four rule
switches and before the guides switch (`alignment-guides`), with the language control first in that
group, before every switch. Each switch SHALL be an icon button named for its setting in the language
of the interface ("Show the grid" and "Snap to the grid" in English), SHALL show its state with its
own on and off drawing and with `aria-checked`, SHALL show no word, SHALL have a tooltip, and SHALL be
reachable and operable with the keyboard. The two switches SHALL be off at start, SHALL have pairwise
different names and pairwise different on and off drawings, and SHALL be pairwise different from the
four rule switches and from the guides switch. Pressing one SHALL change its own document setting
only (see `grid-snap`), SHALL move no shape, and SHALL leave the other switches as they were.

#### Scenario: The two toggles are off at start

- **WHEN** the board is opened
- **THEN** the grid switch and the snap switch are off, each exposed as `aria-checked="false"` and
  drawn with its off icon

#### Scenario: The grid switch shows its state with the icon

- **WHEN** the user presses the grid switch
- **THEN** its `aria-checked` value changes and its drawing changes, and no word appears

#### Scenario: The snap switch shows its state with the icon

- **WHEN** the user presses the snap switch
- **THEN** its `aria-checked` value changes and its drawing changes, and no word appears

#### Scenario: The six switches are six different controls

- **WHEN** the board is opened
- **THEN** every switch of the Display group is pairwise different in name and in icon from the
  others, the four rule switches and the guides switch are on, and the grid and snap toggles are off

#### Scenario: Pressing a toggle leaves the other switches as they were

- **WHEN** the user presses the grid switch
- **THEN** the snap switch, the guides switch and the four rule switches keep their state

### Requirement: A palette tile shows the default disc of its kind

The system SHALL draw, in the palette, the default white disc (`#ffffff`) behind the pictogram of
every tile whose kind has one: the Base tile, the ten Forum tiles, the Turf tile and the seven Crew
tiles. The disc of a tile SHALL be centered on the pictogram of the tile, SHALL be larger than it in
the proportion that the disc of the shape has around its own pictogram (see `shape-icons`), SHALL
have no outline, and SHALL be drawn above the figure of the tile and under its pictogram, so that the
tile looks like a small version of its shape. A tile that draws no pictogram — each of the four
avatar tiles, the Post-it and the free text — SHALL draw no disc. The disc of a tile SHALL always be
white, since a tile shows the default look of its kind and carries no disc color of a document.

#### Scenario: A Crew tile shows a white disc behind its pictogram

- **WHEN** the board is opened
- **THEN** the Capability Crew tile shows a white disc centered on its pictogram and drawn over the
  red fill of the tile

#### Scenario: A Base tile shows a white disc behind its house

- **WHEN** the board is opened
- **THEN** the Base tile shows a white disc behind its house, where the house crosses the circle of
  the tile

#### Scenario: A Forum and a Turf tile show a white disc

- **WHEN** the board is opened
- **THEN** the Regional Forum tile and the Turf tile each show a white disc behind their pictogram,
  over the figure of the tile

#### Scenario: A tile without a pictogram shows no disc

- **WHEN** the board is opened
- **THEN** the four avatar tiles, the Post-it tile and the Text tile show no disc

## REMOVED Requirements

### Requirement: The laser pointer tile has a group of its own

**Reason**: The laser pointer is a page mode, not a kind, and it now leaves the palette for the zoom
cluster, where it sits with the other commands that act on the view. The palette keeps only the
groups of shapes, so a requirement about a group that holds the tile and about scrolling to reach it
in the panel is no longer true.

**Migration**: The toggle is stated by "The cluster holds the laser toggle" in `zoom-controls`: the
same control, with the same pictogram, the same `data-testid` (`laser-tile`), the same accessible name
and tooltip ("Laser pointer" / "Pointeur laser"), the same `aria-pressed` state and the same rule that
it is not a kind and arms no tool. "The laser tile closes the palette" becomes "The laser toggle sits
at the end of the cluster"; "The laser tile is named in both languages" becomes "The laser toggle is
named in both languages"; "The laser tile shows its pressed state" stays under its name in
`zoom-controls`; "The laser tile is not a shape tile" becomes "The laser toggle arms no tool"; "The
laser tile is reachable in a short window" has no counterpart, since the cluster is always at the
bottom right of the board area and never scrolls.
