# icon-toolbar Specification

## Purpose
Defines the toolbar made of icons instead of text, and the side palette that holds one tile per shape. With about twenty-five commands, icons grouped by family keep the editor usable and follow how the unFIX kit shows its shapes, as tiles (`unfix/15-kit-visuel-et-exemples.md`).

## Requirements

### Requirement: The toolbar shows icons, not text

The system SHALL show every command of the top bar as an icon button — the seven commands of the File group and the Agent skill button, the Presentation button, the Share button and the Lead the workshop button (both shown on an online board of a signed-in owner only) and the settings button of the Display group, with the seven switches that the panel of the settings button holds (see "The top bar is split into a File group and a Display group") — every tile and every button of the palette, and the laser pointer toggle of the zoom cluster (see `zoom-controls`): New, Open, Save, Save As, Properties, Export, the Agent skill button (see `agent-skill`), the Presentation button (see `presentation`), the Share button (see `sharing`), the Lead the workshop button (see `facilitation`), the settings button, the Base non-overlap switch, the member resize switch and the member scaling switch (see `base-non-overlap` and `shape-resize`), the shadows switch (see `shape-shadows`), the grid switch and the snap switch (see `grid-snap`), the guides switch (see `alignment-guides`) and the Help button (see `help-dialog`), the laser pointer toggle, which is not a tile, and the Legend button, the Cards button and the Import image button of the palette, which are buttons and not tiles (see "The palette is a side panel of tiles in family groups"). The New button SHALL sit immediately before the Open button, the Save As button SHALL sit immediately after the Save button, the Export button SHALL sit immediately after the Properties button, and the Help button SHALL sit immediately after the Export button. The Agent skill button SHALL sit immediately before the Presentation button. When the Share button and the Lead the workshop button are shown, the Share button SHALL sit immediately after the Presentation button, the Lead the workshop button immediately after the Share button and immediately before the settings button; when they are not shown, the Presentation button SHALL sit immediately before the settings button. The pictograms of the New, the Save As, the Properties, the Import image, the Export, the Help, the Agent skill, the Presentation, the Share, the Lead the workshop and the settings buttons SHALL come from the open-license set of `assets/pictos/`, recorded in the table of `assets/pictos/README.md`, like the other pictograms of the interface. No button SHALL show a visible word. Each button SHALL have an accessible name and a tooltip in the language of the interface, which name the command or the kind, and SHALL be reachable and operable with the keyboard (Tab, then Enter or Space). The tooltip SHALL appear when the pointer rests on the button or when it has the keyboard focus. The alert for a refused file is a message, not a command, and SHALL stay written.

#### Scenario: No button shows text
- **WHEN** the board is opened
- **THEN** no button of the two groups of the top bar, of the palette or of the laser pointer toggle contains visible text, and none of the switches of the settings panel does either once it is unfolded

#### Scenario: Every button has a name
- **WHEN** the board is opened in English
- **THEN** each button of the two groups of the top bar and of the palette has an accessible name, the names of the New, Open, Save, Save As, Properties and Export buttons are "New", "Open", "Save", "Save As", "Properties" and "Export", the name of the Import image button of the palette is "Import image", the Help button is named "Help", the Agent skill button is named "Agent skill", the Presentation button is named "Presentation", the settings button is named "Behavior settings", and the seven switches of the unfolded settings panel have different names

#### Scenario: The names follow the language
- **WHEN** the interface is in French and the user switches to English
- **THEN** the accessible names and the tooltips of the New, Open, Save, Save As, Properties and Export buttons, of the Import image button of the palette, of the Agent skill button, of the Presentation button, of the settings button, of the seven switches of the unfolded panel and of the Help button change to English at once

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

#### Scenario: The Agent skill button comes just before Presentation
- **WHEN** the board is opened in English and then in French
- **THEN** the Agent skill button is the first button of the Display group, immediately to the left of the Presentation button, it shows no visible text, and its name is "Agent skill" and then "Skill pour agent"

