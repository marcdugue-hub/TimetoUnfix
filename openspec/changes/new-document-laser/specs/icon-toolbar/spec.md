# Spec Delta

## MODIFIED Requirements

### Requirement: The toolbar shows icons, not text

The system SHALL show every command of the toolbar as an icon button: New, Open, Save, the Base non-overlap switch, the member resize switch, the member scaling switch (see `base-non-overlap` and `shape-resize`), the shadows switch (see `shape-shadows`) and the language control, and every tile of the palette, the laser pointer tile included. The New button SHALL sit immediately before the Open button. The pictogram of the New button SHALL come from the open-license set of `assets/pictos/`, recorded in the table of `assets/pictos/README.md`, like the other pictograms of the interface. No button SHALL show a visible word, except that the menu of the language control lists the names of the languages in their own language. Each button SHALL have an accessible name and a tooltip in the language of the interface, which name the command or the kind, and SHALL be reachable and operable with the keyboard (Tab, then Enter or Space). The tooltip SHALL appear when the pointer rests on the button or when it has the keyboard focus. The alert for a refused file is a message, not a command, and SHALL stay written.

#### Scenario: No button shows text
- **WHEN** the board is opened
- **THEN** no button of the toolbar or of the palette contains visible text

#### Scenario: Every button has a name
- **WHEN** the board is opened in English
- **THEN** each button of the toolbar and of the palette has an accessible name, the names of the New, Open and Save buttons are "New", "Open" and "Save", and the four switches have different names

#### Scenario: The names follow the language
- **WHEN** the interface is in French and the user switches to English
- **THEN** the accessible names and the tooltips of the New, Open and Save buttons, the four switches and the language button change to English at once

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

The system SHALL show the palette as a panel along the left edge of the board, below the toolbar, with one tile per defined kind (25 shape tiles) and, as the norm says for the kit, no text on it. The shape tiles SHALL be grouped by family in this order, with a visible separation between families: Base (four tiles), Forum (ten), Turf (one), Crew (seven), Avatar (one), Note (two: the Post-it, then the Text). After the six families a group of its own SHALL hold the laser pointer tile, which is not a kind (see "The laser pointer tile has a group of its own"). Within a family the tiles SHALL follow the order of the layer ranks of the definitions, then the order of the table. The shape tiles SHALL be laid out on two columns. The panel SHALL scroll vertically when the window is too short to show it all, and SHALL NOT cover the formatting toolbar of a text. Pressing a shape tile SHALL arm the creation tool of its kind and mark the tile as pressed, with the same rules as before (one tool at a time, a click creates, Escape disarms: see `shape-lifecycle`).

#### Scenario: The palette lists every kind in groups
- **WHEN** the board is opened
- **THEN** the palette shows 25 shape tiles, in the order Base (4), Forum (10), Turf (1), Crew (7), Avatar (1), Note (2: the Post-it then the Text), and then the laser pointer tile in its own group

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
- **WHEN** the user presses the avatar tile
- **THEN** that tile is pressed and no other tile is pressed

## ADDED Requirements

### Requirement: The laser pointer tile has a group of its own

The system SHALL show the laser pointer tile in the palette in a group of its own, after the six families, below the Note group that holds the Post-it and the Text, in the same panel and with the same visible separation from the Note group as between the families. The group SHALL hold this single tile. The tile SHALL be a toggle: it keeps a pressed state exposed to assistive technology (`aria-pressed`), and pressing it turns the mode on or off (see `laser-pointer`). Its pictogram SHALL be an open-license icon of the pointer recorded in `assets/pictos/README.md` with its set and its license, it SHALL be drawn on a tile like the other tiles and hold no word, and its accessible name and tooltip SHALL be "Laser pointer" in English and "Pointeur laser" in French. The group SHALL be named "Presentation" in English and "Présentation" in French. The tile SHALL NOT be a shape kind: it SHALL NOT come from the definitions, SHALL NOT be one of the 25 shape tiles, SHALL NOT arm a creation tool, and pressing it SHALL add nothing to the table of definitions, the document or the file. The palette SHALL keep its two columns and its scrolling, and the laser tile SHALL be reachable by scrolling in a short window like the other tiles.

#### Scenario: The laser tile closes the palette
- **WHEN** the board is opened
- **THEN** the laser tile is in the last group of the palette, below the Note group, and that group holds the laser tile alone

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
