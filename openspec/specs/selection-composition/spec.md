# selection-composition Specification

## Purpose

Lets the user put several selected shapes in line or give them the same size with one gesture from a small palette: the eight composition commands, the reference they work from, and what they do to selected shapes, to the members of a Base, and to the Bases the non-overlap rule keeps apart.

## Requirements

### Requirement: The first selected shape is the reference

The system SHALL take the reference of every command from the order of the selection: the unit (see `groups`) of the first selected shape. A click without Shift SHALL make the clicked shape's unit the only selected unit. Holding Shift while clicking SHALL add the clicked shape's unit at the end of the order, or remove it from the selection leaving the order of the other units as it was. A rectangle, a lasso and any selection that carries no order SHALL be read from the top-left-most unit: the smallest top edge of its bounding box, then the smallest left edge. A rectangle or a lasso that adds to the selection SHALL keep the order of the selection of before the press and SHALL append the units it touches in that same order, from the top-left-most, so that the first unit of before the press stays the reference. A unit SHALL be read by the bounding box of its shapes, and a group SHALL be read by the box that holds all of them. A member whose Base is also selected SHALL NOT be the reference: the reference SHALL be the first selected shape whose unit is not such a member. The reference SHALL never move and never change size, whatever the command.

#### Scenario: The first clicked shape is the reference
- **WHEN** the user clicks a bar that is 100 wide, Shift-clicks a bar that is 200 wide, and presses "Same width"
- **THEN** the second bar is 100 wide and the first bar has not changed

#### Scenario: A removed shape leaves the order of the others
- **WHEN** the user clicks bar A, Shift-clicks bar B, Shift-clicks bar C, Shift-clicks B again to remove it, and presses "Same width"
- **THEN** C takes the width of A and A has not changed

#### Scenario: A rectangle selection reads its reference from the top-left
- **WHEN** the user drags a rectangle over two bars, the narrower one being above and to the left of the wider one, and presses "Same width"
- **THEN** the wider bar takes the width of the narrower one

#### Scenario: A lasso selection reads its reference from the top-left
- **WHEN** the user draws a lasso around two bars, the narrower one being above and to the left of the wider one, and presses "Same width"
- **THEN** the wider bar takes the width of the narrower one

#### Scenario: A carried member is not the reference
- **WHEN** the user clicks a Crew that is a member of a Base, Shift-clicks its Base, Shift-clicks a free bar, and presses "Same width"
- **THEN** the free bar takes the width of the Base and the Crew has not changed

#### Scenario: A group is the reference by the box of its shapes
- **WHEN** the user clicks a group whose box is 300 wide, Shift-clicks a free bar that is 100 wide, and presses "Same width"
- **THEN** the free bar is 300 wide and no shape of the group has changed

#### Scenario: A rectangle reads a group from the top-left of its box
- **WHEN** the user drags a rectangle over a group and a free bar, the group's box being above and to the left of the bar, and presses "Align left"
- **THEN** the bar takes the left edge of the group's box

#### Scenario: An additive selection keeps the reference of before the press
- **WHEN** a bar that is 100 wide is selected, the user holds Shift and drags a rectangle over a bar that is 200 wide, and presses "Same width"
- **THEN** the second bar is 100 wide and the first bar has not changed

### Requirement: Same width and same height copy one side of the reference

The system SHALL set the width of every other selected shape to the width of the reference when the user presses "Same width", and its height when the user presses "Same height", keeping the top-left corner of the shape and changing nothing else: no other coordinate, no size on the other axis, no kind, no label, no parent and no place in the paint order. A shape that cannot be resized SHALL be left as it is and SHALL NOT take the size of the reference. A group SHALL be left as it is by the two commands, because a group has no resize: its shapes SHALL keep their size and place. A shape SHALL never go below the minimum size of its kind; a kind whose text grows its shape (the Post-it, the free text) SHALL keep the height its text needs at its width, which the page measures and hands to the core as data. A container whose width or height the command changes SHALL scale the shapes it holds as a resize with a handle does, at every depth (see `shape-resize`).