#### Scenario: The Lead the workshop button is an icon
- **GIVEN** a signed-in owner on its online board in English
- **WHEN** the board has joined
- **THEN** the Display group holds a button named "Lead the workshop" that shows no visible text, holds a pictogram that is not the crown of the avatar role button, carries `aria-pressed="false"`, and shows the tooltip "Lead the workshop" when the pointer rests on it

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

### Requirement: The Display group is one button that unfolds a panel of the behavior settings

The system SHALL replace the row of switches of the Display group by **one settings button**, named "Behavior settings" in English and "Réglages du comportement" in French, drawn with a magnet and a wrench pictogram together from the open-license set of `assets/pictos/` (recorded in the table of `assets/pictos/README.md`, never a Microsoft Office icon) and showing no visible word. The button SHALL carry `aria-expanded` (true while the panel is unfolded, false otherwise) and `aria-controls` naming the panel, an accessible name, a tooltip, and the `data-testid` `behavior-button`.

The button SHALL unfold a **settings panel** (`data-testid` `behavior-panel`, a group named like the button) that holds the seven switches of the former Display group, unchanged, from left to right in this order: the Base non-overlap switch, the member resize switch, the member scaling switch (see `base-non-overlap` and `shape-resize`), the shadows switch (see `shape-shadows`), the grid switch and the snap switch (see `grid-snap`) and the guides switch (see `alignment-guides`). Every switch SHALL keep its accessible name, its tooltip, its `data-testid`, its role and `aria-checked`, its on and off drawings and its effect, and the panel SHALL change no setting: a switch has the state the document gives it, whether the panel is folded or not. The editor binds no keyboard shortcut to any of the seven switches today, so none is lost or moved.

The panel SHALL unfold in three ways, and each one alone is enough: when the pointer enters the button (hover), when the button is pressed (click or tap, which SHALL unfold the panel and SHALL NOT fold it when it is already unfolded), and when the button takes the keyboard focus. The panel SHALL fold in four ways: when the pointer has left both the button and the panel for about 300 ms (a pointer that comes back to either within that delay SHALL keep the panel unfolded), when Escape is pressed while the focus is on the button or inside the panel, when the focus leaves both the button and the panel, and when a press lands outside both. A fold caused by Escape or by the pointer SHALL put the focus on the settings button when the focus was inside the panel, and putting it there SHALL NOT unfold the panel again. No gesture that needs a pointer SHALL be required: the keyboard (Tab, Enter or Space on the button, Tab inside the panel, Space on a switch) and a touch screen reach every switch with the focus and the click alone. The panel SHALL be drawn over the board, under the button and aligned with its right edge, SHALL NOT change the size or the position of the bar or of the palette, and SHALL be in the Tab path right after the settings button while it is unfolded and outside it while it is folded. Unfolding and folding the panel SHALL change nothing in the document, the selection, the armed tool, the camera or the history, and SHALL add no undo step. Under `prefers-reduced-motion: reduce` the panel SHALL appear and disappear with no animation.

#### Scenario: The settings button shows a magnet and a wrench
- **WHEN** the board is opened
- **THEN** the settings button shows one pictogram made of a magnet and a wrench, no visible text, an accessible name "Behavior settings", a tooltip with the same name when the pointer rests on it, `aria-expanded="false"` and an `aria-controls` that names the settings panel

#### Scenario: Hover unfolds the panel
- **WHEN** the pointer enters the settings button
- **THEN** the settings panel is shown under the button, `aria-expanded` is `true`, and the seven switches are visible

#### Scenario: Click unfolds the panel
- **WHEN** the user taps the settings button on a touch screen, where no hover and no focus-by-Tab comes first
- **THEN** the settings panel is shown and `aria-expanded` is `true`, and a press with the mouse unfolds it as well

#### Scenario: A click on an unfolded panel does not fold it
- **WHEN** the pointer rests on the settings button and unfolds the panel, and the user presses the button
- **THEN** the panel is still shown and `aria-expanded` is still `true`

#### Scenario: Keyboard focus unfolds the panel
- **WHEN** the user presses Tab until the settings button has the focus
- **THEN** the settings panel is shown, `aria-expanded` is `true`, and the next Tab reaches the Base non-overlap switch, the first switch of the panel

