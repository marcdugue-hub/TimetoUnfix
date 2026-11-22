## ADDED Requirements

### Requirement: The palette is a side panel of tiles in family groups

The system SHALL show the palette as a panel along the left edge of the board, below the top bar, with one tile per kind that the palette shows (33 shape tiles) and, as the norm says for the kit, no text on it, and with three buttons after them in the Facilitation tools group, one that inserts the legend, one that opens the cards dialog and one that opens the image chooser. The shape tiles SHALL be grouped in this order, with a visible separation between the groups: **Base and Turf** (one Base tile, which creates a Strongly Aligned Base, then one Turf tile, which creates a Team of Teams Turf), **Crews** (seven), **Forums** (ten), **Avatars** (four), **Annotations** (three: the Maintenance star, see `investment-stars`, then the lifecycle badge, see `lifecycle-badges`, then the Steady Team, see `teaming-options`, and nothing else) **Facilitation tools** (three tiles, the Post-it, the Text and the Frame, see `frames`, and then the Legend button, the Cards button and the Import image button, in that order, which are commands and not tiles, see `legend`, `unfix-cards` and `image-import`) and **Shapes** (four tiles: the oval, the rectangle, the diamond and the triangle, in that order, and no button, see `shapes`). The palette SHALL hold these seven groups and no other control than the Legend button, the Cards button and the Import image button of the Facilitation tools group: the laser pointer is a page mode and has no tile (see "The cluster holds the laser toggle" in `zoom-controls`). The order of the groups, the families each one draws and the buttons it holds SHALL come from one ordered list of groups, so that a group added by a later change joins the list as one entry. Within a group the tiles SHALL follow the order of the families the group draws, then the order of the table: the Frame tile, whose family comes after the family of the Post-it and the Text, follows the Text tile although its layer rank is the lowest of the table. The tiles of the Shapes group SHALL arm their tool like every tile; a click on the canvas then creates the shape at its default size and a drag draws it (see `shapes`). The shape tiles SHALL be laid out on two columns, and the Legend button SHALL sit in the same grid, right after the Frame tile, the Cards button right after the Legend button and the Import image button right after the Cards button, each with the same size as a tile. The panel SHALL start below the whole top bar — below the wrapped Display group too — SHALL scroll vertically when the window is too short to show it all, and SHALL NOT cover the formatting toolbar of a text. Pressing a shape tile SHALL arm the creation tool of its kind and mark the tile as pressed, with the same rules as before (one tool at a time, a click creates, Escape disarms, a pressed tile disarms: see `shape-lifecycle`). The three other Base types, the three other Turf types and the old `turf` kind SHALL NOT have a tile: they are reached from the toolbar of their shape (see `base-toolbar` and `shape-toolbar`).

#### Scenario: The palette lists every kind in groups
- **WHEN** the board is opened
- **THEN** the palette shows 33 shape tiles, in the order Base and Turf (one Base then one Turf), Crew (7), Forum (10), Avatar (4), Annotation (3: the Maintenance star, then the lifecycle badge, then the Steady Team), Facilitation tools (3: the Post-it, the Text and the Frame) and Shapes (4: the oval, the rectangle, the diamond and the triangle), and no other tile, the Legend button right after the Frame tile, the Cards button right after the Legend button and the Import image button right after the Cards button

#### Scenario: The palette names its groups in order
- **WHEN** the board is opened
- **THEN** the panel holds seven groups, named Base and Turf, Crews, Forums, Avatars, Annotations, Facilitation tools and Shapes, in that order, each separated from the next, and no group follows them

#### Scenario: The palette holds no laser pointer tile
- **WHEN** the board is opened
- **THEN** the palette holds the 33 shape tiles, the Legend button, the Cards button and the Import image button and nothing else, and no control of the palette turns the laser pointer mode on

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
- **THEN** the last group of the palette is named Shapes, comes right after the Facilitation tools group, and holds exactly four tiles and no button: the oval, the rectangle, the diamond and the triangle, in that order

#### Scenario: A Shapes tile arms its tool
- **WHEN** the user presses the diamond tile
- **THEN** that tile is pressed and no other tile is pressed, and a click on the empty canvas creates one diamond and leaves no tile pressed

#### Scenario: The Frame tile arms the frame tool
- **WHEN** the user presses the Frame tile
- **THEN** that tile is pressed and no other tile is pressed, and a click on the empty canvas creates one frame and leaves no tile pressed

### Requirement: The top bar is split into a File group and a Display group

The system SHALL split the top bar into two groups that keep the look of the bar they come from — icon-only buttons, an accessible name and a tooltip in the language of the interface, the same `data-testid` on every button, and the keyboard path — and SHALL keep every command they hold unchanged in behaviour.

