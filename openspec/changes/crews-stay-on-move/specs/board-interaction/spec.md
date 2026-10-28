## ADDED Requirements

### Requirement: A Crew or a Forum leaves the Crews and Forums it holds in place

The system SHALL, when the shape that is moved is a Crew of any of the seven types or a Forum of any of the ten types, leave in place every shape it contains, at any depth, that is itself a Crew or a Forum, and everything those shapes contain; every other shape it contains, at every depth (avatars, free texts, a Turf), SHALL move with it by the same offset. The rule SHALL read the role of the moved shape and of each shape it contains, from the definition table (see `shape-definitions`), and never the name of a kind: a Crew or a Forum does not carry Crews or Forums. A Turf or a Base that is moved SHALL keep carrying its whole subtree, Crews and Forums included, and every Crew and Forum it holds SHALL move with it, with everything they hold, even when one of them holds another Crew. A shape that is selected SHALL always move, carried or not: when a Crew and a Crew it contains are selected together, both move by the same offset, and the inner Crew carries what it contains, except its own inner Crews and Forums. The rule SHALL hold for every way of moving a container: a drag with the mouse, a drag of a group, and the arrow keys; the alignment commands follow it too (see `selection-composition`). The Crews and Forums left in place SHALL lose their link to the moved shape at the end of the move (see "The parent of a shape is recomputed when a move ends" in `shape-lifecycle`). Duplicating by Alt and drag, copying, cutting and pasting SHALL NOT follow this rule: a copy carries its whole subtree (see `clipboard`), and a resize SHALL NOT follow it either (see `shape-resize`).

#### Scenario: A Crew bar carries its avatar and its free text but leaves its inner Crew
- **WHEN** a Crew bar holds an avatar, a free text and a smaller Crew bar, and the user drags the Crew bar 60 pixels to the right
- **THEN** the Crew bar, the avatar and the free text have moved by the same offset, and the inner Crew bar has not moved

#### Scenario: A Forum leaves its inner Forum and its inner Crew
- **WHEN** a Forum holds an avatar, another Forum and a Crew bar, and the user drags the outer Forum
- **THEN** the outer Forum and its avatar have moved by the same offset, and the inner Forum and the Crew bar have not moved

#### Scenario: What is inside a Crew that stays is not carried
- **WHEN** a Crew bar holds an inner Crew bar that holds an avatar, and the user drags the outer Crew bar
- **THEN** the outer Crew bar has moved, and neither the inner Crew bar nor its avatar has moved

#### Scenario: A Crew under a Turf held by a Forum stays
- **WHEN** a Forum holds a Turf that holds a Crew bar, and the user drags the Forum
- **THEN** the Forum and the Turf have moved by the same offset, and the Crew bar has not moved

#### Scenario: A Turf still carries its Crews
- **WHEN** a Turf holds a Crew bar that holds an inner Crew bar and an avatar, and the user drags the Turf
- **THEN** the Turf, the Crew bar, the inner Crew bar and the avatar have moved by the same offset

#### Scenario: A Base still carries its Turf, Crews and Forums
- **WHEN** a Base holds a Turf, a Crew bar and a Forum, the Crew bar holds an inner Crew bar, and the user drags the Base
- **THEN** every one of them has moved by the same offset

#### Scenario: A Crew selected with its inner Crew moves it too
- **WHEN** a Crew bar holds an inner Crew bar that holds an avatar, the user selects both Crew bars and drags one of them
- **THEN** both Crew bars and the avatar have moved by the same offset, and the inner Crew bar is still contained by the outer one

#### Scenario: A Crew selected with its Base carries the inner Crew with the Base
- **WHEN** a Base holds a Crew bar that holds an inner Crew bar, the user selects the Base and the outer Crew bar and drags the Base
- **THEN** the Base, the outer Crew bar and the inner Crew bar have moved by the same offset

#### Scenario: A group of Crews moves its shapes and leaves the inner Crew
- **WHEN** a group holds two Crew bars, the first holds an inner Crew bar that is not in the group, and the user drags the group
- **THEN** the two Crew bars have moved by the same offset and the inner Crew bar has not moved

#### Scenario: Escape during the drag leaves every link as it was
- **WHEN** the user drags a Crew bar that holds an inner Crew bar, presses Escape while the pointer is still down, and releases
- **THEN** both Crew bars are where they were and the inner Crew bar is still contained by the Crew bar

#### Scenario: A Post-it on a Crew bar stays where it is
- **WHEN** a Post-it lies over a Crew bar and the user drags the Crew bar
- **THEN** the Post-it has not moved