#### Scenario: The panel folds when the pointer leaves
- **WHEN** the panel is unfolded by the hover and the pointer leaves the button and the panel
- **THEN** the panel is still shown at once, and it is folded about 300 ms later, with `aria-expanded` back to `false`

#### Scenario: The pointer can travel from the button to the panel
- **WHEN** the panel is unfolded and the pointer goes from the button to a switch of the panel, crossing the gap between them
- **THEN** the panel stays unfolded all along

#### Scenario: Escape folds the panel
- **WHEN** the panel is unfolded, the focus is on a switch of the panel and the user presses Escape
- **THEN** the panel is folded, the focus is on the settings button, the panel is not unfolded again by that, and the document and the history are unchanged

#### Scenario: Moving the focus away folds the panel
- **WHEN** the panel is unfolded by the keyboard focus and the user presses Tab until the focus leaves the last switch
- **THEN** the panel is folded, and the focus is on the control that follows in the page

#### Scenario: A press outside folds the panel
- **WHEN** the panel is unfolded and the user presses on the board
- **THEN** the panel is folded

#### Scenario: Every former switch is in the panel with its state
- **WHEN** the panel is unfolded on a new document
- **THEN** it holds seven switches, in the order Base non-overlap, member resize, member scaling, shadows, grid, snap and guides, with the names and the test ids they had, the first four and the guides switch on and the grid and snap switches off, and the Help button is not among them

#### Scenario: A switch keeps its state when the panel folds and unfolds
- **WHEN** the user unfolds the panel, turns the grid switch on and the shadows switch off, folds the panel with Escape and unfolds it again
- **THEN** the grid switch is on, the shadows switch is off, the other five keep their state, and the settings of the document hold the same values

#### Scenario: A switch is operable with the keyboard
- **WHEN** the focus is on the grid switch inside the unfolded panel and the user presses Space
- **THEN** the grid switch is on and drawn with its on icon, the panel is still unfolded, and pressing Space again turns it off

#### Scenario: Enter on the settings button unfolds the panel
- **WHEN** the focus is on the settings button, the panel is folded by Escape, and the user presses Enter
- **THEN** the panel is unfolded again

#### Scenario: The panel moves nothing
- **WHEN** the panel is unfolded and folded
- **THEN** the bounding boxes of the File group, of the Display group and of the palette are the same before, during and after, and the panel lies inside the page

#### Scenario: Unfolding and a switch are no undo step
- **WHEN** a shape is created, the user unfolds the panel, turns a switch off and folds the panel, and then presses undo
- **THEN** the undo removes the shape, and the switch is still off

#### Scenario: Reduced motion shows the panel with no animation
- **WHEN** the system asks for reduced motion and the panel is unfolded
- **THEN** the panel has no transition or animation and is fully drawn at once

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

### Requirement: The Frame tile shows a dashed rectangle

The system SHALL draw the Frame tile as a small frame: a rectangle of the ratio 16:9 with no fill, outlined with a dashed line in the blue of the interface `#2f80ed`, with a short bar of the same blue above its top left corner standing for the name, and no visible word, so that the tile is told apart from the Shapes tiles and from the Post-it. The drawing SHALL be the figure the page draws for the kind, kept with the figures of the other tiles, and SHALL NOT be taken from a Microsoft Office icon set. The tile SHALL have an accessible name and a tooltip in the language of the interface (see `i18n`), SHALL carry the test id of its kind as every tile does, and SHALL be reachable and operable with the keyboard (Tab, then Enter or Space).

#### Scenario: The Frame tile shows a dashed blue rectangle
- **WHEN** the board is opened
- **THEN** the Frame tile shows a rectangle with no fill, a dashed outline in `#2f80ed` and a bar above its top left corner, with no visible text

#### Scenario: The Frame tile works with the keyboard
- **WHEN** the focus is on the Frame tile and the user presses Enter, then clicks the empty canvas
- **THEN** one frame is created at its default size and no tile is pressed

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

### Requirement: The top bar is split into a File group and a Display group

The system SHALL split the top bar into two groups that keep the look of the bar they come from — icon-only buttons, an accessible name and a tooltip in the language of the interface, the same `data-testid` on every button, and the keyboard path — and SHALL keep every command they hold unchanged in behaviour.