#### Scenario: Same width takes the width of the reference
- **WHEN** the user selects a bar that is 100 wide and Shift-clicks a bar that is 200 wide, then presses "Same width"
- **THEN** the second bar is 100 wide, its top-left corner has not moved, and the first bar has not changed

#### Scenario: Same height takes the height of the reference
- **WHEN** the user selects a bar that is 44 high and Shift-clicks a Turf that is 200 high, then presses "Same height"
- **THEN** the Turf is 44 high, its top-left corner has not moved, and the bar has not changed

#### Scenario: Same width on a Turf scales its Crews
- **WHEN** the user selects a bar that is 100 wide and Shift-clicks a Turf that is 200 wide and holds a Crew bar that is 120 wide, then presses "Same width"
- **THEN** the Turf is 100 wide, its top-left corner has not moved, and the Crew bar is 60 wide at the same relative place in the Turf

#### Scenario: An avatar is left as it is by same width
- **WHEN** the user selects a bar and Shift-clicks an avatar, then presses "Same width"
- **THEN** the avatar has the size it had and the bar has not changed

#### Scenario: A shape stops at the minimum width of its kind
- **WHEN** the user selects a bar that is 20 wide and Shift-clicks a bar that is 200 wide, then presses "Same width"
- **THEN** the second bar is 40 wide, the minimum of a Crew, and the first bar has not changed

#### Scenario: A Post-it keeps the height its text needs
- **WHEN** the user selects a bar that is 44 high and Shift-clicks a Post-it whose text needs more height, then presses "Same height"
- **THEN** the Post-it is as high as its text needs at its width, and not 44

#### Scenario: A group is left as it is by same width and same height
- **WHEN** the user selects a bar and Shift-clicks a group, then presses "Same width" and "Same height"
- **THEN** every shape of the group keeps its size and its place, and the bar has not changed

### Requirement: The alignment commands put one edge or center on the reference

The system SHALL move every other selected unit, when the user presses one of the six alignment buttons, so that the left edge, the horizontal center, the right edge, the top edge, the vertical center or the bottom edge of its bounding box — following the button, in the order align left, align center, align right, align top, align middle, align bottom — lies on that edge or center of the reference's bounding box. The command SHALL move every shape of the unit by the same offset, so that a group moves as one rigid body, and SHALL NOT change the size of a shape and SHALL NOT change the coordinate on the other axis. A Base in the moving unit SHALL carry its members with it, and a shape that is both in the unit and a member of a Base in the unit SHALL be moved once. A member whose Base is not selected SHALL be moved with the group like any other shape of it.

#### Scenario: Align left puts the left edges on the reference
- **WHEN** the reference is at a left edge of 100 and the user presses "Align left"
- **THEN** every other selected shape has a left edge of 100, and its size and top edge have not changed

#### Scenario: Align center centers every other shape on the reference
- **WHEN** the user presses "Align center"
- **THEN** the center of every other selected shape is at the horizontal center of the reference, and its size and top edge have not changed

#### Scenario: Align right puts the right edges on the reference
- **WHEN** the user presses "Align right"
- **THEN** the right edge of every other selected shape is at the right edge of the reference, and its size and top edge have not changed

#### Scenario: Align top puts the top edges on the reference
- **WHEN** the user presses "Align top"
- **THEN** every other selected shape has the top edge of the reference, and its size and left edge have not changed

#### Scenario: Align middle centers every other shape vertically on the reference
- **WHEN** the user presses "Align middle"
- **THEN** the center of every other selected shape is at the vertical center of the reference, and its size and left edge have not changed

#### Scenario: Align bottom puts the bottom edges on the reference
- **WHEN** the user presses "Align bottom"
- **THEN** the bottom edge of every other selected shape is at the bottom edge of the reference, and its size and left edge have not changed

#### Scenario: Align left moves a whole group to the reference
- **WHEN** the user selects a free bar and Shift-clicks a group of two bars whose box is 80 units to the right of the bar, then presses "Align left"
- **THEN** both bars of the group have moved by exactly 80 units to the left, the group's box has the left edge of the bar, and the bar has not changed

