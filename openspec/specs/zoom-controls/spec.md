# zoom-controls Specification

## Purpose

Defines the zoom controls fixed in the corner of the board: a minus button, the current zoom as a whole percentage, a plus button and a menu of four levels, the way a ten-point step is computed and bounded, the names and tooltips of those controls, and the rule that zooming is camera state and never an undo step. Zooming itself, with Ctrl and the wheel or a pinch, belongs to `board-interaction`.

## Requirements

### Requirement: The zoom controls sit at the bottom right of the board area

The system SHALL show a zoom control cluster fixed in screen coordinates at the bottom right of the board area, 12 screen pixels from its right and bottom edges, drawn over the board, to the right of the palette and clear of it. The cluster SHALL NOT move when the board is panned or zoomed. A press on the board beside the cluster SHALL act on the board as if the cluster were not there. The cluster SHALL hold one group named after the zoom, and that group SHALL show, from left to right, a minus button, the current zoom as a whole percentage, and a plus button; after that group the cluster SHALL hold a small vertical separator and then the laser pointer toggle, which closes it (see "The cluster holds the laser toggle"). The cluster SHALL NOT overlap the formatting toolbar of an open text nor the toolbar of a selected avatar: when the board area has room, those toolbars SHALL be placed clear of it. This cluster is not a group of the top bar of `icon-toolbar` and SHALL hold no other command than its zoom commands and the laser pointer toggle.

#### Scenario: The controls sit in the corner of the board area

- **WHEN** the board is opened
- **THEN** the right and bottom edges of the zoom cluster are 12 pixels from the right and bottom edges of the board area, and its left edge is right of the palette

#### Scenario: The controls do not move with the board

- **WHEN** the user pans the board with the wheel and zooms in with Ctrl and the wheel
- **THEN** the cluster is at the same screen position as before

#### Scenario: A press beside the controls acts on the board

- **WHEN** a Base is selected and the user clicks the empty board just left of the cluster
- **THEN** no shape is selected, because the press reached the board

#### Scenario: The text toolbar stays clear of the controls

- **WHEN** a post-it near the bottom right corner of the board is opened for editing
- **THEN** the formatting toolbar of the text and the zoom cluster do not overlap

#### Scenario: The avatar toolbar stays clear of the controls

- **WHEN** an avatar near the bottom right corner of the board is selected
- **THEN** its toolbar and the zoom cluster do not overlap

### Requirement: The cluster holds the laser toggle

The system SHALL end the zoom cluster with the laser pointer toggle, after the plus button, with a small vertical separator standing between the zoom commands and it. The separator SHALL be a thin vertical line in the colour of the border of the cluster, SHALL take no pointer events, SHALL hold no text and SHALL NOT be a button. The toggle SHALL be the control that turns the laser pointer mode on and off (see `laser-pointer`): it SHALL be a toggle that keeps a pressed state exposed to assistive technology (`aria-pressed`), and it SHALL keep the behaviour, the `data-testid` (`laser-tile`), the drawing and the exit rules of the tile it replaces. Its pictogram SHALL be an open-license icon of the pointer recorded in `assets/pictos/README.md` with its set and its license, it SHALL hold no word, and its accessible name and tooltip SHALL be "Laser pointer" in English and "Pointeur laser" in French. The toggle SHALL NOT be a shape kind: it SHALL NOT come from the definitions, SHALL NOT arm a creation tool, SHALL add nothing to the table of definitions, the document, the file or the history, and pressing it SHALL add no undo step. It SHALL be reachable and operable with the keyboard (Tab, then Enter or Space) and SHALL show its tooltip when the pointer rests on it and when it has the keyboard focus. The cluster SHALL keep its 12 screen pixels from the right and bottom edges of the board area with the toggle in it, and the clearance that the floating toolbars of the board keep from the cluster SHALL cover the whole cluster, toggle included.

#### Scenario: The laser toggle sits at the end of the cluster

- **WHEN** the board is opened
- **THEN** the buttons of the cluster are, in order, the minus button, the number, the plus button and the laser toggle, a visible vertical separator stands between the plus button and the toggle, and no other button lies between them

#### Scenario: The laser toggle is named in both languages