A **File group** SHALL sit at the top left of the page, 12 screen pixels from its left and top edges, and SHALL hold the commands that act on the document and the Help command: exactly New, Open, Save, Save As, Properties, Export and Help, in that order, from left to right, with Help at the far right of the group, and, on a page joined to an online board as a signed-in owner (a co-owner included), the Templates command between Export and Help (see `page-template-use`), and no other command today (see `document-file`, "Saving under another name", for the Save As command, `document-properties` for the Properties command, `export` for the Export command and `help-dialog` for the Help command). The Import image command is not in this group: it is a button of the Facilitation tools group of the palette (see "The palette is a side panel of tiles in family groups" and `image-import`). The group SHALL be built from one ordered list of commands rather than a fixed row, so that the commands of later changes join it between Export and Help without changing the group.

A **Display group** SHALL sit at the top right of the page, 12 screen pixels from its top edge and, when no list of participants is shown, from its right edge, and SHALL hold, from left to right: the Agent skill button, which opens the Agent skill dialog in the desktop app and is disabled in the web build (see `agent-skill`), the Presentation button, which opens and closes the Presentation panel (see "The Presentation button opens the Presentation panel" in `presentation`), on an online board of a signed-in owner only the Share button, which opens the Share dialog (see `sharing`), and the Lead the workshop toggle (see `facilitation`), and the settings button, which unfolds a panel holding the seven document switches (see "The Display group is one button that unfolds a panel of the behavior settings"), the settings button staying at the far right of the group: three buttons on a local document, five for a signed-in owner online, and the Agent skill button alone for a guest or a reader, who has no document settings (see `sharing`, "A guest or a reader has no access to the document settings"). The group SHALL hold no Help command, no account button, no switch outside that panel and no language control: the language of the document is chosen in the View menu of the desktop app and in the Properties dialog, and nowhere else (see `i18n`).

On an online board, the list of the participants (see `presence`) SHALL end the row at the right edge, 12 screen pixels from the right edge of the page, with the Display group directly left of it (no other control and at most 8 screen pixels between them), and the status "Following <name>" (see `facilitation`), when shown, directly left of the Display group: the Display group SHALL never sit away from the right end of the bar. The two groups SHALL NOT overlap each other, SHALL NOT be moved by a pan or a zoom of the board, and SHALL NOT sit over the palette. Each group SHALL be a toolbar with an accessible name in the language of the interface: "File" and "Display" in English, "Fichier" and "Affichage" in French. A window SHALL show both groups whole at every width: when one row cannot hold them side by side, the Display group SHALL wrap under the File group and the palette SHALL start below the bar, so that no button of either group is cut, hidden, scrolled out of reach or drawn over a tile of the palette. The keyboard path SHALL cross the two groups in the reading order of the page: Tab SHALL go through the buttons of the File group in their order, the Help button last, then to the Agent skill button, to the Presentation button, to the Share button and the Lead the workshop button when they are shown, and then to the settings button, then to the participants' list when it is shown, and the alert of a refused file, when it is shown, SHALL come between the File group and the Display group in that path.

#### Scenario: The File group holds its seven commands in order
- **WHEN** the board is opened
- **THEN** the group at the top left holds exactly seven buttons, and they are, from left to right, New, Open, Save, Save As, Properties, Export and Help, with no other command between them, and the Import image button is not among them

#### Scenario: Help is the last button of the File group
- **WHEN** the board is opened
- **THEN** the Help button is the last button of the File group, immediately right of the Export button, and no other control of the group follows it

#### Scenario: The Display group holds the Presentation button and the settings button
- **WHEN** the board is opened
- **THEN** the group at the top right holds exactly three buttons, the Agent skill button, the Presentation button and then the settings button at the far right, no switch is visible in the page, and the group holds no Help button

#### Scenario: The two groups sit in the top corners
- **WHEN** a local board is opened
- **THEN** the left and top edges of the File group are 12 screen pixels from the left and top edges of the page, the right and top edges of the Display group are 12 screen pixels from the right and top edges of the page, the two groups do not overlap, and neither covers the palette