#### Scenario: An Alt drag duplicates the whole subtree
- **WHEN** a Crew bar holds an inner Crew bar and an avatar, and the user presses Alt on the Crew bar and drags
- **THEN** the copy of the Crew bar holds a copy of the inner Crew bar and a copy of the avatar, and the original shapes have not moved

#### Scenario: A pasted Crew bar keeps its inner Crew
- **WHEN** a Crew bar holds an inner Crew bar, and the user copies the Crew bar and pastes
- **THEN** the pasted Crew bar holds a pasted copy of the inner Crew bar

## MODIFIED Requirements

### Requirement: Moving a Base with its members

The system SHALL move every shape contained in a moved container by the same offset as the container, at every depth of the containment tree, when the container moves, except the Crews and Forums that a moved Crew or a moved Forum leaves in place (see "A Crew or a Forum leaves the Crews and Forums it holds in place"), whether the drag starts on its outline or anywhere inside it. Moving a contained shape alone SHALL NOT move its ancestors, and the shapes it contains SHALL move with it. When several shapes are selected, pressing on any of them and dragging without Shift and without Alt SHALL move the whole selection by the same offset, and a shape selected together with one of its ancestors SHALL move once, carried by the ancestor when the ancestor carries it, and by the same offset as a selected shape when it does not; a press with Shift starts a rectangle (see "Selecting with a rectangle") and a press with Alt starts a duplicate (see "Alt and a drag duplicate a shape"), and neither moves the pressed shape. The parent of a moved shape SHALL be recomputed at the drop as "The parent of a shape is recomputed when a move ends" in `shape-lifecycle` states. While the magnet is on (see `grid-snap`), the top-left corner of the bounding box of the moved set SHALL land on the nearest grid point, and the whole set SHALL move by the same offset, so that the shapes contained in a container, the shapes of a selection and the shapes of a group SHALL NOT be snapped on their own. While the guides are on (see `alignment-guides`), the moved set SHALL also shift, on each axis independently, onto the alignment lines of the other shapes, by the same offset for every shape of the set, so that a contained shape, a shape of a selection and a shape of a group SHALL NOT be aligned on their own.

#### Scenario: Members follow their Base
- **WHEN** the user drags a Base that has two members
- **THEN** the Base and both members have moved by the same offset

#### Scenario: A drag from inside a Base moves it with its members
- **WHEN** the user presses inside a Base that has two members, at a point covered by no member, and drags 40 pixels
- **THEN** the Base and both members have moved by the same offset

#### Scenario: A member moves alone
- **WHEN** the user drags a member of a Base
- **THEN** only that member moves and the Base and the other members stay in place

#### Scenario: A Base moves its whole tree
- **WHEN** a Base holds a Turf, the Turf holds a Crew bar and the Crew bar holds an avatar, and the user drags the Base
- **THEN** the Base, the Turf, the Crew bar and the avatar have moved by the same offset

#### Scenario: A Turf moves its Crews and their avatars but not its Base
- **WHEN** a Base holds a Turf, the Turf holds a Crew bar and the Crew bar holds an avatar, and the user drags the Turf
- **THEN** the Turf, the Crew bar and the avatar have moved by the same offset, and the Base has not moved

#### Scenario: A shape selected with its ancestor moves once
- **WHEN** a Base and the Crew bar it contains are selected and the user drags the Base 40 pixels to the right
- **THEN** the Base and the Crew bar have each moved 40 pixels, not 80

#### Scenario: A selection moves as a whole
- **WHEN** two Bases are selected and the user drags one of them
- **THEN** both Bases and their members move by the same offset

#### Scenario: The magnet lands a moved shape on the grid
- **WHEN** the magnet is on and the user drags a Crew bar by a distance that is not a multiple of 20 document units
- **THEN** the top-left corner of the Crew bar is at a multiple of 20 on both axes

#### Scenario: The magnet uses the top-left of a Base and its members
- **WHEN** the magnet is on, a Base at an off-grid place holds a member that overhangs its top left, and the user drags the Base
- **THEN** the top-left corner of the bounding box of the Base and its member is at a multiple of 20 on both axes, they moved by the same offset, and the Base is not snapped on its own

#### Scenario: A selection snaps as one block
- **WHEN** the magnet is on and two off-grid shapes are selected with Shift and the user drags one of them
- **THEN** the top-left corner of their bounding box is at a multiple of 20 on both axes, and both shapes moved by the same offset

#### Scenario: A group snaps as one block
- **WHEN** the magnet is on and the user drags a group of two off-grid shapes
- **THEN** the top-left corner of the bounding box of the group is at a multiple of 20 on both axes, and both shapes moved by the same offset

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

- **WHEN** a Crew bar is selected, the user opens the language menu and presses ArrowDown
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