#### Scenario: Align top moves every shape of a group by the same offset
- **WHEN** the user selects a free bar and Shift-clicks a group of two bars and a Turf, then presses "Align top"
- **THEN** the two bars and the Turf have moved by the same offset, their sizes have not changed, and the free bar has not changed

#### Scenario: A Base in a moving group carries its member once
- **WHEN** the user selects a free bar and Shift-clicks a group that holds a Base and its member, then presses "Align left"
- **THEN** the Base, its member and the other shapes of the group have moved by the same offset, and the member has moved by that offset once

### Requirement: A Base selected with a member carries that member

A shape whose container is also selected SHALL be carried by that container: the command SHALL NOT align it or resize it on its own, and it SHALL keep its offset from the container, so that it follows the container when the container moves and keeps its relative place when a Base is resized (see `shape-resize`). This SHALL hold at every depth: a shape whose ancestor — its parent, its parent's parent, and so on — is selected SHALL be carried, whether that ancestor is a Base, a Turf, a Crew or a Forum. A container that a command moves SHALL move every shape it contains with it, selected or not, except that a Crew or a Forum that a command moves SHALL leave in place the Crews and Forums it contains and everything those hold, as a drag does (see "A Crew or a Forum leaves the Crews and Forums it holds in place" in `board-interaction`); the Crews and Forums left in place SHALL get their parent recomputed at the end of the command, in its undo step (see "The parent of a shape is recomputed when a move ends" in `shape-lifecycle`). For the alignment commands, a Crew or a Forum selected together with a Crew or a Forum that contains it SHALL NOT be carried by it: it SHALL be a unit of its own, aligned like any other selected shape and possibly the reference, while a shape carried through a Base or a Turf stays carried. The same width and the same height commands are not concerned: the shapes a resized container holds are scaled by the member scaling setting (see `shape-resize`). A shape whose ancestors are not selected SHALL be aligned or resized on its own, and its containers SHALL NOT move.

#### Scenario: A member follows its Base when the Base is aligned
- **WHEN** the user selects a free bar, Shift-clicks a Base holding a Crew bar, and presses "Align top"
- **THEN** the Base and the Crew bar have moved by the same offset and the Crew bar is still a member of the Base

#### Scenario: A selected member of a selected Base is not aligned on its own
- **WHEN** the user clicks a Crew bar that is a member of a Base, Shift-clicks its Base, Shift-clicks a free bar, and presses "Align top"
- **THEN** the free bar takes the top edge of the Base and the Crew bar keeps its offset from the Base

#### Scenario: A member whose Base is not selected is aligned alone
- **WHEN** the user clicks a Crew bar that is a member of a Base, Shift-clicks a free bar, and presses "Align left"
- **THEN** the Crew bar is aligned on the free bar, and its Base has not moved

#### Scenario: A Turf carries the Crew it contains when it is aligned
- **WHEN** the user selects a free bar, Shift-clicks a Turf holding a Crew bar, and presses "Align top"
- **THEN** the Turf and the Crew bar have moved by the same offset, and the Crew bar is still contained by the Turf

#### Scenario: A shape carried through two depths is not aligned on its own
- **WHEN** the user clicks a Crew bar that lies in a Base through a Turf, Shift-clicks its Base, Shift-clicks a free bar, and presses "Align left"
- **THEN** the free bar is aligned on the Base, and the Crew bar keeps its offset from the Turf

#### Scenario: Aligning a Crew leaves its inner Crew in place
- **WHEN** a Crew bar holds an avatar and an inner Crew bar, the user selects a free bar, Shift-clicks the Crew bar, and presses "Align top"
- **THEN** the Crew bar and its avatar have moved by the same offset, and the inner Crew bar has not moved

#### Scenario: A Crew and its inner Crew both selected are aligned on their own
- **WHEN** the user selects a free bar, Shift-clicks a Crew bar that holds an inner Crew bar and Shift-clicks the inner Crew bar, and presses "Align left"
- **THEN** both Crew bars have the left edge of the free bar, and neither is carried by the other

