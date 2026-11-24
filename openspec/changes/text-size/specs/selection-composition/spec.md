## MODIFIED Requirements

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
