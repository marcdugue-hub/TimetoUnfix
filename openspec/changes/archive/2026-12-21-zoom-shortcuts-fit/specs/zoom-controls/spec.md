## ADDED Requirements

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

## MODIFIED Requirements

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
