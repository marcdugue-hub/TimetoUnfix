# Spec Delta

## RENAMED Requirements

- FROM: `### Requirement: The grid and the magnet are two switches in the toolbar`
- TO: `### Requirement: The grid and the magnet are two switches in the settings panel`

## MODIFIED Requirements

### Requirement: The toolbar shows icons, not text

The system SHALL show every command of the top bar as an icon button — the seven commands of the File group and the settings button of the Display group, with the seven switches that its panel holds (see "The top bar holds a File group and a Display group") — every tile and every button of the palette, and the laser pointer toggle of the zoom cluster (see `zoom-controls`): New, Open, Save, Save As, Properties, Export, the settings button, the Base non-overlap switch, the member resize switch and the member scaling switch (see `base-non-overlap` and `shape-resize`), the shadows switch (see `shape-shadows`), the grid switch and the snap switch (see `grid-snap`), the guides switch (see `alignment-guides`) and the Help button (see `help-dialog`), the laser pointer toggle, which is not a tile, and the Legend button, the Cards button and the Import image button of the palette, which are buttons and not tiles (see "The palette is a side panel of tiles grouped by family"). The New button SHALL sit immediately before the Open button, the Save As button SHALL sit immediately after the Save button, the Export button SHALL sit immediately after the Properties button, and the Help button SHALL sit immediately after the Export button. The pictograms of the New, the Save As, the Properties, the Import image, the Export, the Help and the settings buttons SHALL come from the open-license set of `assets/pictos/`, recorded in the table of `assets/pictos/README.md`, like the other pictograms of the interface. No button SHALL show a visible word. Each button SHALL have an accessible name and a tooltip in the language of the interface, which name the command or the kind, and SHALL be reachable and operable with the keyboard (Tab, then Enter or Space). The tooltip SHALL appear when the pointer rests on the button or when it has the keyboard focus. The alert for a refused file is a message, not a command, and SHALL stay written.

#### Scenario: No button shows text
- **WHEN** the board is opened
- **THEN** no button of the two groups of the top bar, of the palette or of the laser pointer toggle contains visible text, and none of the switches of the settings panel does either once it is unfolded

#### Scenario: Every button has a name
- **WHEN** the board is opened in English
- **THEN** each button of the two groups of the top bar and of the palette has an accessible name, the names of the New, Open, Save, Save As, Properties and Export buttons are "New", "Open", "Save", "Save As", "Properties" and "Export", the name of the Import image button of the palette is "Import image", the Help button is named "Help", the settings button is named "Behavior settings", and the seven switches of the unfolded settings panel have different names

#### Scenario: The names follow the language
- **WHEN** the interface is in French and the user switches to English
- **THEN** the accessible names and the tooltips of the New, Open, Save, Save As, Properties and Export buttons, of the Import image button of the palette, of the settings button, of the seven switches of the unfolded panel and of the Help button change to English at once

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

### Requirement: The grid and the magnet are two switches in the settings panel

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

#### Scenario: The six switches are six different controls
- **WHEN** the board is opened and the settings panel is unfolded
- **THEN** every switch of the panel is pairwise different in name and in icon from the others, the four rule switches and the guides switch are on, and the grid and snap toggles are off

#### Scenario: Pressing a toggle leaves the other switches as they were
- **WHEN** the user presses the grid switch
- **THEN** the snap switch, the guides switch and the four rule switches keep their state

### Requirement: The remaining toolbar commands keep their behavior

The system SHALL keep the behavior of Open, Save and the Base non-overlap switch, and change only how they are shown, and SHALL give the settings panel of the Display group a switch for the member resize rule (`base-non-overlap`), a switch for the member scaling rule (`shape-resize`), a switch for the shadows (`shape-shadows`), then the grid switch and the snap switch (`grid-snap`) and then the guides switch (`alignment-guides`), in the order that "The Display group is one button that unfolds a panel of the behavior settings" states. A switch is pressed in the settings panel, which the user unfolds first; the scenarios below that press a switch start from the unfolded panel. The Save and Open buttons SHALL do what their keyboard shortcuts do (`document-file`) on each host: in the web build Save downloads a file and Open uses the browser's file chooser; in the desktop app they use the native dialogs of the shell and Save writes in place when the window has a file. The Save As button SHALL do what its keyboard shortcut and the File menu entry do (`document-file`, "Saving under another name"): in the web build it gives the same download as Save, and in the desktop app it always shows the native save dialog. Each switch SHALL expose its state to assistive technology (`aria-checked`) and show it with the icon itself, which differs between on and off, with no word; the four rule switches, the guides switch and the two toggles SHALL have pairwise different icons and pairwise different names. The Base switch is named for the Bases ("Bases do not overlap" in English), the member switch for the resize ("Resizing stops at other Bases" in English), the member scaling switch for its rule ("Scale members with the Base" in English), the shadows switch for its rule ("Shapes cast a shadow" in English) and the guides switch for its own ("Alignment guides" in English). The language is no longer a command of the top bar: it is chosen in the View menu of the desktop app and in the Properties dialog (`desktop-shell`, `document-properties`, `i18n`). Every command of the two groups and every switch of the panel SHALL keep its `data-testid`, and the File group SHALL sit at the top left of the board while the Display group sits at the top right (see "The top bar holds a File group and a Display group").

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

