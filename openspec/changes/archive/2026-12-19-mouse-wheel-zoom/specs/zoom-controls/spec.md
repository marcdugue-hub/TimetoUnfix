## MODIFIED Requirements

### Requirement: The zoom controls sit at the bottom right of the board area

The system SHALL show a zoom control cluster fixed in screen coordinates at the bottom right of the board area, 12 screen pixels from its right and bottom edges, drawn over the board, to the right of the palette and clear of it. The cluster SHALL NOT move when the board is panned or zoomed. A press on the board beside the cluster SHALL act on the board as if the cluster were not there. The cluster SHALL open with one group named after the navigation, which SHALL hold the Trackpad button and then the Mouse button (see "The cluster opens with the navigation choice"), followed by a small vertical separator; it SHALL then hold one group named after the zoom, and that group SHALL show, from left to right, a minus button, the current zoom as a whole percentage, and a plus button; after that group the cluster SHALL hold a small vertical separator and then the laser pointer toggle, which closes it (see "The cluster holds the laser toggle"). The cluster SHALL NOT overlap the formatting toolbar of an open text nor the toolbar of a selected avatar: when the board area has room, those toolbars SHALL be placed clear of it. This cluster is not a group of the top bar of `icon-toolbar` and SHALL hold no other command than its navigation buttons, its zoom commands and the laser pointer toggle.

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
- **THEN** the buttons of the cluster are, in order, the Trackpad button, the Mouse button, the minus button, the number, the plus button and the laser toggle, and a visible vertical separator stands between the Mouse button and the minus button

### Requirement: The cluster holds the laser toggle

The system SHALL end the zoom cluster with the laser pointer toggle, after the plus button, with a small vertical separator standing between the zoom commands and it. The separator SHALL be a thin vertical line in the colour of the border of the cluster, SHALL take no pointer events, SHALL hold no text and SHALL NOT be a button. The toggle SHALL be the control that turns the laser pointer mode on and off (see `laser-pointer`): it SHALL be a toggle that keeps a pressed state exposed to assistive technology (`aria-pressed`), and it SHALL keep the behaviour, the `data-testid` (`laser-tile`), the drawing and the exit rules of the tile it replaces. Its pictogram SHALL be an open-license icon of the pointer recorded in `assets/pictos/README.md` with its set and its license, it SHALL hold no word, and its accessible name and tooltip SHALL be "Laser pointer" in English and "Pointeur laser" in French. The toggle SHALL NOT be a shape kind: it SHALL NOT come from the definitions, SHALL NOT arm a creation tool, SHALL add nothing to the table of definitions, the document, the file or the history, and pressing it SHALL add no undo step. It SHALL be reachable and operable with the keyboard (Tab, then Enter or Space) and SHALL show its tooltip when the pointer rests on it and when it has the keyboard focus. The cluster SHALL keep its 12 screen pixels from the right and bottom edges of the board area with the toggle in it, and the clearance that the floating toolbars of the board keep from the cluster SHALL cover the whole cluster, toggle included.

#### Scenario: The laser toggle sits at the end of the cluster

- **WHEN** the board is opened
- **THEN** the last buttons of the cluster are, in order, the minus button, the number, the plus button and the laser toggle, a visible vertical separator stands between the plus button and the toggle, and no other button lies between them or after the toggle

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

### Requirement: Zooming is camera state and never an undo step

The system SHALL treat every change of zoom made with the controls as a change of the camera: it SHALL NOT add an undo step, SHALL NOT clear the redo stack, and undo or redo SHALL NOT change the zoom. A change of zoom SHALL leave an open text open, without committing it and without adding a step for it. The controls SHALL offer no other command than the Trackpad and Mouse buttons (see "The cluster opens with the navigation choice"), the minus button, the number with its four levels, the plus button and the laser pointer toggle (see "The cluster holds the laser toggle"): there is no "fit to content" and no keyboard shortcut that changes the zoom.

#### Scenario: Undo does not change the zoom

- **WHEN** the user drags a Base, presses the plus button and presses the undo shortcut
- **THEN** the Base is back at its position from before the drag and the zoom is still 110 %

#### Scenario: No keyboard shortcut zooms

- **WHEN** the user presses the `+`, `-` and `0` keys with the accelerator key held, on a selected Base
- **THEN** the camera keeps its zoom, the document is unchanged and no undo step was added

#### Scenario: A zoom keeps an open text open

- **WHEN** the user opens a post-it, types "Plan", presses the plus button and then Escape
- **THEN** the post-it is still open after the zoom, with "Plan" still being edited, the zoom is 110 %, and closing the edit leaves one undo step

#### Scenario: A Mouse mode wheel zoom keeps an open text open

- **WHEN** the Mouse button is pressed, the user opens a post-it, types "Plan", turns the wheel up by 100 pixels over the board and then presses Escape
- **THEN** the post-it is still open after the zoom, with "Plan" still being edited, the zoom is above 100 %, and closing the edit leaves one undo step

## ADDED Requirements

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
