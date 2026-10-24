# icon-toolbar Specification

## Purpose
Defines the toolbar made of icons instead of text, and the side palette that holds one tile per shape. With about twenty-five commands, icons grouped by family keep the editor usable and follow how the unFIX kit shows its shapes, as tiles (`unfix/15-kit-visuel-et-exemples.md`).

## Requirements

### Requirement: The toolbar shows icons, not text

The system SHALL show every command of the toolbar as an icon button: Open, Save, the Base non-overlap switch, the member resize switch, the member scaling switch (see `base-non-overlap` and `shape-resize`), the shadows switch (see `shape-shadows`) and the language control, and every tile of the palette. No button SHALL show a visible word, except that the menu of the language control lists the names of the languages in their own language. Each button SHALL have an accessible name and a tooltip in the language of the interface, which name the command or the kind, and SHALL be reachable and operable with the keyboard (Tab, then Enter or Space). The tooltip SHALL appear when the pointer rests on the button or when it has the keyboard focus. The alert for a refused file is a message, not a command, and SHALL stay written.

#### Scenario: No button shows text
- **WHEN** the board is opened
- **THEN** no button of the toolbar or of the palette contains visible text

#### Scenario: Every button has a name
- **WHEN** the board is opened in English
- **THEN** each button of the toolbar and of the palette has an accessible name, and the names of the Open and Save buttons are "Open" and "Save", and the four switches have different names

#### Scenario: The names follow the language
- **WHEN** the interface is in French and the user switches to English
- **THEN** the accessible names and the tooltips of the Open, Save, the four switches and the language button change to English at once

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

### Requirement: The palette is a side panel of tiles grouped by family

The system SHALL show the palette as a panel along the left edge of the board, below the toolbar, with one tile per defined kind and, as the norm says for the kit, no text on it. The tiles SHALL be grouped by family in this order, with a visible separation between families: Base (four tiles), Forum (ten), Turf (one), Crew (seven), Avatar (one), Note (two: the Post-it, then the Text). Within a family the tiles SHALL follow the order of the layer ranks of the definitions, then the order of the table. The tiles SHALL be laid out on two columns. The panel SHALL scroll vertically when the window is too short to show it all, and SHALL NOT cover the formatting toolbar of a text. Pressing a tile SHALL arm the creation tool of its kind and mark the tile as pressed, with the same rules as before (one tool at a time, a click creates, Escape disarms: see `shape-lifecycle`).

#### Scenario: The palette lists every kind in groups
- **WHEN** the board is opened
- **THEN** the palette shows 25 tiles, in the order Base (4), Forum (10), Turf (1), Crew (7), Avatar (1), Note (2: the Post-it then the Text)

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

### Requirement: A tile looks like its shape

The system SHALL draw each tile as a small version of its kind, so that the shape is recognized without text, as the kit does with its tiles (section 2 of `unfix/15-kit-visuel-et-exemples.md`): a Base tile as a circle with the outline pattern of its type and the house; a Crew tile as a rounded square in the fill of its type with a black outline and its pictogram; a Forum tile as a white rounded square with the double outline of its type and its tinted pictogram; a Turf tile as a grey square with the fence; a Post-it tile as a pale yellow square. The four Base tiles SHALL be different from one another, and the ten Forum tiles SHALL be different from one another.

#### Scenario: A Crew tile has the fill of its type
- **WHEN** the board is opened
- **THEN** the Capability Crew tile shows the fill `#fa5a5a` and the Facilitation Crew tile shows `#715afa`

#### Scenario: A Base tile shows the outline of its type
- **WHEN** the board is opened
- **THEN** the Fully Integrated Base tile has a solid outline and the Fully Segregated Base tile has a dotted one

#### Scenario: The Base tiles differ
- **WHEN** the board is opened
- **THEN** the four Base tiles are four different drawings

#### Scenario: A Forum tile shows the rim of its type
- **WHEN** the board is opened
- **THEN** the Regional Forum tile is white with a rim `#c3fdbb`

#### Scenario: The Forum tiles differ
- **WHEN** the board is opened
- **THEN** the ten Forum tiles are ten different drawings

### Requirement: The toolbar commands keep their behavior

The system SHALL keep the behavior of Open, Save, the Base non-overlap switch and the language control, and change only how they are shown, and SHALL add a second switch, for the member resize rule (`base-non-overlap`), a third switch, for the member scaling rule (`shape-resize`), and a fourth switch, for the shadows (`shape-shadows`), next to the first two. The Save and Open buttons SHALL do what their keyboard shortcuts do (`document-file`) on each host: in the web build Save downloads a file and Open uses the browser's file chooser; in the desktop app they use the native dialogs of the shell and Save writes in place when the window has a file. The toolbar SHALL have no button for Save As. Each switch SHALL expose its state to assistive technology (`aria-checked`) and show it with the icon itself, which differs between on and off, with no word; the four switches SHALL have pairwise different icons and pairwise different names. The Base switch is named for the Bases ("Bases do not overlap" in English), the member switch for the resize ("Resizing stops at other Bases" in English), the member scaling switch for its rule ("Scale members with the Base" in English) and the shadows switch for its rule ("Shapes cast a shadow" in English). The language control SHALL be an icon button that opens a menu with the languages; choosing a language SHALL take effect at once, close the menu, and keep the document, the selection, the armed tool, the camera and an open text exactly as they were (`i18n`). Escape or a press outside SHALL close the menu without changing the language. The toolbar SHALL stay at the top left of the board.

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
- **THEN** the toolbar holds four switches with pairwise different names and pairwise different icons, all on, and pressing one leaves the other three as they were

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

### Requirement: The avatar tile shows the default smiley

The system SHALL draw the avatar tile as a small Member avatar: a white disc with the default smiley ("grinning-face") on it, with no text, like the other tiles that show a small version of their shape. The tile SHALL be named "Avatar" in French and in English, and the family SHALL be named "Avatars" in both.

#### Scenario: The avatar tile shows the default face
- **WHEN** the board is opened
- **THEN** the avatar tile shows a white disc with the "grinning-face" smiley

#### Scenario: The avatar tile has a name
- **WHEN** the board is opened in French and then in English
- **THEN** the avatar tile is named "Avatar" in both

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
