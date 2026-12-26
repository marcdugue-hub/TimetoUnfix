# zoom-controls Specification

## Purpose

Defines the zoom controls fixed in the corner of the board: a minus button, the current zoom as a whole percentage, a plus button and a menu of four levels, the way a ten-point step is computed and bounded, the names and tooltips of those controls, and the rule that zooming is camera state and never an undo step. Zooming itself, with Ctrl and the wheel or a pinch, belongs to `board-interaction`.

## Requirements

### Requirement: The zoom controls sit at the bottom right of the board area

The system SHALL show a zoom control cluster fixed in screen coordinates at the bottom right of the board area, 12 screen pixels from its right and bottom edges, drawn over the board, to the right of the palette and clear of it. The cluster SHALL NOT move when the board is panned or zoomed. A press on the board beside the cluster SHALL act on the board as if the cluster were not there. The cluster SHALL open with one group named after the navigation, which SHALL hold the Trackpad button and then the Mouse button (see "The cluster opens with the navigation choice"), followed by a small vertical separator; it SHALL then hold one group named after the zoom, and that group SHALL show, from left to right, a minus button, the current zoom as a whole percentage, and a plus button; after that group the cluster SHALL hold a small vertical separator, then the Hand toggle (see "The cluster holds the Hand toggle") and then the laser pointer toggle, which closes it (see "The cluster holds the laser toggle"), with no separator between the Hand toggle and the laser toggle. The cluster SHALL NOT overlap the formatting toolbar of an open text nor the toolbar of a selected avatar: when the board area has room, those toolbars SHALL be placed clear of it. This cluster is not a group of the top bar of `icon-toolbar` and SHALL hold no other command than its navigation buttons, its zoom commands, the Hand toggle and the laser pointer toggle.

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

#### Scenario: The navigation buttons open the cluster

- **WHEN** the board is opened
- **THEN** the buttons of the cluster are, in order, the Trackpad button, the Mouse button, the minus button, the number, the plus button, the Hand toggle and the laser toggle, and a visible vertical separator stands between the Mouse button and the minus button

### Requirement: The cluster holds the laser toggle

The system SHALL end the zoom cluster with the laser pointer toggle, after the plus button and the Hand toggle, with a small vertical separator standing between the zoom commands and the Hand toggle, and none between the Hand toggle and the laser toggle. The separator SHALL be a thin vertical line in the colour of the border of the cluster, SHALL take no pointer events, SHALL hold no text and SHALL NOT be a button. The toggle SHALL be the control that turns the laser pointer mode on and off (see `laser-pointer`): it SHALL be a toggle that keeps a pressed state exposed to assistive technology (`aria-pressed`), and it SHALL keep the behaviour, the `data-testid` (`laser-tile`), the drawing and the exit rules of the tile it replaces. Its pictogram SHALL be an open-license icon of the pointer recorded in `assets/pictos/README.md` with its set and its license, it SHALL hold no word, and its accessible name and tooltip SHALL be "Laser pointer" in English and "Pointeur laser" in French. The toggle SHALL NOT be a shape kind: it SHALL NOT come from the definitions, SHALL NOT arm a creation tool, SHALL add nothing to the table of definitions, the document, the file or the history, and pressing it SHALL add no undo step. It SHALL be reachable and operable with the keyboard (Tab, then Enter or Space) and SHALL show its tooltip when the pointer rests on it and when it has the keyboard focus. The cluster SHALL keep its 12 screen pixels from the right and bottom edges of the board area with the toggle in it, and the clearance that the floating toolbars of the board keep from the cluster SHALL cover the whole cluster, the Hand toggle and the laser toggle included.

#### Scenario: The laser toggle sits at the end of the cluster

- **WHEN** the board is opened
- **THEN** the last buttons of the cluster are, in order, the minus button, the number, the plus button, the Hand toggle and the laser toggle, a visible vertical separator stands between the plus button and the Hand toggle, no separator stands between the Hand toggle and the laser toggle, and no other button lies between them or after the laser toggle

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

The system SHALL show the current zoom of the camera as a whole percentage, rounded half up, followed by a space and `%` (for example `87 %`). It SHALL update the number while the user zooms with Ctrl and the wheel or a pinch, with the wheel in Mouse mode, and after every other change of the camera, with no decimal digit at any time. The number SHALL be shown for every zoom, including a zoom that is not one of the four levels of its menu.

#### Scenario: The number starts at 100 %

