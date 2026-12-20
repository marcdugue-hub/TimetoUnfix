## ADDED Requirements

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

## MODIFIED Requirements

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

### Requirement: Zooming is camera state and never an undo step

The system SHALL treat every change of zoom made with the controls as a change of the camera: it SHALL NOT add an undo step, SHALL NOT clear the redo stack, and undo or redo SHALL NOT change the zoom. A change of zoom SHALL leave an open text open, without committing it and without adding a step for it. The controls SHALL offer no other command than the Trackpad and Mouse buttons (see "The cluster opens with the navigation choice"), the minus button, the number with its four levels, the plus button, the Hand toggle (see "The cluster holds the Hand toggle") and the laser pointer toggle (see "The cluster holds the laser toggle"): there is no "fit to content" and no keyboard shortcut that changes the zoom.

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