#### Scenario: Aligning a Turf still carries its Crew and the inner Crew
- **WHEN** the user selects a free bar, Shift-clicks a Turf that holds a Crew bar with an inner Crew bar, and presses "Align top"
- **THEN** the Turf, the Crew bar and the inner Crew bar have moved by the same offset

#### Scenario: A Crew left in place by an alignment is detached in the same step
- **WHEN** the user aligns a Crew bar that holds an inner Crew bar so that the inner Crew bar no longer lies under it, then presses undo once and redo once
- **THEN** the undo gives the inner Crew bar its former parent and the redo gives the new parent back, and the history holds one step for the command

### Requirement: The composition palette serves the selection

The system SHALL show the composition palette when the selection holds two or more units (see `groups`), whatever the way they were selected, when no gesture is running (no drag, no resize, no rectangle, no lasso and no duplicate drag) and when no shape is open for editing. It SHALL also show when the selection is exactly one selected group (see `groups`), an outermost group or a descended inner group, even though that group holds several shapes, and it SHALL then hold the Group/Ungroup button only. It SHALL be placed above the bounding box of the selected shapes, or below that box when there is no room above, kept inside the board, drawn in screen pixels so that its size does not follow the zoom, and it SHALL follow the camera and the shapes. It SHALL hold eight icon-only buttons, in this order: same width, same height, align left, align center, align right, align top, align middle, align bottom; each SHALL have an accessible name and a tooltip in the language of the interface and SHALL contain no visible word. It SHALL hold one Group/Ungroup button after the eight buttons: it SHALL show Ungroup when the selection is exactly one selected group, outermost or inner, and Group otherwise, that is when the selection holds two or more units. The accessible name, the tooltip and the pictogram of that button SHALL follow its state, and a press on it SHALL ungroup that one group one level when it shows Ungroup, or group the units when it shows Group, as `groups` states; a selection of a group with another shape SHALL therefore group, and Cmd/Ctrl+Shift+G SHALL stay the only way to ungroup there. When the selection holds two or more units and at least one selected shape, the members of a selected group included, carries text, the palette SHALL hold, after the Group/Ungroup button and a divider, the text size control of "The text size applies to every selected element that carries text" in `text-style`; it SHALL hold no text size control otherwise, and none when the selection is exactly one selected group. A press on the palette SHALL NOT change the selection and SHALL NOT start a drag, a click or a selection on the board. The palette SHALL NOT be shown for no shape or for one shape alone. It SHALL be reachable and operable with the keyboard (Tab, then Enter or Space).

#### Scenario: The palette appears for two selected shapes
- **WHEN** the user clicks a Crew bar and Shift-clicks a second Crew bar
- **THEN** a palette is shown above the bounding box of the two bars, and both bars are selected

#### Scenario: The palette appears after a rectangle selection
- **WHEN** the user drags a rectangle over two Crew bars
- **THEN** the palette is shown

#### Scenario: The eight buttons are in order and named in English
- **WHEN** the composition palette is shown in English for two free shapes
- **THEN** its first eight buttons are named "Same width", "Same height", "Align left", "Align center", "Align right", "Align top", "Align middle" and "Align bottom", in that order, its ninth button is named "Group", and no button contains a visible word

#### Scenario: The names of the buttons follow the language
- **WHEN** the interface is in French and the composition palette is shown
- **THEN** its eight first buttons are named "Même largeur", "Même hauteur", "Aligner à gauche", "Aligner au centre", "Aligner à droite", "Aligner en haut", "Aligner au milieu" and "Aligner en bas", in that order

#### Scenario: A button is named by its tooltip too
- **WHEN** the pointer rests on the "Same width" button of the palette
- **THEN** a tooltip reading "Same width" is shown

#### Scenario: The palette goes under the selection when there is no room above
- **WHEN** two shapes at the top edge of the board are selected
- **THEN** the palette is shown below their bounding box, inside the board

#### Scenario: The palette stays inside the board
- **WHEN** two shapes at the right edge of the board are selected
- **THEN** the whole palette is inside the board

#### Scenario: The palette is not shown for one shape
- **WHEN** the user clicks a Crew bar
- **THEN** no composition palette is shown

