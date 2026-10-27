# Spec Delta

## MODIFIED Requirements

### Requirement: Selecting one avatar shows its toolbar

The system SHALL show the avatar toolbar when exactly one avatar is selected, no gesture is running
and its name is not open for editing: above the avatar, or below it when there is no room above,
kept inside the board, in screen pixels so that its size does not follow the zoom, and following the
avatar when the camera moves. It SHALL hold six buttons, in this order: the four icon buttons Face,
Role, Name and Delete, then a divider and the Font and the Text color sub-menus of `text-style`;
each of the four icon buttons SHALL have an accessible name and a tooltip in the language of the
interface and no visible word, and the two sub-menus SHALL be those of the shape toolbars. The face
grid SHALL open in the secondary palette of "Every sub-menu of a toolbar opens in a secondary
palette" in `shape-toolbar`, so that opening it SHALL NOT change the size or the place of the
toolbar. It SHALL hold, after them and with a divider, the reset button of `text-box` when the avatar
carries a text box, and SHALL NOT show that button otherwise. It SHALL NOT be shown with no
selection, with several shapes selected, or when the only selected shape is another kind. A press on
one of its buttons SHALL NOT change the selection, and SHALL NOT start a drag or a click on the
board. The toolbar SHALL be reachable and operable with the keyboard (Tab, then Enter or Space).

#### Scenario: The toolbar appears on selection

- **WHEN** the user clicks an avatar
- **THEN** a toolbar with the buttons Face, Role, Name and Delete, then the font and the text color
  sub-menus, is shown above the avatar

#### Scenario: The face grid opens in a palette

- **WHEN** an avatar is selected, the user notes the box of its toolbar, and presses the Face button
- **THEN** the face palette is shown above the avatar toolbar, and the toolbar has the same box as
  before

#### Scenario: The toolbar goes under the avatar when there is no room

- **WHEN** an avatar lies at the top edge of the board and the user selects it
- **THEN** the toolbar is shown below the avatar, inside the board

#### Scenario: The toolbar has no visible text

- **WHEN** the avatar toolbar is shown
- **THEN** each of its buttons has an accessible name and no button contains visible text

#### Scenario: The toolbar holds the font and the text color

- **WHEN** an avatar is selected and the user presses the font button of its toolbar, then the text
  color button
- **THEN** the font palette is open, then the text color palette is open

#### Scenario: The toolbar is not shown for another kind

- **WHEN** the user selects a Crew bar
- **THEN** no avatar toolbar is shown

#### Scenario: The toolbar is not shown for two shapes

- **WHEN** the user selects an avatar and a Crew bar together
- **THEN** no avatar toolbar is shown

#### Scenario: The toolbar hides while the avatar is dragged

- **WHEN** the user presses an avatar and drags it
- **THEN** no avatar toolbar is shown during the drag, and it is shown again above the avatar after
  the drop

#### Scenario: The toolbar follows the camera

- **WHEN** an avatar is selected and the user pans the camera
- **THEN** the toolbar stays above the avatar

#### Scenario: A press on the toolbar keeps the selection

- **WHEN** an avatar is selected and the user presses the Role button
- **THEN** the avatar is still the only selected shape

#### Scenario: The toolbar works with the keyboard

- **WHEN** an avatar is selected and the user presses Tab until the Role button has the focus, then
  presses Enter
- **THEN** the role of the avatar changes

### Requirement: The face is chosen in a grid of every smiley

The system SHALL open, when the user presses the Face button, the face palette of "Every sub-menu of
a toolbar opens in a secondary palette" in `shape-toolbar`, carrying
`data-testid="avatar-face-palette"`, with the 125 faces of the set (`assets/avatars/smyley/flat/`),
each as a button showing the smiley and having an accessible name and a tooltip in the language of
the interface. The Face button SHALL expose the palette with `aria-expanded` and SHALL show the
current face. The button of the current face SHALL be shown as pressed. Pressing a face SHALL give
that face to the avatar and close the palette, as one undo step; pressing the current face SHALL
close the palette and add no undo step. Escape, or a press outside the palette and the toolbar,
SHALL close the palette without changing the avatar; Escape SHALL NOT clear the selection and SHALL
return the keyboard focus to the Face button. Every face of the palette SHALL be reachable with the
keyboard (Tab, then Enter or Space). The palette SHALL be drawn in screen pixels, SHALL be placed
above the avatar toolbar and below it when there is no room above, SHALL stay inside the board, and
SHALL scroll when the window is too short to show it all.

#### Scenario: The grid lists every smiley

- **WHEN** the user selects an avatar and presses the Face button
- **THEN** the palette shows 125 face buttons, each with an accessible name

#### Scenario: Choosing a face changes the avatar

- **WHEN** the user selects an avatar with the face "grinning-face", presses the Face button and
  presses the face "alien"
- **THEN** the avatar shows the face "alien", the palette is closed and the avatar is still selected

#### Scenario: The current face is marked

- **WHEN** the user opens the face palette on an avatar with the face "alien"
- **THEN** the face button "alien" is the only one shown as pressed

#### Scenario: The Face button shows the current face

- **WHEN** the user changes the face of the selected avatar to "alien"
- **THEN** the Face button of the toolbar shows the "alien" smiley

#### Scenario: Choosing the same face adds no step

- **WHEN** the user creates an avatar, changes its face to "alien", opens the palette again, presses
  "alien", and presses undo once
- **THEN** the avatar shows the face "grinning-face": the undo reverted the face change, not a second
  step for "alien"

#### Scenario: Escape closes the grid only

- **WHEN** the face palette is open and the user presses Escape
- **THEN** the palette is closed, the face is unchanged, the avatar is still selected, and the Face
  button has the keyboard focus

#### Scenario: A press outside closes the grid

- **WHEN** the face palette is open and the user clicks the empty canvas
- **THEN** the palette is closed, the face is unchanged and nothing is selected

#### Scenario: A face is chosen with the keyboard

- **WHEN** the face palette is open and the user presses Tab until the face "alien" has the focus,
  then presses Enter
- **THEN** the avatar shows the face "alien" and the palette is closed

#### Scenario: The grid scrolls in a short window

- **WHEN** the window is 400 pixels high and the face palette is open
- **THEN** every face can be reached by scrolling the palette, which stays inside the board