- **WHEN** the board is opened
- **THEN** the number reads `100 %`

#### Scenario: The number follows a pinch

- **WHEN** the user zooms with Ctrl and the wheel, and then again
- **THEN** the number changes at once and reads the zoom of the camera as a whole percentage

#### Scenario: The number follows a Mouse mode wheel zoom

- **WHEN** the user presses the Mouse button and turns the wheel up by 100 pixels, with no key held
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

The system SHALL open a menu when the user presses the number, and the menu SHALL hold exactly five entries: the four levels 25 %, 50 %, 100 % and 150 %, in that order, then a thin horizontal separator, then the entry "Fit to content" (see `i18n`), opening above the number inside the board area. Choosing a level SHALL set the zoom to exactly that level about the centre of the visible board area and close the menu. Choosing "Fit to content" SHALL fit the content of the current page, as the key Shift and 1 does (see "Shift and 1 fits the content of the page" in `board-interaction`), and close the menu; the entry SHALL show its key, "Shift+1", at its right, and SHALL never be marked as checked. The level whose value equals the current zoom SHALL be marked as checked; when the current zoom is not one of the four levels, no level is checked and the number still shows its value. Escape or a press outside the menu SHALL close it without changing the zoom. The menu SHALL be operable with the keyboard: Tab reaches the buttons of the cluster, Enter or Space opens the menu, the up and down arrows move the focus between the five entries, Enter chooses the focused entry, and Escape closes the menu and gives the focus back to the number. A press on an entry or a key of the menu SHALL NOT act on the board.

#### Scenario: The menu holds the four levels

- **WHEN** the user presses the number
- **THEN** the menu shows the entries `25 %`, `50 %`, `100 %` and `150 %`, in that order, followed by the fit entry, and no other entry

#### Scenario: The fit entry is set apart from the levels

- **WHEN** the user presses the number
- **THEN** a separator stands between the `150 %` entry and the entry "Fit to content", which is the last entry of the menu, and the entry shows "Shift+1" at its right

#### Scenario: A level sets the zoom exactly

- **WHEN** the camera is at 100 % and the user presses the number and chooses `150 %`
- **THEN** the camera is at exactly 150 % and the menu is closed

#### Scenario: A level is applied about the centre

- **WHEN** the board is positioned so that a known document point lies under the centre of the board area, and the user chooses `25 %` in the menu
- **THEN** that document point is still under the centre of the board area

#### Scenario: The fit entry fits the content

- **WHEN** a page holds two Bases far apart and the user presses the number and chooses "Fit to content"
- **THEN** the camera is the one that Shift and 1 gives, both Bases are fully inside the board area, and the menu is closed

#### Scenario: The fit entry is never checked

- **WHEN** the camera is at 100 % and the user presses the number
- **THEN** the `100 %` entry is checked and the entry "Fit to content" is not

#### Scenario: The number is shown when it is not a level

- **WHEN** the camera is at 87 % and the user presses the number
- **THEN** the number still reads `87 %`, the menu holds its five entries and none of them is checked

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

#### Scenario: The arrows reach the fit entry

- **WHEN** the camera is at 150 %, the user opens the menu with the keyboard, presses the down arrow, and presses Enter
- **THEN** the focus moved from `150 %` to the entry "Fit to content", the content of the page is fitted and the menu is closed with the focus back on the number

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

The system SHALL treat every change of zoom made with the controls, with the zoom shortcuts (see "The zoom shortcuts step and reset the zoom") and with the fit (see "Shift and 1 fits the content of the page" in `board-interaction`) as a change of the camera: it SHALL NOT add an undo step, SHALL NOT clear the redo stack, and undo or redo SHALL NOT change the zoom. A change of zoom made with the buttons or the menu SHALL leave an open text open, without committing it and without adding a step for it. The controls SHALL offer no other command than the Trackpad and Mouse buttons (see "The cluster opens with the navigation choice"), the minus button, the number with its four levels and its fit entry, the plus button, the Hand toggle (see "The cluster holds the Hand toggle") and the laser pointer toggle (see "The cluster holds the laser toggle"); the only keys that change the zoom are the wheel and pinch gestures of `board-interaction`, the zoom shortcuts and the fit keys.

#### Scenario: Undo does not change the zoom

- **WHEN** the user drags a Base, presses the plus button and presses the undo shortcut
- **THEN** the Base is back at its position from before the drag and the zoom is still 110 %

#### Scenario: No keyboard shortcut zooms