#### Scenario: Both groups stay visible in a narrow window
- **WHEN** the window is 440 by 360 and the board is opened (with the Agent skill button the bar fits on one row from about 414 pixels, the exact width measured at apply, see design D9 of `agent-skill`)
- **THEN** both groups are whole inside the page, side by side on one row, and every button of them is visible

#### Scenario: The Display group wraps under the File group
- **WHEN** the window is 400 by 360 and the board is opened (under the one-row width measured at apply, see design D9 of `agent-skill`)
- **THEN** the Display group is under the File group, both are whole inside the page with no button cut or hidden, and the palette starts below both groups with no tile covered

#### Scenario: The unfolded panel stays whole in a narrow window
- **WHEN** the window is 320 by 360 and the user unfolds the settings panel (the panel is 262 pixels wide, see design D7)
- **THEN** the panel is whole inside the page, none of its seven switches is cut or hidden, and the layout of the bar and the position of the palette are as they were with the panel folded

#### Scenario: The keyboard path crosses both groups
- **WHEN** the focus is on the Save button and the user presses Tab, and then Tab again six times
- **THEN** the focus reaches the Save As button first, then the Properties button, then the Export button, then the Help button, then the Agent skill button, then the Presentation button, then the settings button, with no other control between the Save button and the Save As button, between the Save As button and the Properties button, between the Properties button and the Export button, between the Export button and the Help button, between the Help button and the Agent skill button, between the Agent skill button and the Presentation button, or between the Presentation button and the settings button

#### Scenario: The two groups are named in the language
- **WHEN** the board is opened in French and the user switches to English
- **THEN** the group at the top left is named "Fichier" and then "File", and the group at the top right is named "Affichage" and then "Display"

#### Scenario: The top bar has no language control
- **WHEN** the board is opened
- **THEN** no button, menu or option named for a language is in the File group or in the Display group, and the page holds no element with the test id `language-button`

#### Scenario: The Presentation button sits before the settings button
- **WHEN** the board is opened in English and then in French
- **THEN** the Presentation button is the button immediately to the left of the settings button in the Display group, it shows no visible text, its name and its tooltip are "Presentation" and then "Présentation", and it carries `aria-expanded="false"`

#### Scenario: The Display group of an online owner holds Share and Lead after Presentation
- **GIVEN** a signed-in owner on its online board in English
- **WHEN** the board has joined
- **THEN** the Display group holds exactly five buttons, from left to right "Agent skill", "Presentation", "Share", "Lead the workshop" and "Behavior settings", and the File group holds exactly New, Open, Save, Save As, Properties, Export, Templates and Help, in that order, with no Share button

#### Scenario: A guest's Display group holds neither Share nor Lead
- **GIVEN** a signed-in owner and a guest on the same online board
- **WHEN** the guest's page has joined
- **THEN** the guest's Display group holds exactly the button "Agent skill" (the Presentation and settings buttons are document settings, which a guest does not have, see `sharing`), and no button named "Share" or "Lead the workshop"

#### Scenario: The Display group sits next to the avatars at the right edge
- **GIVEN** a signed-in owner and a guest on the same online board, the window 1280 by 800
- **WHEN** both pages have joined
- **THEN** on each page the right edge of the list of participants is 12 screen pixels from the right edge of the page, the right edge of the Display group is at most 8 screen pixels left of the left edge of the list, the two share the same row, and no control sits between them

#### Scenario: The keyboard path of an online owner crosses Share and Lead
- **GIVEN** a signed-in owner on its online board
- **WHEN** the focus is on the Presentation button and the user presses Tab three times
- **THEN** the focus reaches the Share button, then the Lead the workshop button, then the settings button, with no other control between them

#### Scenario: The File group of a signed-in owner holds Templates before Help
- **GIVEN** a signed-in owner on its online board in English, then in French
- **WHEN** the board has joined
- **THEN** the button immediately left of Help in the File group is named "Templates", then "Modèles", it shows no visible text, its tooltip is its name, and the focus moves from the Export button to it and then to the Help button with Tab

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