#### Scenario: The palette goes with the selection
- **WHEN** two shapes are selected and the user clicks the empty canvas
- **THEN** no composition palette is shown

#### Scenario: The palette hides while the selection is dragged and follows it after the drop
- **WHEN** the user presses one of two selected shapes and drags the selection
- **THEN** no palette is shown during the drag, and it is shown again above the selection at its new place after the release

#### Scenario: The palette hides while a text is open
- **WHEN** the user double-clicks a selected Post-it so that its text is open for editing
- **THEN** no palette is shown, and it is back after the user leaves the edit mode

#### Scenario: The palette follows the camera
- **WHEN** two shapes are selected and the user pans the camera
- **THEN** the palette stays above their bounding box

#### Scenario: The palette keeps its size when the camera zooms
- **WHEN** two shapes are selected at 100 % zoom and the user zooms to 200 %
- **THEN** the palette is still the same size on the screen and still above the bounding box

#### Scenario: A press on the palette keeps the selection
- **WHEN** two shapes are selected and the user presses a button of the palette
- **THEN** both shapes are still selected and the palette is still shown

#### Scenario: The palette works with the keyboard
- **WHEN** two shapes are selected, the user presses Tab until the "Align left" button has the focus, then presses Enter
- **THEN** the two shapes are aligned left

#### Scenario: One selected group shows the Ungroup button only
- **WHEN** the user clicks a shape of a group of three shapes
- **THEN** the palette is shown above the box of the group with one button named "Ungroup", and no other button

#### Scenario: A descended inner group shows the Ungroup button only
- **WHEN** a group holds an inner group of two bars and a Turf, and the user clicks one of the bars twice so that the inner group is selected
- **THEN** the palette is shown above the box of the inner group with one button named "Ungroup", and no other button

#### Scenario: The palette shows Group for two units
- **WHEN** the user selects two free Crew bars
- **THEN** the palette holds the eight composition buttons followed by one button named "Group", and no button named "Ungroup"

#### Scenario: The palette shows the Group state for a group selected with another unit
- **WHEN** the user selects a group with a click and Shift-clicks a free Crew bar
- **THEN** the palette holds the eight composition buttons followed by one button named "Group", and no button named "Ungroup"

#### Scenario: The palette shows the Group state for three units with a nested group
- **WHEN** the user clicks an outer group that holds an inner group of two bars and a Turf, then Shift-clicks a free Crew bar and a second free Crew bar
- **THEN** the palette holds the eight composition buttons followed by one button named "Group", and no button named "Ungroup"

#### Scenario: Group and Ungroup are named in the language
- **WHEN** the interface is in French, two units including a group are selected, and then exactly one group is selected
- **THEN** the one button reads "Grouper" in the first case and "Dégrouper" in the second

#### Scenario: The palette holds the text size control for texts
- **WHEN** the user clicks a Post-it and Shift-clicks a Governance Crew
- **THEN** the palette holds the eight buttons, the Group button, then the text size control

#### Scenario: The palette holds no text size control for one group
- **WHEN** the user clicks a shape of a group of three Post-its
- **THEN** the palette holds the Ungroup button and no text size control

### Requirement: A composition command that takes a Base under the threshold ends it as a marker of 64 by 64

The system SHALL set, when a composition command that changes the width or the height of a Base ends ("Same width", "Same height"), every Base that is then in marker mode (see `base-marker`) to 64 by 64 document units around the center of the box the command gave it, in the same undo step as the command. The command SHALL otherwise be as it is: a Base that holds a shape SHALL stop at 96 on the side (see `shape-resize`), the threshold SHALL stay 96, and the other shapes SHALL be left as the command leaves them.

#### Scenario: Same width with a narrow reference ends 64 by 64
- **WHEN** the user presses "Same width" on an empty 416 by 400 Base with a reference Base that is 80 wide
- **THEN** the Base is 64 by 64, its center is the center of the 80 by 400 box the command gave it, and it is drawn as a marker

#### Scenario: Same height with a short reference ends 64 by 64
- **WHEN** the user presses "Same height" on an empty 416 by 400 Base with a reference Base that is 70 high
- **THEN** the Base is 64 by 64, its center is the center of the 416 by 70 box the command gave it, and it is drawn as a marker

