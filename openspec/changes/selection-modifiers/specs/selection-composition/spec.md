# Spec Delta

## REMOVED Requirements

### Requirement: The composition palette shows for several selected shapes
**Reason**: The palette now holds one Group/Ungroup button instead of a Group button followed by an Ungroup button, so that a group selected alone offers its ungrouping without a second, dead button. The scenario "The palette shows Group and Ungroup when a group is selected with another unit" states the two buttons and cannot be carried over under its name; the scenario "Group and Ungroup are named in the language" stated the names of the last two buttons.
**Migration**: The requirement is replaced by "The composition palette serves the selection", which keeps every other scenario unchanged and states the one button: it shows Ungroup for exactly one selected group, outermost or inner, and Group otherwise when two units or more are selected, with its name and pictogram following the state. "The palette shows Group and Ungroup when a group is selected with another unit" becomes "The palette shows the Group state for a group selected with another unit", and "Group and Ungroup are named in the language" now reads the name of the one button in its two states.

## MODIFIED Requirements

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

## ADDED Requirements

### Requirement: The composition palette serves the selection

The system SHALL show the composition palette when the selection holds two or more units (see `groups`), whatever the way they were selected, when no gesture is running (no drag, no resize, no rectangle, no lasso and no duplicate drag) and when no shape is open for editing. It SHALL also show when the selection is exactly one selected group (see `groups`), an outermost group or a descended inner group, even though that group holds several shapes, and it SHALL then hold the Group/Ungroup button only. It SHALL be placed above the bounding box of the selected shapes, or below that box when there is no room above, kept inside the board, drawn in screen pixels so that its size does not follow the zoom, and it SHALL follow the camera and the shapes. It SHALL hold eight icon-only buttons, in this order: same width, same height, align left, align center, align right, align top, align middle, align bottom; each SHALL have an accessible name and a tooltip in the language of the interface and SHALL contain no visible word. It SHALL hold one Group/Ungroup button after the eight buttons: it SHALL show Ungroup when the selection is exactly one selected group, outermost or inner, and Group otherwise, that is when the selection holds two or more units. The accessible name, the tooltip and the pictogram of that button SHALL follow its state, and a press on it SHALL ungroup that one group one level when it shows Ungroup, or group the units when it shows Group, as `groups` states; a selection of a group with another shape SHALL therefore group, and Cmd/Ctrl+Shift+G SHALL stay the only way to ungroup there. A press on the palette SHALL NOT change the selection and SHALL NOT start a drag, a click or a selection on the board. The palette SHALL NOT be shown for no shape or for one shape alone. It SHALL be reachable and operable with the keyboard (Tab, then Enter or Space).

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