A **File group** SHALL sit at the top left of the page, 12 screen pixels from its left and top edges, and SHALL hold the commands that act on the document and the Help command: exactly New, Open, Save, Save As, Properties, Export and Help, in that order, from left to right, with Help at the far right of the group and no other command today (see `document-file`, "Saving under another name", for the Save As command, `document-properties` for the Properties command, `export` for the Export command and `help-dialog` for the Help command). The Import image command is not in this group: it is a button of the Facilitation tools group of the palette (see "The palette is a side panel of tiles in family groups" and `image-import`). The group SHALL be built from one ordered list of commands rather than a fixed row, so that the commands of later changes join it between Export and Help without changing the group.

A **Display group** SHALL sit at the top right of the page, 12 screen pixels from its right and top edges, and SHALL hold exactly two buttons, from left to right: the Presentation button, which opens and closes the Presentation panel (see "The Presentation button opens the Presentation panel" in `presentation`), and the settings button, which unfolds a panel holding the seven document switches (see "The Display group is one button that unfolds a panel of the behavior settings"), the settings button staying at the far right of the group. The group SHALL hold no Help command, no switch outside that panel and no language control: the language of the document is chosen in the View menu of the desktop app and in the Properties dialog, and nowhere else (see `i18n`).

The two groups SHALL NOT overlap each other, SHALL NOT be moved by a pan or a zoom of the board, and SHALL NOT sit over the palette. Each group SHALL be a toolbar with an accessible name in the language of the interface: "File" and "Display" in English, "Fichier" and "Affichage" in French. A window SHALL show both groups whole at every width: when one row cannot hold them side by side, the Display group SHALL wrap under the File group and the palette SHALL start below the bar, so that no button of either group is cut, hidden, scrolled out of reach or drawn over a tile of the palette. The keyboard path SHALL cross the two groups in the reading order of the page: Tab SHALL go through the seven buttons of the File group in their order, the Help button last, then to the Presentation button and then to the settings button, and the alert of a refused file, when it is shown, SHALL come between the File group and the Display group in that path.

#### Scenario: The File group holds its seven commands in order
- **WHEN** the board is opened
- **THEN** the group at the top left holds exactly seven buttons, and they are, from left to right, New, Open, Save, Save As, Properties, Export and Help, with no other command between them, and the Import image button is not among them

#### Scenario: Help is the last button of the File group
- **WHEN** the board is opened
- **THEN** the Help button is the last button of the File group, immediately right of the Export button, and no other control of the group follows it

#### Scenario: The Display group holds the Presentation button and the settings button
- **WHEN** the board is opened
- **THEN** the group at the top right holds exactly two buttons, the Presentation button and then the settings button at the far right, no switch is visible in the page, and the group holds no Help button

#### Scenario: The two groups sit in the top corners
- **WHEN** the board is opened
- **THEN** the left and top edges of the File group are 12 screen pixels from the left and top edges of the page, the right and top edges of the Display group are 12 screen pixels from the right and top edges of the page, the two groups do not overlap, and neither covers the palette

#### Scenario: Both groups stay visible in a narrow window
- **WHEN** the window is 400 by 360 and the board is opened (with the Presentation button the bar fits on one row from about 380 pixels, the exact width measured at apply, see design D10 of `presentation-sequence`)
- **THEN** both groups are whole inside the page, side by side on one row, and every button of them is visible

#### Scenario: The Display group wraps under the File group
- **WHEN** the window is 360 by 360 and the board is opened (under the one-row width measured at apply, see design D10 of `presentation-sequence`)
- **THEN** the Display group is under the File group, both are whole inside the page with no button cut or hidden, and the palette starts below both groups with no tile covered

#### Scenario: The unfolded panel stays whole in a narrow window
- **WHEN** the window is 320 by 360 and the user unfolds the settings panel (the panel is 262 pixels wide, see design D7)
- **THEN** the panel is whole inside the page, none of its seven switches is cut or hidden, and the layout of the bar and the position of the palette are as they were with the panel folded

#### Scenario: The keyboard path crosses both groups
- **WHEN** the focus is on the Save button and the user presses Tab, and then Tab again five times
- **THEN** the focus reaches the Save As button first, then the Properties button, then the Export button, then the Help button, then the Presentation button, then the settings button, with no other control between the Save button and the Save As button, between the Save As button and the Properties button, between the Properties button and the Export button, between the Export button and the Help button, between the Help button and the Presentation button, or between the Presentation button and the settings button

#### Scenario: The two groups are named in the language
- **WHEN** the board is opened in French and the user switches to English
- **THEN** the group at the top left is named "Fichier" and then "File", and the group at the top right is named "Affichage" and then "Display"

#### Scenario: The top bar has no language control
- **WHEN** the board is opened
- **THEN** no button, menu or option named for a language is in the File group or in the Display group, and the page holds no element with the test id `language-button`