### Requirement: The selection and the composition commands work on the current page

The system SHALL select only shapes of the current page, by a click, a rectangle, a lasso and the select-all shortcut, SHALL read the reference and the units (see `groups`) among the shapes of that page, and SHALL apply the eight composition commands to the selected shapes of that page, so that no shape of another page is selected, moved or resized by them. The selection is remembered per page (see "Each page remembers its camera and its selection" in `pages`): switching page SHALL show the page with the selection it had, and the composition palette SHALL follow the selection of the page that is current.

#### Scenario: Select all takes the shapes of the page
- **WHEN** the first page holds two Crew bars, the second page holds three, and the user presses the select-all shortcut on the second page
- **THEN** exactly the three shapes of the second page are selected

#### Scenario: A rectangle selects on its page
- **WHEN** the first page holds a Crew bar, and the user drags a selection rectangle around the place of that bar on the second page, which holds no shape there
- **THEN** nothing is selected

#### Scenario: A composition command leaves the other pages alone
- **WHEN** the first page holds a bar 100 wide, the second page holds a bar 200 wide and a bar 300 wide, and the user selects the two bars of the second page and presses "Same width"
- **THEN** the third bar is 200 wide, and the bar of the first page is still 100 wide

#### Scenario: The palette follows the page
- **WHEN** two bars are selected on the first page and the user switches to the second page, where nothing is selected
- **THEN** the composition palette is not shown, and it is shown again for the two bars when the user switches back

### Requirement: The composition commands leave the connectors aside

The system SHALL count a selected connector (see `connectors`) as a unit of the selection for showing the composition palette, and SHALL leave it aside in the eight commands: a connector SHALL never be the reference (the reference is the first selected unit that is not a connector), SHALL NOT be aligned, and SHALL NOT take the width or the height of the reference. A connector attached to a shape that a command moves or resizes SHALL follow it (see "A connector follows its elements live" in `connectors`), in the undo step of the command. A selection whose units are all connectors, or that holds a single unit besides its connectors, SHALL leave every shape where it is when a command is pressed.

#### Scenario: A connector is never the reference
- **WHEN** the user clicks the line of a connector, then Shift-clicks a Crew bar A and a Crew bar B, and presses align left
- **THEN** B has the left edge of A, A has not moved, and the connector is not the reference

#### Scenario: An aligned element takes its connector along
- **WHEN** rectangles A and B are joined by a connector, the user selects A then B with Shift and presses align top
- **THEN** B has the top edge of A, the connector ends on the moved anchor of B, and one undo gives back B and the route together

#### Scenario: Same width does not resize a connector
- **WHEN** a Crew bar A, a connector with two free ends and a Crew bar B are selected in that order and the user presses Same width
- **THEN** B has the width of A, and the two ends and the route of the connector have not changed

### Requirement: The connection handles are for one element alone

The system SHALL draw no connection handle (see "A selected element shows four connection handles" in `connectors`) when the selection holds more than one shape: when it holds two or more units, while the composition palette is shown, and when it is one selected group, while the palette holds the Ungroup button. A shape of a group that the user reaches by going down into the group, so that it is the only selected shape, SHALL show its connection handles as any shape selected alone. A press on the composition palette SHALL never draw a connector.

#### Scenario: Two selected elements show no connection handle
- **WHEN** the user clicks a rectangle A, Shift-clicks a rectangle B, and then clicks A alone
- **THEN** while A and B are selected the composition palette is shown and no connection handle is drawn, and once A is selected alone its four connection handles are drawn and no palette is shown

#### Scenario: A selected group shows no connection handle
- **WHEN** the user clicks a rectangle of a group of two rectangles
- **THEN** the palette shows the Ungroup button and no connection handle is drawn

#### Scenario: A shape reached inside a group shows its handles
- **WHEN** the user clicks a rectangle of a group of two rectangles, then clicks the same rectangle again so that it is the only selected shape
- **THEN** the four connection handles of that rectangle are drawn
