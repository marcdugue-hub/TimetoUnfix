## MODIFIED Requirements

### Requirement: The board is inert while the mode is on

The system SHALL make the board inert while the mode is on: a primary press on the drawing area SHALL NOT select or deselect a shape, SHALL NOT create one, SHALL NOT start a move, a resize, a rectangle, a lasso, a duplicate drag or the editing of a text, whatever button or modifier is used — Shift, Alt and Control included — and a double press SHALL NOT open a text; the "+" marker of an additive region SHALL NOT appear. The keyboard and the clipboard SHALL NOT act on the board or on the history: Delete, undo, redo, select all, cut, copy, paste, duplicate and group SHALL be ignored. The camera SHALL keep working with the same rules as outside the mode (`board-interaction`, "Camera"): the wheel SHALL pan, and Ctrl with the wheel SHALL zoom around the pointer, in Trackpad mode, and the wheel SHALL zoom around the pointer in Mouse mode; holding Space SHALL turn on the temporary Hand and a middle-button drag SHALL pan (`board-interaction`, "Space and a drag pan the board with a temporary Hand" and "A middle-button drag pans the board"), and while the Hand pans or the middle button is held a press SHALL draw no ring and the mode SHALL stay on; and the zoom controls SHALL zoom (see "A press on a control leaves the mode and still acts"). A press, a movement or a key SHALL leave the document, the history, the selection and the armed tool exactly as they were.

#### Scenario: A press on the board selects nothing
- **WHEN** a Base is selected, the user turns the mode on, and presses the empty board and then a Crew bar
- **THEN** the Base is still the only selected shape

#### Scenario: A drag on the board moves nothing
- **WHEN** the mode is on and the user drags a Base by 100 pixels
- **THEN** the Base has not moved and the history holds no step

#### Scenario: A press on the board creates nothing
- **WHEN** the Crew tile is armed, the user turns the mode on and presses the board
- **THEN** the document holds no Crew bar

#### Scenario: A double press opens no text
- **WHEN** the mode is on and the user double-presses a post-it
- **THEN** no shape is open for editing

#### Scenario: Editing keys and shortcuts are ignored
- **WHEN** the user drags a Base, turns the mode on and presses Delete, then the undo shortcut, then the select-all shortcut
- **THEN** the Base is still there at its dragged position, the history still holds the step, and the selection is unchanged

#### Scenario: Wheel panning and zooming still work
- **WHEN** the mode is on and the user turns the wheel by 100 pixels, then holds Ctrl and turns the wheel
- **THEN** the camera has panned and then zoomed around the pointer, and the document is unchanged

#### Scenario: An Alt drag duplicates nothing
- **WHEN** the mode is on and the user holds Alt and drags a Crew bar by 200 pixels
- **THEN** the document holds the same shapes, the Crew bar has not moved, the history holds no step, and no copy is selected

#### Scenario: A Shift drag starts no rectangle
- **WHEN** the mode is on and the user holds Shift and drags on the board
- **THEN** no rectangle, no lasso and no "+" are drawn, and the selection has not changed

#### Scenario: The Mouse mode wheel zooms in laser mode
- **WHEN** the Mouse button is pressed, the mode is on and the user turns the wheel up by 100 pixels over the board
- **THEN** the camera zoomed in around the pointer, the mode is still on, and the document is unchanged

#### Scenario: Space and a middle drag pan in laser mode without a ring
- **WHEN** the mode is on, the user holds Space and drags the board by 60 pixels, releases Space, then drags the board by 60 pixels with the middle button
- **THEN** the view moved by 120 screen pixels, no ring was drawn by those presses, and the mode is still on