### Requirement: The page has a base font

The page SHALL set one base font, the system stack `system-ui, sans-serif`, on its root, so that every control that does not set its own font (the buttons of the top bar, the account menu, the follow status, the screens of an online board) is written in it and none falls back to the browser's default serif font. The text of the shapes keeps the fonts of `text-style`.

#### Scenario: No control of the top bar is written in a serif font
- **GIVEN** a signed-in owner on its online board, Lead the workshop pressed so that a guest's page shows "Following <name>"
- **WHEN** the owner opens the account menu from its own avatar
- **THEN** the computed `font-family` of the page's root, of every button of the top bar, of the account menu and of its field, and of the guest's follow status starts with `system-ui`, and none is a serif font

#### Scenario: A local board has the base font
- **WHEN** a local board is opened
- **THEN** the computed `font-family` of the body starts with `system-ui`

### Requirement: The palette offers the families of the tool set of the current page

The system SHALL draw in the palette only the tiles and the buttons of the families that the tool set of the current page offers in the column of the session (see "Each page has a tool set of four families in two columns" in `pages`): the Owner column on a local document and for an online owner, the Participants column for a guest. A hidden **unFIX** family SHALL remove the tiles of the Base and Turf, Crews, Forums, Avatars and Annotations groups and the Legend and Cards buttons; a hidden **Common** family the Post-it tile, the Text tile and the Import image button; a hidden **Diagram** family the tiles of the Shapes group; a hidden **Presentation** family the Frame tile. The tiles and buttons that remain SHALL keep their groups, their order and their layout of "The palette is a side panel of tiles in family groups", a button following the last tile its group still shows. A group left with no tile and no button SHALL NOT be drawn, neither its name nor its separation; a palette left with no group SHALL NOT be drawn at all. The palette SHALL follow the tool set at once: a switch of the Tools dialog, an undo or a redo of it, a remote change of it, a switch of page and the join of an online board SHALL redraw it with no reload. When the unFIX family becomes hidden while the cards dialog is open, the cards dialog SHALL close.

#### Scenario: Hiding unFIX leaves the Common, Diagram and Presentation tools
- **WHEN** the current page of a local document hides the unFIX family in its Owner column
- **THEN** the palette holds two groups, Facilitation tools then Shapes, the first holding the Post-it, the Text and the Frame tiles and then the Import image button, and the palette shows 9 tiles in all

#### Scenario: Hiding Common leaves the Legend and Cards buttons after the Frame tile
- **WHEN** the current page of a local document hides the Common family in its Owner column
- **THEN** the palette shows 33 tiles, the Facilitation tools group holds the Frame tile and then the Legend and Cards buttons, and no Import image button is shown

#### Scenario: Hiding Diagram removes the Shapes group
- **WHEN** the current page of a local document hides the Diagram family in its Owner column
- **THEN** the palette shows six groups, from Base and Turf to Facilitation tools, and 29 tiles

#### Scenario: Hiding Presentation removes the Frame tile
- **WHEN** the current page of a local document hides the Presentation family in its Owner column
- **THEN** the palette shows 34 tiles, and the Legend button follows the Text tile

#### Scenario: Hiding unFIX closes the cards dialog
- **WHEN** the cards dialog is open and the user turns the unFIX switch of the Owner column off in the Tools dialog of the current page and closes the Tools dialog
- **THEN** the cards dialog is closed and no Cards button is shown

#### Scenario: The palette follows an undo of the tool set
- **WHEN** the user turns the Diagram switch of the Owner column off in the Tools dialog of the current page, closes the dialog and the page list, and presses undo once
- **THEN** the palette shows the Shapes group again

### Requirement: Hiding a family disarms its armed tool

The system SHALL disarm the armed creation tool when the tool set of the current page stops offering its family to the session — by a switch of the Tools dialog, an undo or a redo, a remote change or a switch of page (see "Switching the current page" in `pages`) — and SHALL then mark no tile as pressed. The family of a tool SHALL be the family of its tile: unFIX for a Base, a Turf, a Crew, a Forum, an avatar, a star, a lifecycle badge and a teaming option; Common for the Post-it and the Text; Diagram for the free shapes; Presentation for the Frame. Disarming SHALL change nothing in the document, the selection or the history. A tool of a family that stays offered SHALL stay armed. A gesture that is running SHALL NOT be cut by a remote change of the tool set: it ends as it would have.