- **WHEN** the interface is in French and the user switches to English
- **THEN** the laser toggle is named "Pointeur laser" then "Laser pointer", and its tooltip carries that name in the language of the interface

#### Scenario: The laser toggle shows its pressed state

- **WHEN** the user presses the laser toggle
- **THEN** the toggle is marked `aria-pressed="true"`, no tile of the palette is pressed and the pressed state goes back to false when the mode ends

#### Scenario: The laser toggle arms no tool

- **WHEN** the user presses the laser toggle, presses Escape and clicks the empty board
- **THEN** the document holds no shape, no tile of the palette is pressed, and the toggle is marked `aria-pressed="false"`

#### Scenario: The laser toggle works from the keyboard

- **WHEN** the laser toggle has the focus and the user presses Enter, then presses Enter again
- **THEN** the mode is on with the toggle marked `aria-pressed="true"` after the first press, and off with the toggle marked `aria-pressed="false"` after the second

### Requirement: The number shows the current zoom

The system SHALL show the current zoom of the camera as a whole percentage, rounded half up, followed by a space and `%` (for example `87 %`). It SHALL update the number while the user zooms with Ctrl and the wheel or a pinch, and after every other change of the camera, with no decimal digit at any time. The number SHALL be shown for every zoom, including a zoom that is not one of the four levels of its menu.

#### Scenario: The number starts at 100 %

- **WHEN** the board is opened
- **THEN** the number reads `100 %`

#### Scenario: The number follows a pinch

- **WHEN** the user zooms with Ctrl and the wheel, and then again
- **THEN** the number changes at once and reads the zoom of the camera as a whole percentage

### Requirement: Plus and minus step by ten points

The system SHALL zoom to a new level when the user presses the plus or the minus button: the level SHALL be the current zoom in percent, plus 10 points for plus and minus 10 points for minus, rounded half up to the nearest multiple of 10, then kept between 5 % and 800 %. For example, 58 % plus gives 70 %, 100 % plus gives 110 %, 95 % plus gives 110 % and 106 % minus gives 100 %. The zoom SHALL happen about the centre of the visible board area, so that the document point under that centre stays under it. A button at its bound SHALL be marked `aria-disabled="true"` and a press on it SHALL change nothing, while the other button stays available. A step SHALL NOT change the document, the selection or the armed tool.

#### Scenario: Plus adds ten points from a round level

- **WHEN** the camera is at 100 % and the user presses the plus button
- **THEN** the camera is at 110 %

#### Scenario: A step rounds up to the next ten points

- **WHEN** the camera is at 58 % and the user presses the plus button
- **THEN** the camera is at 70 %

#### Scenario: Half a ten-point step rounds up

- **WHEN** the camera is at 95 % and the user presses the plus button
- **THEN** the camera is at 110 %

#### Scenario: Minus rounds up to the previous ten points

- **WHEN** the camera is at 106 % and the user presses the minus button
- **THEN** the camera is at 100 %

#### Scenario: The step stops at 5 %

- **WHEN** the camera is at 10 % and the user presses the minus button twice
- **THEN** the camera is at 5 % after the first press, the minus button is marked `aria-disabled="true"`, and the second press changes nothing while the plus button stays available

#### Scenario: The step stops at 800 %

- **WHEN** the camera is at 790 % and the user presses the plus button, then presses it again
- **THEN** the camera is at 800 % after the first press, the plus button is marked `aria-disabled="true"`, and the second press changes nothing while the minus button stays available

#### Scenario: A step keeps the centre of the visible area

- **WHEN** the board is positioned so that a known document point lies under the centre of the board area, and the user presses the plus button
- **THEN** that document point is still under the centre of the board area

### Requirement: The number opens a menu of four levels

The system SHALL open a menu when the user presses the number, and the menu SHALL hold exactly four entries: 25 %, 50 %, 100 % and 150 %, in that order, opening above the number inside the board area. Choosing an entry SHALL set the zoom to exactly that level about the centre of the visible board area and close the menu. The entry whose level equals the current zoom SHALL be marked as checked; when the current zoom is not one of the four levels, no entry is checked and the number still shows its value. Escape or a press outside the menu SHALL close it without changing the zoom. The menu SHALL be operable with the keyboard: Tab reaches the buttons of the cluster, Enter or Space opens the menu, the up and down arrows move the focus between the four entries, Enter chooses the focused entry, and Escape closes the menu and gives the focus back to the number. A press on an entry or a key of the menu SHALL NOT act on the board.