- **WHEN** the user presses the `+`, `-` and `0` keys with no accelerator key held, on a selected Base
- **THEN** the camera keeps its zoom, the document is unchanged and no undo step was added (only the accelerator with these keys, and the fit keys, zoom: see "The zoom shortcuts step and reset the zoom")

#### Scenario: A zoom keeps an open text open

- **WHEN** the user opens a post-it, types "Plan", presses the plus button and then Escape
- **THEN** the post-it is still open after the zoom, with "Plan" still being edited, the zoom is 110 %, and closing the edit leaves one undo step

#### Scenario: A fit from the menu keeps an open text open

- **WHEN** the user opens a post-it, types "Plan", presses the number, chooses "Fit to content" and then presses Escape
- **THEN** the post-it is still open after the fit, with "Plan" still being edited, the camera is the fitted one, and closing the edit leaves one undo step

#### Scenario: A Mouse mode wheel zoom keeps an open text open

- **WHEN** the Mouse button is pressed, the user opens a post-it, types "Plan", turns the wheel up by 100 pixels over the board and then presses Escape
- **THEN** the post-it is still open after the zoom, with "Plan" still being edited, the zoom is above 100 %, and closing the edit leaves one undo step

### Requirement: The cluster opens with the navigation choice

The system SHALL open the zoom cluster with two adjacent icon buttons, Trackpad then Mouse, in a group named after the navigation, which choose the navigation mode of the wheel (see "Camera" in `board-interaction`). Each SHALL hold no word and show an open-license pictogram of `assets/pictos/`, a trackpad for Trackpad and a mouse for Mouse, recorded in `assets/pictos/README.md` with its set and its license; their test ids SHALL be `navigation-trackpad` and `navigation-mouse`. Exactly one of them SHALL be pressed at any time, the one of the current mode, exposed to assistive technology as `aria-pressed="true"`, the other as `aria-pressed="false"`. The button that is not pressed SHALL be drawn muted, lighter than the pressed one, and SHALL stay enabled: it SHALL carry neither `disabled` nor `aria-disabled`, it SHALL take a press, and so SHALL it under a server theme (see `server-theme`). Each button SHALL have an accessible name in the language of the interface that names its mode, and SHALL show a tooltip when the pointer rests on it and when it has the keyboard focus: the tooltip of the pressed button SHALL be its name, and the tooltip of the other button SHALL say that a press switches to its mode (see `i18n`). Pressing the button that is not pressed SHALL make its mode the current one; pressing the pressed button SHALL keep it pressed and change nothing. The buttons SHALL be reachable with Tab and operable with Enter and Space. A press on either button SHALL leave the camera, the selection, the armed tool, an open text and the document as they were, and SHALL add no undo step.

#### Scenario: Trackpad is pressed by default
- **GIVEN** a profile that never chose a navigation mode
- **WHEN** the board is opened
- **THEN** the Trackpad button is marked `aria-pressed="true"` and the Mouse button `aria-pressed="false"`

#### Scenario: Pressing Mouse switches the mode
- **WHEN** the user presses the Mouse button
- **THEN** the Mouse button is marked `aria-pressed="true"` and the Trackpad button `aria-pressed="false"` (what the wheel then does is "Mouse mode zooms around the pointer" in `board-interaction`)

#### Scenario: Pressing the current mode keeps it
- **WHEN** the Trackpad button is pressed and the user presses it again
- **THEN** the Trackpad button is still marked `aria-pressed="true"` and the Mouse button `aria-pressed="false"`

#### Scenario: The inactive button is muted and enabled
- **WHEN** the board is opened with Trackpad as the mode
- **THEN** the Mouse button is drawn lighter than the Trackpad button, carries neither `disabled` nor `aria-disabled`, and a press on it makes Mouse the mode

#### Scenario: The inactive button stays enabled under a server theme
- **GIVEN** an online board served with the example theme of `deploy/theme/`
- **WHEN** the board is opened with Trackpad as the mode
- **THEN** the Mouse button carries neither `disabled` nor `aria-disabled`, and a press on it makes Mouse the mode

#### Scenario: The tooltip of the inactive button names the target mode
- **WHEN** Trackpad is the mode and the pointer rests on the Mouse button, then on the Trackpad button
- **THEN** the tooltip of the Mouse button says that a press switches to mouse navigation, and the tooltip of the Trackpad button is its name