#### Scenario: Hiding the family of the armed tool disarms it
- **WHEN** the user arms the rectangle tool, opens the Tools dialog of the current page, turns the Diagram switch of the Owner column off, closes the dialog and the page list, and clicks the empty board
- **THEN** no tile is pressed, no rectangle is created, and the history holds the one step of the switch

#### Scenario: Hiding another family keeps the tool armed
- **WHEN** the user arms the Post-it tool, turns the Diagram switch of the Owner column off in the Tools dialog of the current page, closes the dialog and the page list, and clicks the empty board
- **THEN** a Post-it is created at the click

#### Scenario: An undo that hides the family of the armed tool disarms it
- **WHEN** the user turns the Diagram switch of the Owner column off and on again in the Tools dialog of the current page, closes the dialog and the page list, arms the rectangle tool and presses undo once
- **THEN** no tile is pressed, the palette shows no Shapes group, and a click on the empty board creates nothing

#### Scenario: A tool of a hidden family cannot be armed
- **GIVEN** the current page hides the Diagram family in the column of the session
- **WHEN** the core is asked to arm the rectangle tool
- **THEN** no tool is armed

### Requirement: Hiding the Diagram family hides the connection handles

The system SHALL draw no connection handle (see `connectors`, "A selected element shows four connection handles") while the tool set of the current page does not offer the Diagram family to the session, and a press where a connection handle would be SHALL then act as a press on that place of the board without a handle. The end handles of a selected connector, the editing of the path and of the label of an existing connector, and the moving of a connector SHALL stay as they are.

#### Scenario: No connection handle without the Diagram family
- **WHEN** the current page of a local document hides the Diagram family in its Owner column and the user selects a rectangle alone
- **THEN** no connection handle is drawn, and the resize handles of the rectangle are drawn

#### Scenario: A drag from the place of a handle draws no connector
- **WHEN** the current page hides the Diagram family in its Owner column, a rectangle of 160 by 100 at (100, 100) is the only selected shape at 100 % zoom, and the user drags from (274, 150) to (500, 400)
- **THEN** the page holds no connector

#### Scenario: An existing connector stays editable without the Diagram family
- **WHEN** the current page holds a connector between two rectangles and hides the Diagram family in its Owner column, and the user selects the connector and drags its free end 100 pixels to the right
- **THEN** the two end handles of the connector were drawn and its end moved by 100 units

### Requirement: Existing elements stay editable whatever the tool set

The system SHALL keep every element of a page selectable and editable within the rights of the role whatever the tool set of the page: selecting, moving, resizing, turning, editing the text, the style toolbars and toolbars of a kind (`base-toolbar`, `shape-toolbar`), the context menu, copy, cut, paste, duplicate and delete SHALL act on an element of a hidden family as they do with the family offered, and a paste or a duplicate of an element of a hidden family SHALL create it. The tool set SHALL hide creation tools and SHALL NOT be enforced as a permission.

#### Scenario: A Crew bar stays editable with unFIX hidden
- **WHEN** the current page holds a Crew bar, hides the unFIX family in its Owner column, and the user double clicks the Crew bar, types "Payments" and clicks the empty board
- **THEN** the Crew bar holds "Payments"

#### Scenario: A rectangle of a hidden family is duplicated
- **WHEN** the current page holds a rectangle and hides the Diagram family in its Owner column, and the user selects the rectangle and presses Cmd+D on macOS or Ctrl+D elsewhere
- **THEN** the page holds two rectangles

### Requirement: A tablet's Post-it button follows the Common family

The system SHALL show the "Post-it" button of the touch toolbar of a tablet (see `touch-input`, "A tablet has a minimal touch toolbar") only while the tool set of the current page offers the Common family to the session; the "Edit text", "Undo" and "Redo" buttons SHALL stay whatever the tool set.

