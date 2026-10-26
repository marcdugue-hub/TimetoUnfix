# Spec Delta

## ADDED Requirements

### Requirement: Selecting every shape with the keyboard

The system SHALL select every shape of the document when the user presses Cmd+A on macOS or Ctrl+A elsewhere, with the accelerator key of the platform and neither Shift nor Alt beside it, with no confirmation and whatever the shape under the pointer. The selection SHALL hold every shape of the paint order, back to front, each shape once, so that a shape contained in a container is selected as well as its container, and every group SHALL then be a selected group, because the selection holds every shape of it (see "A group is the unit of the selection" in `groups`). The command SHALL be one change of the selection: it SHALL move no shape, SHALL change no field of the document, camera, or armed tool, and SHALL add no undo step (see `undo-redo`). While a shape is open for editing, Cmd/Ctrl+A SHALL be the browser's own select-all of the text, so that the text editor selects its whole text and the selection of the board is unchanged. In laser mode (see `laser-pointer`), while a native dialog of the shell is open, or with the focus in a text field, in a menu or in another control of the page, the command SHALL do nothing to the board. The page SHALL cancel the key when it takes it, so that the browser's own select-all of the page text never runs. The same command SHALL be reachable from the Edit menu of the desktop app (see `desktop-shell`).

#### Scenario: Select all selects every shape

- **WHEN** the document holds a Base, a Crew bar inside the Base and a free Turf, and the user presses the select-all shortcut of the platform
- **THEN** the three shapes are selected, each once, and no other shape is

#### Scenario: Delete after select all removes every shape in one step

- **WHEN** the user presses the select-all shortcut and then Delete, and presses undo once
- **THEN** the whole document is back with every shape, and one redo removes all of them again

#### Scenario: Select all makes every group a selected group

- **WHEN** two Crew bars form a group and the user presses the select-all shortcut
- **THEN** both bars are selected and the dashed outline of their group is drawn

#### Scenario: Select all cancels the browser's own select all

- **WHEN** the user presses the select-all shortcut on the board with no shape open for editing
- **THEN** the key event is canceled by the page, so that the browser selects no text of the page

#### Scenario: Select all while a text is open selects the text

- **WHEN** a post-it holding "Plan the quarter" is open for editing and the user presses the select-all shortcut
- **THEN** the whole text is selected in the editor, and the selection of the board is unchanged

#### Scenario: Select all in a text field leaves the board alone

- **WHEN** a post-it is open for editing, the link field of its toolbar has the focus and holds an address, and the user presses the select-all shortcut
- **THEN** the address is selected in the field, no shape of the board is selected, and the text of the post-it is not selected

#### Scenario: Select all in laser mode changes nothing

- **WHEN** a Base is selected, the user turns the laser pointer on and presses the select-all shortcut
- **THEN** the Base is still the only selected shape and the history holds no step

### Requirement: The arrow keys move the selection

The system SHALL move the selected shapes with the arrow keys: one press of ArrowLeft, ArrowRight, ArrowUp or ArrowDown SHALL move the selection by one document unit along its axis, and by ten document units with Shift. The distance SHALL be in document units, whatever the zoom. While the magnet of `grid-snap` is on, the step SHALL be the one the magnet gives the arrow keys (see `grid-snap`), and the position the press produces SHALL NOT be snapped onto a grid point. The move SHALL be the same as a drag: the system SHALL move every shape contained in a moved container by the same offset at every depth of the containment tree, SHALL move a shape selected together with one of its ancestors once, SHALL let the non-overlap rule clamp the whole moved set as one rigid body so that a press that would make two Bases overlap stops at exact contact and moves by nothing when no part of the step is free, SHALL recompute the parent of a moved shape as the drop of a drag does (see "The parent of a shape is recomputed when a move ends" in `shape-lifecycle`), and SHALL NOT apply the alignment guides of `alignment-guides`. Each press SHALL be one undo step of its own (see `undo-redo`), and the page SHALL cancel the key so that the window does not scroll. The commands SHALL do nothing with an empty selection, while a gesture runs, while a shape is open for editing, in laser mode, or with the focus in a text field, in a menu or in another control of the page; a key the user holds down SHALL be a press at each repeat.

#### Scenario: An arrow press moves the shape by one document unit

- **WHEN** a Crew bar at (100, 100) is selected and the user presses ArrowRight
- **THEN** the Crew bar is at (101, 100) and the history holds one step

#### Scenario: Shift and an arrow press move the shape by ten document units

- **WHEN** a Crew bar at (100, 100) is selected and the user holds Shift and presses ArrowDown
- **THEN** the Crew bar is at (100, 110)

#### Scenario: A container carries its subtree with the arrow keys

- **WHEN** a Crew bar that holds two avatars is selected and the user presses ArrowRight three times
- **THEN** the bar and both avatars have moved three document units to the right

#### Scenario: A Base stops at contact with another Base

- **WHEN** the non-overlap rule is on, two Bases lie side by side one unit apart, and the user selects the left one and presses ArrowRight twice
- **THEN** the left Base touches the right one without overlapping it, and no shape overlaps

#### Scenario: A member stops at contact with another Base

- **WHEN** a Crew bar is a member of a Base, another Base lies beside the bar, and the user selects the bar and presses ArrowRight past the point of contact
- **THEN** the bar stops at contact with the other Base without overlapping it, and the other Base has not moved

#### Scenario: A shape selected with its container moves once

- **WHEN** a Turf and the Crew bar it contains are selected and the user presses ArrowRight
- **THEN** the Turf and the bar have each moved one document unit, not two

#### Scenario: An arrow press with nothing selected does nothing

- **WHEN** nothing is selected and the user presses ArrowRight
- **THEN** no shape moves and the history holds no new step

#### Scenario: An arrow press while a text is open moves no shape

- **WHEN** a post-it is open for editing and the user presses ArrowRight
- **THEN** the caret moves in the text, no shape moves, and the history holds no new step

#### Scenario: An arrow press in laser mode moves nothing

- **WHEN** a Base is selected, the user turns the laser pointer on and presses ArrowRight
- **THEN** the Base has not moved and the history holds no step

#### Scenario: An arrow press with a menu open leaves the board alone

- **WHEN** a Crew bar is selected, the user opens the language menu and presses ArrowDown
- **THEN** the next entry of the menu has the focus and the Crew bar has not moved

#### Scenario: An arrow press is canceled by the page

- **WHEN** a Crew bar is selected and the user presses ArrowDown
- **THEN** the key event is canceled by the page