#### Scenario: The navigation buttons work from the keyboard
- **WHEN** the Trackpad button has the focus and the user presses Tab and then Enter, then Shift+Tab and then Space
- **THEN** Mouse is the mode after Enter, Trackpad is the mode after Space, and the focused button showed its tooltip

#### Scenario: Switching the mode keeps the camera, the selection and the tool
- **WHEN** the camera is at 150 %, a Base is selected and the Crew tile is armed, and the user presses the Mouse button
- **THEN** the camera is at the same place and zoom, the Base is still selected and the Crew tile is still armed

#### Scenario: Switching the mode adds no undo step
- **WHEN** the user drags a Base, presses the Mouse button, presses the Trackpad button and presses the undo shortcut
- **THEN** the Base is back at its position from before the drag, Trackpad is still the mode, and a redo moves the Base again

### Requirement: The navigation choice is remembered on the device

The system SHALL remember the navigation mode in the local profile of the browser or of the desktop app, not in the document: the mode chosen on one board SHALL be the mode of every board opened afterwards with the same profile, in the same window after a reload, in a new window and after the app is opened again. A profile that never chose a mode, or whose stored value cannot be read or is not a mode, SHALL get Trackpad; when the storage of the profile is unavailable, the mode chosen SHALL still hold for the open page. The mode SHALL NOT be written into a file, SHALL NOT mark the document modified, SHALL NOT be sent to the server, and SHALL NOT change the mode of another participant of an online board.

#### Scenario: Navigation is remembered on the device
- **WHEN** the user presses the Mouse button, reloads the page and opens another board
- **THEN** the Mouse button is marked `aria-pressed="true"` on both boards

#### Scenario: Navigation is remembered in a new desktop window
- **GIVEN** the desktop app
- **WHEN** the user presses the Mouse button and opens a new window
- **THEN** the Mouse button of the new window is marked `aria-pressed="true"`

#### Scenario: Navigation is not part of the document
- **WHEN** the user presses the Mouse button and saves the document
- **THEN** the saved file holds no navigation mode, the document was not marked modified by the press, and opening the file in a profile that chose Trackpad shows Trackpad

#### Scenario: Navigation is private on an online board
- **GIVEN** an online board opened by Ada and Bob, both with Trackpad as the mode
- **WHEN** Ada presses the Mouse button
- **THEN** Bob's Trackpad button is still marked `aria-pressed="true"` and a wheel turn on Bob's board pans

#### Scenario: An unreadable stored mode falls back to Trackpad
- **GIVEN** a profile whose stored navigation mode is not a mode
- **WHEN** the board is opened
- **THEN** the Trackpad button is marked `aria-pressed="true"`

### Requirement: The cluster holds the Hand toggle

The cluster SHALL hold the Hand toggle that turns the Hand tool on and off (see "The Hand tool pans the board with a primary drag" in `board-interaction`), a toggle exposing its pressed state (`aria-pressed`), with the `data-testid` `hand-tool`, an open-license hand pictogram recorded in `assets/pictos/README.md`, no word, and the accessible name and tooltip "Hand (H)" in English and "Main (H)" in French. It SHALL NOT arm a creation tool, change the document or the history, nor end an open text, and SHALL work with the keyboard (Tab, then Enter or Space).

#### Scenario: The Hand toggle is not pressed by default
- **WHEN** the board is opened
- **THEN** the Hand toggle is marked `aria-pressed="false"`, holds no text, and its pictogram is drawn

#### Scenario: The Hand toggle shows its pressed state
- **WHEN** the user presses the Hand toggle
- **THEN** the toggle is marked `aria-pressed="true"`, no tile of the palette is pressed and the laser toggle is marked `aria-pressed="false"`

#### Scenario: The H key presses the Hand toggle and V releases it
- **WHEN** the user presses H, then V, with the pointer over the board
- **THEN** the Hand toggle is marked `aria-pressed="true"` after H and `aria-pressed="false"` after V

#### Scenario: The Hand toggle works from the keyboard
- **WHEN** the Hand toggle has the focus and the user presses Enter, then presses Enter again
- **THEN** the Hand tool is on with the toggle marked `aria-pressed="true"` after the first press, and off with the toggle marked `aria-pressed="false"` after the second

#### Scenario: A tooltip names the Hand toggle
- **WHEN** the pointer rests on the Hand toggle
- **THEN** a tooltip reading "Hand (H)" is shown

#### Scenario: The Hand toggle adds no undo step
- **WHEN** the user drags a Base, presses the Hand toggle twice and presses the undo shortcut
- **THEN** the Base is back at its position from before the drag