#### Scenario: The menu holds the four levels

- **WHEN** the user presses the number
- **THEN** the menu shows exactly the entries `25 %`, `50 %`, `100 %` and `150 %`, in that order

#### Scenario: A level sets the zoom exactly

- **WHEN** the camera is at 100 % and the user presses the number and chooses `150 %`
- **THEN** the camera is at exactly 150 % and the menu is closed

#### Scenario: A level is applied about the centre

- **WHEN** the board is positioned so that a known document point lies under the centre of the board area, and the user chooses `25 %` in the menu
- **THEN** that document point is still under the centre of the board area

#### Scenario: The number is shown when it is not a level

- **WHEN** the camera is at 87 % and the user presses the number
- **THEN** the number still reads `87 %`, the menu holds its four entries and none of them is checked

#### Scenario: Escape closes the menu without a change

- **WHEN** the camera is at 60 %, the user opens the menu and presses Escape
- **THEN** the menu is closed, the camera is still at 60 % and the focus is back on the number

#### Scenario: A press outside closes the menu without a change

- **WHEN** the camera is at 60 %, the user opens the menu and presses the board outside the menu
- **THEN** the menu is closed and the camera is still at 60 %

#### Scenario: The keyboard opens and closes the menu

- **WHEN** the focus is on the minus button, the user presses Tab to reach the number, presses Enter, then presses Escape
- **THEN** the menu was opened by Enter and closed by Escape, with the focus back on the number and the zoom unchanged

#### Scenario: The arrows move in the menu

- **WHEN** the camera is at 100 %, the user opens the menu with the keyboard, presses the down arrow and presses Enter
- **THEN** the camera is at 150 % and the menu is closed

### Requirement: The controls are named and translated

The system SHALL name every button of the cluster and every entry of its menu in the language of the interface (French or English), and SHALL show that name as a tooltip when the pointer rests on the button or when it has the keyboard focus, as the buttons of `icon-toolbar` do. The minus and plus buttons SHALL be icon-only. The number SHALL show only the percentage and SHALL have an accessible name that contains the command and its value. The names SHALL change at once when the user switches the language. The percentage SHALL be written the same way in both languages: digits, a space and `%`.

#### Scenario: The controls are named in the language

- **WHEN** the board is opened in French and the user switches to English
- **THEN** the names of the minus, plus and number buttons, and of the menu, are French before the switch and English after it, and the number keeps its value

#### Scenario: A tooltip names a control

- **WHEN** the pointer rests on the minus button
- **THEN** a tooltip with the name of that command is shown

#### Scenario: Only the number shows a word

- **WHEN** the board is opened
- **THEN** the minus and plus buttons hold no text and the only text of the cluster is the percentage

### Requirement: Zooming is camera state and never an undo step

The system SHALL treat every change of zoom made with the controls as a change of the camera: it SHALL NOT add an undo step, SHALL NOT clear the redo stack, and undo or redo SHALL NOT change the zoom. A change of zoom SHALL leave an open text open, without committing it and without adding a step for it. The controls SHALL offer no other command than the minus button, the number with its four levels, the plus button and the laser pointer toggle (see "The cluster holds the laser toggle"): there is no "fit to content" and no keyboard shortcut that changes the zoom.

#### Scenario: Undo does not change the zoom

- **WHEN** the user drags a Base, presses the plus button and presses the undo shortcut
- **THEN** the Base is back at its position from before the drag and the zoom is still 110 %

#### Scenario: No keyboard shortcut zooms

- **WHEN** the user presses the `+`, `-` and `0` keys with the accelerator key held, on a selected Base
- **THEN** the camera keeps its zoom, the document is unchanged and no undo step was added

#### Scenario: A zoom keeps an open text open

- **WHEN** the user opens a post-it, types "Plan", presses the plus button and then Escape
- **THEN** the post-it is still open after the zoom, with "Plan" still being edited, the zoom is 110 %, and closing the edit leaves one undo step