#### Scenario: The Presentation button sits before the settings button
- **WHEN** the board is opened in English and then in French
- **THEN** the Presentation button is the button immediately to the left of the settings button in the Display group, it shows no visible text, its name and its tooltip are "Presentation" and then "Présentation", and it carries `aria-expanded="false"`

### Requirement: The grid and the magnet each have a switch in the settings panel

The system SHALL give the grid and the magnet a switch each in the settings panel of the Display group, after the four rule switches and before the guides switch (`alignment-guides`). Each switch SHALL be an icon button named for its setting in the language of the interface ("Show the grid" and "Snap to the grid" in English), SHALL show its state with its own on and off drawing and with `aria-checked`, SHALL show no word, SHALL have a tooltip, and SHALL be reachable and operable with the keyboard. The two switches SHALL be off at start, SHALL have pairwise different names and pairwise different on and off drawings, and SHALL be pairwise different from the four rule switches and from the guides switch. Pressing one SHALL change its own document setting only (see `grid-snap`), SHALL move no shape, and SHALL leave the other switches as they were.

#### Scenario: The two toggles are off at start
- **WHEN** the board is opened and the settings panel is unfolded
- **THEN** the grid switch and the snap switch are off, each exposed as `aria-checked="false"` and drawn with its off icon

#### Scenario: The grid switch shows its state with the icon
- **WHEN** the user presses the grid switch
- **THEN** its `aria-checked` value changes and its drawing changes, and no word appears

#### Scenario: The snap switch shows its state with the icon
- **WHEN** the user presses the snap switch
- **THEN** its `aria-checked` value changes and its drawing changes, and no word appears

#### Scenario: Every switch of the panel is a different control
- **WHEN** the board is opened and the settings panel is unfolded
- **THEN** every switch of the panel is pairwise different in name and in icon from the others, the four rule switches and the guides switch are on, and the grid and snap toggles are off

#### Scenario: Pressing a toggle leaves the other switches as they were
- **WHEN** the user presses the grid switch
- **THEN** the snap switch, the guides switch and the four rule switches keep their state

## MODIFIED Requirements

### Requirement: The toolbar shows icons, not text

The system SHALL show every command of the top bar as an icon button — the seven commands of the File group and the Presentation button and the settings button of the Display group, with the seven switches that the panel of the settings button holds (see "The top bar is split into a File group and a Display group") — every tile and every button of the palette, and the laser pointer toggle of the zoom cluster (see `zoom-controls`): New, Open, Save, Save As, Properties, Export, the Presentation button (see `presentation`), the settings button, the Base non-overlap switch, the member resize switch and the member scaling switch (see `base-non-overlap` and `shape-resize`), the shadows switch (see `shape-shadows`), the grid switch and the snap switch (see `grid-snap`), the guides switch (see `alignment-guides`) and the Help button (see `help-dialog`), the laser pointer toggle, which is not a tile, and the Legend button, the Cards button and the Import image button of the palette, which are buttons and not tiles (see "The palette is a side panel of tiles in family groups"). The New button SHALL sit immediately before the Open button, the Save As button SHALL sit immediately after the Save button, the Export button SHALL sit immediately after the Properties button, and the Help button SHALL sit immediately after the Export button. The Presentation button SHALL sit immediately before the settings button. The pictograms of the New, the Save As, the Properties, the Import image, the Export, the Help, the Presentation and the settings buttons SHALL come from the open-license set of `assets/pictos/`, recorded in the table of `assets/pictos/README.md`, like the other pictograms of the interface. No button SHALL show a visible word. Each button SHALL have an accessible name and a tooltip in the language of the interface, which name the command or the kind, and SHALL be reachable and operable with the keyboard (Tab, then Enter or Space). The tooltip SHALL appear when the pointer rests on the button or when it has the keyboard focus. The alert for a refused file is a message, not a command, and SHALL stay written.

#### Scenario: No button shows text
- **WHEN** the board is opened
- **THEN** no button of the two groups of the top bar, of the palette or of the laser pointer toggle contains visible text, and none of the switches of the settings panel does either once it is unfolded

#### Scenario: Every button has a name
- **WHEN** the board is opened in English
- **THEN** each button of the two groups of the top bar and of the palette has an accessible name, the names of the New, Open, Save, Save As, Properties and Export buttons are "New", "Open", "Save", "Save As", "Properties" and "Export", the name of the Import image button of the palette is "Import image", the Help button is named "Help", the Presentation button is named "Presentation", the settings button is named "Behavior settings", and the seven switches of the unfolded settings panel have different names