#### Scenario: The text toolbar stays clear of the cluster with the Hand toggle
- **WHEN** a post-it near the bottom right corner of the board is opened for editing
- **THEN** the formatting toolbar of the text does not overlap the Hand toggle nor the laser toggle

### Requirement: The zoom shortcuts step and reset the zoom

The system SHALL zoom in on the accelerator key (Cmd on macOS, Ctrl elsewhere) with `=` or `+`, zoom out with the accelerator and `-`, and set 100 % with the accelerator and `0`. A step SHALL be the ten-point step of the plus and minus buttons (see "Plus and minus step by ten points") and every shortcut SHALL zoom about the centre of the visible board area, within 5 % to 800 %. The keys SHALL repeat while held.

#### Scenario: The accelerator and equals zoom in
- **WHEN** the camera is at 100 % and the user presses the accelerator with `=`
- **THEN** the camera is at 110 % and the number reads `110 %`

#### Scenario: The accelerator and plus zoom in
- **WHEN** the camera is at 100 % and the user presses the accelerator with Shift and `=`, which types `+`
- **THEN** the camera is at 110 %

#### Scenario: The accelerator and minus zoom out
- **WHEN** the camera is at 100 % and the user presses the accelerator with `-`
- **THEN** the camera is at 90 %

#### Scenario: A shortcut step rounds as the buttons do
- **WHEN** the camera is at 58 % and the user presses the accelerator with `=`
- **THEN** the camera is at 70 %

#### Scenario: The accelerator and zero set 100 %
- **WHEN** the camera is at 87 % and the user presses the accelerator with `0`
- **THEN** the camera is at exactly 100 % and the number reads `100 %`

#### Scenario: A shortcut keeps the centre of the visible area
- **WHEN** the board is positioned so that a known document point lies under the centre of the board area, and the user presses the accelerator with `=`, then with `-`, then with `0`
- **THEN** that document point is under the centre of the board area after each press

#### Scenario: The shortcuts stop at the bounds
- **WHEN** the camera is at 10 % and the user presses the accelerator with `-` twice, then the camera is at 790 % and the user presses the accelerator with `=` twice
- **THEN** the camera is at 5 % after the first pair and at 800 % after the second pair, and a press at a bound changes nothing

#### Scenario: The shortcuts work with a button of the page focused
- **WHEN** the plus button has the focus and the user presses the accelerator with `-`
- **THEN** the camera is at 90 % and the focus is still on the plus button

#### Scenario: The browser does not zoom the page
- **WHEN** the user presses the accelerator with `=`, `-` and `0` on the board
- **THEN** each key event is cancelled, so that the page zoom of the browser does not change, and the camera of the board changed as above

#### Scenario: The desktop menu holds none of the zoom keys
- **GIVEN** the application menu of the desktop shell, on each system
- **WHEN** its entries are listed
- **THEN** none has a zoom role and none has an accelerator on the accelerator key with `=`, `+`, `-` or `0`, so that the keys reach the page

#### Scenario: An open text keeps the keys
- **WHEN** a post-it is open for editing and the user presses the accelerator with `=` and the accelerator with `0`
- **THEN** the camera keeps its zoom and the text is still being edited

#### Scenario: A text field keeps the keys
- **WHEN** the focus is in the name field of the page control or in the number field of a badge, and the user presses the accelerator with `=` and the accelerator with `-`
- **THEN** the camera keeps its zoom

#### Scenario: Another modifier is not a zoom shortcut
- **WHEN** the user presses the accelerator and Alt with `=`, then Alt with `-` and no accelerator
- **THEN** the camera keeps its zoom

#### Scenario: A presentation leaves the camera alone
- **WHEN** the presentation shows a slide and the user presses the accelerator with `=`, `-` and `0`
- **THEN** the slide is still fitted to the screen, and after Escape the camera of the editor is the one before the presentation

#### Scenario: A shortcut adds no undo step
- **WHEN** the user drags a Base, presses the accelerator with `=` and presses the undo shortcut
- **THEN** the Base is back at its position from before the drag and the zoom is still 110 %

#### Scenario: A shortcut keeps the redo stack and the selection
- **WHEN** the user drags a Base, presses the undo shortcut, presses the accelerator with `=` and `0`, and presses the redo shortcut
- **THEN** the Base is at its dragged position again, still selected if it was, and the zoom is 100 %
