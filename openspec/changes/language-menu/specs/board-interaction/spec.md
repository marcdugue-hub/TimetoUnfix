# Spec Delta

## MODIFIED Requirements

### Requirement: The arrow keys move the selection

The system SHALL move the selected shapes with the arrow keys: one press of ArrowLeft, ArrowRight, ArrowUp or ArrowDown SHALL move the selection by one document unit along its axis, and by ten document units with Shift. The distance SHALL be in document units, whatever the zoom. While the magnet of `grid-snap` is on, the step SHALL be the one the magnet gives the arrow keys (see `grid-snap`), and the position the press produces SHALL NOT be snapped onto a grid point. The move SHALL be the same as a drag: the system SHALL move every shape contained in a moved container by the same offset at every depth of the containment tree, except the Crews and Forums that a moved Crew or a moved Forum leaves in place (see "A Crew or a Forum leaves the Crews and Forums it holds in place"), SHALL move a shape selected together with one of its ancestors once, SHALL let the non-overlap rule clamp the whole moved set as one rigid body so that a press that would make two Bases overlap stops at exact contact and moves by nothing when no part of the step is free, SHALL recompute the parent of a moved shape as the drop of a drag does (see "The parent of a shape is recomputed when a move ends" in `shape-lifecycle`), and SHALL NOT apply the alignment guides of `alignment-guides`. Each press SHALL be one undo step of its own (see `undo-redo`), and the page SHALL cancel the key so that the window does not scroll. The commands SHALL do nothing with an empty selection, while a gesture runs, while a shape is open for editing, in laser mode, or with the focus in a text field, in a menu or in another control of the page; a key the user holds down SHALL be a press at each repeat.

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

- **WHEN** a Crew bar is selected, the user opens the zoom menu and presses ArrowDown
- **THEN** the next entry of the menu has the focus and the Crew bar has not moved

#### Scenario: An arrow press is canceled by the page

- **WHEN** a Crew bar is selected and the user presses ArrowDown
- **THEN** the key event is canceled by the page

#### Scenario: A Crew with the arrow keys leaves its inner Crew
- **WHEN** a Crew bar that holds an avatar and an inner Crew bar is selected and the user presses ArrowRight three times
- **THEN** the Crew bar and the avatar have moved three document units to the right, the inner Crew bar has not moved, and the history holds three steps

#### Scenario: Two selected Crews move together with the arrow keys
- **WHEN** a Crew bar and the inner Crew bar it holds are selected and the user presses ArrowDown
- **THEN** both Crew bars have moved one document unit down