## ADDED Requirements

### Requirement: The top bar holds a File group and a Display group

The system SHALL split the top bar into two groups that keep the look of the bar they come from — icon-only buttons, an accessible name and a tooltip in the language of the interface, the same `data-testid` on every button, and the keyboard path — and SHALL keep every command they hold unchanged in behaviour.

A **File group** SHALL sit at the top left of the page, 12 screen pixels from its left and top edges, and SHALL hold the commands that act on the document and the Help command: exactly New, Open, Save, Save As, Properties, Export and Help, in that order, from left to right, with Help at the far right of the group and no other command today (see `document-file`, "Saving under another name", for the Save As command, `document-properties` for the Properties command, `export` for the Export command and `help-dialog` for the Help command). The Import image command is not in this group: it is a button of the Facilitation tools group of the palette (see "The palette is a side panel of tiles grouped by family" and `image-import`). The group SHALL be built from one ordered list of commands rather than a fixed row, so that the commands of later changes join it between Export and Help without changing the group.

A **Display group** SHALL sit at the top right of the page, 12 screen pixels from its right and top edges, and SHALL hold exactly one button, the settings button, which unfolds a panel holding the seven document switches (see "The Display group is one button that unfolds a panel of the behavior settings"). The group SHALL hold no Help command, no switch outside that panel and no language control: the language of the document is chosen in the View menu of the desktop app and in the Properties dialog, and nowhere else (see `i18n`).

The two groups SHALL NOT overlap each other, SHALL NOT be moved by a pan or a zoom of the board, and SHALL NOT sit over the palette. Each group SHALL be a toolbar with an accessible name in the language of the interface: "File" and "Display" in English, "Fichier" and "Affichage" in French. A window SHALL show both groups whole at every width: when one row cannot hold them side by side, the Display group SHALL wrap under the File group and the palette SHALL start below the bar, so that no button of either group is cut, hidden, scrolled out of reach or drawn over a tile of the palette. The keyboard path SHALL cross the two groups in the reading order of the page: Tab SHALL go through the seven buttons of the File group in their order, the Help button last, and then to the settings button, and the alert of a refused file, when it is shown, SHALL come between the File group and the Display group in that path.

#### Scenario: The File group holds its seven commands in order
- **WHEN** the board is opened
- **THEN** the group at the top left holds exactly seven buttons, and they are, from left to right, New, Open, Save, Save As, Properties, Export and Help, with no other command between them, and the Import image button is not among them

#### Scenario: Help is the last button of the File group
- **WHEN** the board is opened
- **THEN** the Help button is the last button of the File group, immediately right of the Export button, and no other control of the group follows it

#### Scenario: The Display group is one button
- **WHEN** the board is opened
- **THEN** the group at the top right holds exactly one button, the settings button, no switch is visible in the page, and the group holds no Help button

#### Scenario: The two groups sit in the top corners
- **WHEN** the board is opened
- **THEN** the left and top edges of the File group are 12 screen pixels from the left and top edges of the page, the right and top edges of the Display group are 12 screen pixels from the right and top edges of the page, the two groups do not overlap, and neither covers the palette

#### Scenario: Both groups stay visible in a narrow window
- **WHEN** the window is 360 by 360 and the board is opened (the bar fits on one row from 340 pixels, measured, see design D7)
- **THEN** both groups are whole inside the page, side by side on one row, and every button of them is visible

#### Scenario: The Display group wraps under the File group
- **WHEN** the window is 320 by 360 and the board is opened (20 pixels under the one-row width of 340, see design D7)
- **THEN** the Display group is under the File group, both are whole inside the page with no button cut or hidden, and the palette starts below both groups with no tile covered

#### Scenario: The unfolded panel stays whole in a narrow window
- **WHEN** the window is 320 by 360 and the user unfolds the settings panel (the panel is 262 pixels wide, see design D7)
- **THEN** the panel is whole inside the page, none of its seven switches is cut or hidden, and the layout of the bar and the position of the palette are as they were with the panel folded

#### Scenario: The keyboard path crosses both groups
- **WHEN** the focus is on the Save button and the user presses Tab, and then Tab again four times
- **THEN** the focus reaches the Save As button first, then the Properties button, then the Export button, then the Help button, then the settings button, with no other control between the Save button and the Save As button, between the Save As button and the Properties button, between the Properties button and the Export button, between the Export button and the Help button, or between the Help button and the settings button

#### Scenario: The two groups are named in the language
- **WHEN** the board is opened in French and the user switches to English
- **THEN** the group at the top left is named "Fichier" and then "File", and the group at the top right is named "Affichage" and then "Display"

#### Scenario: The top bar has no language control
- **WHEN** the board is opened
- **THEN** no button, menu or option named for a language is in the File group or in the Display group, and the page holds no element with the test id `language-button`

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

## REMOVED Requirements

### Requirement: The top bar holds a File group and a Display group of switches
**Reason**: The Display group no longer holds the row of seven switches and Help: the switches move into the panel of one settings button and Help moves to the File group. The requirement is replaced, under a name that no longer says "of switches", by "The top bar holds a File group and a Display group".
**Migration**: See the added requirements "The top bar holds a File group and a Display group" and "The Display group is one button that unfolds a panel of the behavior settings".