#### Scenario: The names follow the language
- **WHEN** the interface is in French and the user switches to English
- **THEN** the accessible names and the tooltips of the New, Open, Save, Save As, Properties and Export buttons, of the Import image button of the palette, of the Presentation button, of the settings button, of the seven switches of the unfolded panel and of the Help button change to English at once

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
- **THEN** the Export button is the button immediately to the right of Properties and the one immediately to the left of Help, its name is "Export" in English and "Exporter" in French, and it shows no visible text

#### Scenario: The Help button comes just after Export
- **WHEN** the board is opened
- **THEN** the Help button is the button immediately to the right of Export and the last button of the File group, its name is "Help" in English and "Aide" in French, and it shows no visible text

### Requirement: The remaining toolbar commands keep their behavior

The system SHALL keep the behavior of Open, Save and the Base non-overlap switch, and change only how they are shown, and SHALL give the settings panel of the Display group a switch for the member resize rule (`base-non-overlap`), a switch for the member scaling rule (`shape-resize`), a switch for the shadows (`shape-shadows`), then the grid switch and the snap switch (`grid-snap`) and then the guides switch (`alignment-guides`), in the order that "The Display group is one button that unfolds a panel of the behavior settings" states. A switch is pressed in the settings panel, which the user unfolds first; the scenarios below that press a switch start from the unfolded panel. The Save and Open buttons SHALL do what their keyboard shortcuts do (`document-file`) on each host: in the web build Save downloads a file and Open uses the browser's file chooser; in the desktop app they use the native dialogs of the shell and Save writes in place when the window has a file. The Save As button SHALL do what its keyboard shortcut and the File menu entry do (`document-file`, "Saving under another name"): in the web build it gives the same download as Save, and in the desktop app it always shows the native save dialog. Each switch SHALL expose its state to assistive technology (`aria-checked`) and show it with the icon itself, which differs between on and off, with no word; the four rule switches, the guides switch and the two toggles SHALL have pairwise different icons and pairwise different names. The Base switch is named for the Bases ("Bases do not overlap" in English), the member switch for the resize ("Resizing stops at other Bases" in English), the member scaling switch for its rule ("Scale members with the Base" in English), the shadows switch for its rule ("Shapes cast a shadow" in English) and the guides switch for its own ("Alignment guides" in English). The language is no longer a command of the top bar: it is chosen in the View menu of the desktop app and in the Properties dialog (`desktop-shell`, `document-properties`, `i18n`). Every command of the two groups and every switch of the panel SHALL keep its `data-testid`, and the File group SHALL sit at the top left of the board while the Display group sits at the top right (see "The top bar is split into a File group and a Display group").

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
- **THEN** the settings panel holds four rule switches with pairwise different names and pairwise different icons, all on, and pressing one leaves the other three as they were

#### Scenario: The guides switch shows its state with the icon
- **WHEN** the user presses the guides switch
- **THEN** its `aria-checked` value changes and its drawing changes, and no word appears

#### Scenario: The guides switch turns the guides off
- **WHEN** the user turns the guides switch off and drags a shape to an alignment with another shape
- **THEN** the shape does not snap, no guide is drawn, and the setting is stored in the document

## REMOVED Requirements

### Requirement: The palette is a side panel of tiles grouped by family

**Reason**: Replaced by "The palette is a side panel of tiles in family groups" (change `shadow-direction`, issue #176): the scenario "The palette shows the five groups in order" kept a name that contradicts its THEN lines, and the validator refuses a renamed scenario inside a MODIFIED requirement and the same requirement name in REMOVED and ADDED.

**Migration**: The requirement text and every scenario are kept word for word; only the requirement name, the scenario name listed in the design (D6) change, and the note "(the scenario keeps its name, ...)" is removed. No behavior changes. Tests named after the old requirement are renamed after the new one.

### Requirement: The top bar holds a File group and a Display group

**Reason**: Replaced by "The top bar is split into a File group and a Display group" (change `shadow-direction`, issue #176): the scenario "The Display group is one button" kept a name that contradicts its THEN lines, and the validator refuses a renamed scenario inside a MODIFIED requirement and the same requirement name in REMOVED and ADDED.

**Migration**: The requirement text and every scenario are kept word for word; only the requirement name, the scenario name listed in the design (D6) change, and the note "(the scenario keeps its name, ...)" is removed. No behavior changes. Tests named after the old requirement are renamed after the new one.

### Requirement: The grid and the magnet are two switches in the settings panel

**Reason**: Replaced by "The grid and the magnet each have a switch in the settings panel" (change `shadow-direction`, issue #176): the scenario "The six switches are six different controls" kept a name that contradicts its THEN lines, and the validator refuses a renamed scenario inside a MODIFIED requirement and the same requirement name in REMOVED and ADDED.

**Migration**: The requirement text and every scenario are kept word for word; only the requirement name, the scenario name listed in the design (D6) change, and the note "(the scenario keeps its name, ...)" is removed. No behavior changes. Tests named after the old requirement are renamed after the new one.