#### Scenario: The Post-it button goes with the Common family
- **GIVEN** a tablet page of a local document whose current page hides the Common family in its Owner column
- **WHEN** the board is shown
- **THEN** the touch toolbar holds the Edit text, Undo and Redo buttons and no Post-it button

### Requirement: The laser pointer and the Hand tool do not follow the tool set

The system SHALL keep the laser pointer toggle and the Hand tool button of the zoom cluster (see `zoom-controls`) whatever the tool set of the current page, for every role that has them today.

#### Scenario: The laser pointer stays with every family hidden
- **WHEN** the current page of a local document hides the four families in its Owner column and the user presses the laser pointer toggle and moves the pointer over the board
- **THEN** the laser pointer mode is on and its trail is drawn

### Requirement: A reader is offered no palette

A page joined to an online board as a reader, and a page in a view-only mode (the phone class), SHALL be offered no family whatever the tool set: no tile, no Legend button, no Cards button, no Import image button, no Presentation button, no connection handle and no touch toolbar. The palette SHALL not be drawn at all for a reader: no Facilitation tools group left alone, no empty panel. A phone SHALL keep showing no palette.

#### Scenario: A reader sees no creation tool
- **GIVEN** a signed-in owner on its board of one page offering every family, and a reader who joined with the reader link
- **WHEN** the reader's page shows the board and the reader clicks a rectangle of the page
- **THEN** the reader's palette shows no tile and no Import image button, and the reader's page draws no connection handle

#### Scenario: A reader's palette is not drawn
- **GIVEN** a signed-in owner on its board of one page offering every family, and a reader who joined with the reader link
- **WHEN** the reader's page shows the board
- **THEN** the reader's page draws no palette, no Facilitation tools group, no Legend button and no Cards button, and the cards dialog is not open

#### Scenario: A reader's palette is not drawn when the unFIX family is hidden
- **GIVEN** a signed-in owner on its board of one page whose tool set hides the unFIX family in both columns, and a reader who joined with the reader link
- **WHEN** the reader's page shows the board
- **THEN** the reader's page draws no palette, no Legend button and no Cards button

### Requirement: A reader keeps what it reads and moves with

A reader SHALL still see the legend and the cards already placed on the board, which are shapes like the others: only the buttons that insert or find them are gone. It SHALL still switch among its pages, zoom and pan, select existing elements as before, and the zoom cluster SHALL keep what it shows a reader today. A guest and an owner SHALL be unchanged: the tool set of the page still decides which of the Legend and Cards buttons they are offered (see `pages`).

#### Scenario: A reader still sees the legend and the cards of the board
- **GIVEN** a signed-in owner on its board of one page who pressed the Legend button and added one card from the cards dialog, and a reader who joined with the reader link
- **WHEN** the reader's page shows the board
- **THEN** the reader's page draws the legend and the card, and draws no palette

#### Scenario: A reader keeps its page list and its zoom cluster
- **GIVEN** a signed-in owner on its board of the pages "Today" and "Target", and a reader who joined with the reader link
- **WHEN** the reader's page shows the board, and the reader chooses "Target" in the page list
- **THEN** the reader's page shows "Target", the zoom cluster is drawn with the Hand tool button, and the page draws no palette

#### Scenario: A guest keeps the Legend and Cards buttons its tool set offers
- **GIVEN** a signed-in owner on its board of one page offering every family, and a guest who joined with the guest link
- **WHEN** the guest's page shows the board, and the owner then turns the unFIX switch of the Participants column off in the Tools dialog of the page
- **THEN** the guest's palette first holds the Legend and the Cards buttons in its Facilitation tools group, and after the owner's change holds neither

### Requirement: The lost connection is not a view-only mode

The lost-connection read-only state of `online-client` is not a view-only mode for the rules of the palette: the session SHALL keep its column, and so its palette, while it reconnects.

#### Scenario: A guest keeps its palette while it reconnects
- **GIVEN** a signed-in owner on its board of one page offering every family, and a guest who joined with the guest link
- **WHEN** the guest's connection to the server is lost and the page shows its read-only state
- **THEN** the guest's palette is still drawn with the groups its tool set offers until the connection is back
