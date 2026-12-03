# shape-toolbar Specification

## Purpose

Defines the floating toolbar of a single selected Crew, Forum or Turf, the reusable color sub-menu it holds, and the fifteen swatches of the shared color palette that color the disc behind a pictogram. The Base keeps its own toolbar (`base-toolbar`), which holds the same sub-menu, so that the color of a disc is chosen the same way on every kind.

## Requirements

### Requirement: Selecting one Crew, Forum or Turf shows its toolbar

The system SHALL show the shape toolbar when exactly one shape is selected, the kind of that shape has a pictogram (see `shape-icons`) and is not a Base, no gesture is running (no drag, no resize, no rectangle and no lasso) and the label of the shape is not open for editing. It SHALL be placed above the shape, or below it when there is no room above, at least 12 screen pixels away from the edge it faces — farther than the 6 screen pixels within which a resize handle is hit, so that the eight handles stay reachable (see `shape-resize`) —, kept inside the board, drawn in screen pixels so that its size does not follow the zoom, and following the shape when the camera moves, after a move and after a resize. For a Crew or a Forum it SHALL hold the icon color button of "The color sub-menu shows the current color and opens the fifteen swatches", then a divider and the font and the text color buttons of "The shape toolbar holds the font and the text color sub-menus". For a Turf of any type, and for the old `turf` kind, it SHALL hold first the four type buttons of "The Turf toolbar holds the four Turf types", then a divider, then the same icon color button, divider, font and text color buttons, in that order. Later changes may add more buttons to it. A press on the toolbar SHALL NOT change the selection and SHALL NOT start a drag, a click or a selection on the board. It SHALL NOT be shown with no selection, with several shapes selected, for a Base (which has its own toolbar, see `base-toolbar`), or for a Post-it, a free text or an avatar (which have their own toolbars, see `post-it`, `free-text` and `avatars`). It SHALL carry `data-testid="shape-toolbar"` and SHALL be reachable and operable with the keyboard (Tab, then Enter or Space).

#### Scenario: The shape toolbar appears on selection
- **WHEN** the user clicks a Platform Crew
- **THEN** a toolbar is shown above it, centered on it, holding the icon color, font and text color buttons, and the Crew is the only selected shape

#### Scenario: The toolbar is shown for a Crew, a Forum and a Turf
- **WHEN** the user selects in turn a Regional Forum, a Capability Crew and a Turf
- **THEN** the shape toolbar is shown each time

#### Scenario: The Turf toolbar starts with its four type buttons
- **WHEN** the user selects a Team of Teams Turf
- **THEN** its toolbar holds four type buttons first, then a divider, then the icon color button, a divider, the font button and the text color button

#### Scenario: The shape toolbar goes under the shape when there is no room
- **WHEN** a Crew bar lies at the top edge of the board and the user selects it
- **THEN** the toolbar is shown below it, inside the board, at least 12 screen pixels under its bottom edge

#### Scenario: The toolbar stays inside the board
- **WHEN** a Turf lies at the right edge of the board and the user selects it
- **THEN** the whole toolbar is inside the board, next to the Turf

#### Scenario: The toolbar leaves the top handles reachable
- **WHEN** the toolbar is shown above a selected Capability Crew and the user presses 4 screen pixels above the middle of its top edge
- **THEN** the bottom edge of the toolbar is at least 12 screen pixels above the top edge of the shape, and the press starts a resize and not a press on the toolbar

#### Scenario: The toolbar has no visible text
- **WHEN** the shape toolbar is shown
- **THEN** each of its buttons has an accessible name and no button contains visible text

#### Scenario: The toolbar is not shown for a Base
- **WHEN** the user selects a Base
- **THEN** no shape toolbar is shown, and the Base toolbar is shown instead

#### Scenario: The toolbar is not shown for a kind without a pictogram
- **WHEN** the user selects in turn a Post-it, a free text and an avatar
- **THEN** no shape toolbar is shown for any of them

#### Scenario: The toolbar is not shown for two shapes
- **WHEN** the user selects a Crew bar and a Turf together
- **THEN** no shape toolbar is shown

#### Scenario: The toolbar is not shown with no selection
- **WHEN** a Crew bar is selected and the user clicks the empty canvas
- **THEN** no shape toolbar is shown

#### Scenario: The toolbar hides while the shape is dragged and follows it after the drop
- **WHEN** the user presses a selected Crew bar and drags it
- **THEN** no shape toolbar is shown during the drag, and it is shown again above the shape at its new place after the release

#### Scenario: The toolbar hides while the shape is resized and follows the new top edge
- **WHEN** the user selects a Capability Crew and drags its bottom right handle
- **THEN** no shape toolbar is shown during the resize, and it is shown again above the shape, clear of the top handles, after the release

#### Scenario: The toolbar hides while the label is open
- **WHEN** the user double clicks the label of a selected Forum so that its text is open for editing
- **THEN** no shape toolbar is shown, and it is back after the user leaves the edit mode

#### Scenario: The toolbar follows the camera
- **WHEN** a Turf is selected and the user pans the camera
- **THEN** the toolbar stays above the Turf

#### Scenario: A press on the toolbar keeps the selection
- **WHEN** a Crew bar is selected and the user presses a button of its toolbar
- **THEN** the Crew bar is still the only selected shape and the toolbar is still shown

#### Scenario: The toolbar works with the keyboard
- **WHEN** a Crew bar is selected and the user presses Tab until the icon color button has the focus, then presses Enter
- **THEN** the palette of disc colors is open

### Requirement: Every sub-menu of a toolbar opens in a secondary palette

The system SHALL draw every sub-menu of a toolbar — the font list, the text color grid, the icon color grid, the fill swatches of a Base, the six colors of a Post-it (see `post-it`), the face grid of an avatar, the stroke color grid, the fill color grid, the thickness list and the stroke style list of the shape style bar of a free shape (see `shapes`), and the line color grid, the dash style list, the two arrowhead lists and the path list of the connector style bar of a connector (see `connectors`) — in one **secondary palette**: a floating panel, drawn in screen pixels like the toolbar so that its size does not follow the zoom, placed right above the toolbar that opened it and below that toolbar when there is no room above, 8 screen pixels away from the edge of the toolbar it faces, kept inside the board, and following the toolbar when the camera moves. Opening a palette SHALL NOT change the size, the place or the content of the toolbar, and the button that opened it SHALL stay marked as open with `aria-expanded` for as long as the palette is open. At most one palette SHALL be open at a time: opening another SHALL close the open one without a choice and without an undo step. A palette SHALL close when the user chooses an entry — the entry then applies at once, with the undo step that the rule of its option gives it —, on Escape, on a press elsewhere on the board, on a press on another button of the toolbar, when the selection changes, and when a gesture starts. A press elsewhere SHALL then act as it would have with no palette. Closing a palette SHALL add no undo step, SHALL NOT change the selection, SHALL NOT arm or disarm a tool and SHALL NOT change the document. Escape SHALL close the palette and nothing else, and SHALL return the keyboard focus to the button that opened it. Opening a palette SHALL put the focus on the entry that is marked, or on its first entry when none is; Tab and the four arrow keys SHALL move between the entries, and Enter or Space SHALL choose the entry that has the focus, as a press does. A press on the palette SHALL NOT change the selection and SHALL NOT start a drag, a resize, a rectangle or a lasso. Each palette SHALL have an accessible name in the language of the interface (see `i18n`) and SHALL scroll when the room on its side is too small to show it whole, every entry being then reachable by scrolling and the palette staying inside the board. Each palette SHALL carry a `data-testid` of its own: `color-palette` for the icon color, the text color, the stroke color, the fill color and the line color grids, `font-palette` for the font list, `base-fill-palette` for the fill swatches of a Base (see `base-toolbar`), `post-it-color-palette` for the six colors of a Post-it (see `post-it`), `avatar-face-palette` for the face grid (see `avatars`), `thickness-palette` for the three thicknesses of a free shape, `dash-palette` for the three stroke styles of a free shape and of a connector (see `shapes` and `connectors`), `head-palette` for the five arrowheads of an end of a connector and `route-palette` for the three paths of a connector (see `connectors`).

#### Scenario: A sub-menu palette opens above its toolbar
- **WHEN** a Platform Crew is selected and the user presses the icon color button
- **THEN** the palette is shown above the toolbar, its bottom edge 8 screen pixels above the top edge of the toolbar, and the whole palette is inside the board

#### Scenario: A sub-menu palette goes below the toolbar when there is no room above
- **WHEN** a Crew bar lies 40 screen pixels under the top edge of the board so that its toolbar has less room above it than the height of the font palette, and the user selects it and presses the font button
- **THEN** the palette is shown below the toolbar, its top edge 8 screen pixels under the bottom edge of the toolbar, and the whole palette is inside the board

#### Scenario: A sub-menu palette stays inside the board
- **WHEN** a Turf lies at the right edge of the board, is selected, and the user opens the icon color palette
- **THEN** the whole palette is inside the board, next to the toolbar

#### Scenario: The toolbar keeps its size when a sub-menu palette opens
- **WHEN** a Platform Crew is selected, the user notes the box of its toolbar, and presses the icon color button
- **THEN** the toolbar has the same width, the same height and the same place as before

#### Scenario: The button that opened a sub-menu palette stays marked
- **WHEN** a Crew bar is selected, the user presses the text color button of the shape toolbar and then closes the palette with Escape
- **THEN** the button exposes `aria-expanded="true"` while the palette is open and `false` after the palette is closed

#### Scenario: A choice closes the sub-menu palette and is one undo step
- **WHEN** a Crew bar is selected, the icon color palette is open, and the user presses the Violet swatch
- **THEN** the disc is drawn `#6c3faf`, the palette is closed, and one undo gives the white disc back while one redo gives the violet disc back

#### Scenario: Escape closes the sub-menu palette and returns the focus
- **WHEN** the icon color palette is open on a Crew bar and the user presses Escape
- **THEN** the palette is closed, the disc color is unchanged, the Crew bar is still the only selected shape, no undo step was added, and the icon color button has the keyboard focus

#### Scenario: A press outside the sub-menu palette closes it
- **WHEN** the icon color palette is open and the user clicks the empty canvas
- **THEN** the palette is closed, the disc color is unchanged and nothing is selected

#### Scenario: A press on the sub-menu palette keeps the selection
- **WHEN** the icon color palette is open on a Crew bar and the user presses the padding of the palette, away from its swatches, then drags 40 pixels
- **THEN** the Crew bar is still the only selected shape, the palette is still open, and the Crew bar has not moved

#### Scenario: Opening a second sub-menu palette closes the first
- **WHEN** a Crew bar is selected and the user presses the text color button of the shape toolbar, then the font button
- **THEN** the text color palette is closed, the font palette is open, and the page holds one palette

#### Scenario: A sub-menu entry is chosen with the keyboard
- **WHEN** the icon color palette is open and the user presses Tab until the Violet swatch has the focus, then presses Enter
- **THEN** the disc is drawn violet, the palette is closed and the shape is still selected

#### Scenario: A change of the selection closes the sub-menu palette
- **WHEN** the icon color palette is open on a Crew bar and the user clicks another Crew bar
- **THEN** no palette is shown, and the other Crew bar is the only selected shape

#### Scenario: A gesture closes the sub-menu palette
- **WHEN** the icon color palette is open on a selected Crew bar and the user drags the Crew bar
- **THEN** no palette is shown during the drag, and none is shown after the release

#### Scenario: The sub-menu palette follows the toolbar when the camera pans
- **WHEN** the icon color palette is open on a selected Turf and the user pans the camera
- **THEN** the palette is still 8 screen pixels above the toolbar and the toolbar is still above the Turf

#### Scenario: The sub-menus of the shape style bar open in a secondary palette
- **WHEN** a rectangle is selected and the user presses in turn the stroke color, the fill color, the thickness and the stroke style buttons of its shape style bar
- **THEN** each opens one palette above the bar, `color-palette`, `color-palette`, `thickness-palette` and `dash-palette` in turn, the one before being closed each time, and the page never holds two palettes

#### Scenario: The sub-menus of the connector style bar open in a secondary palette
- **WHEN** a connector is selected and the user presses in turn the line color, the dash style, the start arrowhead, the end arrowhead and the path buttons of its connector style bar
- **THEN** each opens one palette above the bar, `color-palette`, `dash-palette`, `head-palette`, `head-palette` and `route-palette` in turn, the one before being closed each time, and the page never holds two palettes

### Requirement: The color palette holds three neutrals and twelve hues in a strong and a light tone

The system SHALL hold one color palette, shared by every control of the interface that chooses a color (the text color of `text-style`, the disc behind a pictogram of "The disc color is chosen among fifteen swatches", the stroke color and the fill color of a free shape of `shapes`, and the line color of a connector of `connectors`), as one constant table of the interface. The palette SHALL hold three neutrals, Black `#000000`, Grey `#6b6b6b` and White `#ffffff`, and twelve hues, each in a **strong** tone, for a text, a stroke, a connector and a disc, and a **light** tone, for a fill, with these exact values, in this order (the values validated by the owner on 2026-11-04):

| Hue | Strong | Light |
|---|---|---|
| Red | `#bf3a39` | `#ffe2df` |
| Orange | `#a85104` | `#fee3d4` |
| Ochre | `#896301` | `#fbe7c4` |
| Olive | `#6a6d00` | `#eaeec8` |
| Green | `#227901` | `#d9f2d3` |
| Emerald | `#057957` | `#ccf5e1` |
| Turquoise | `#087679` | `#c3f4f6` |
| Blue | `#0470a5` | `#d6edfe` |
| Indigo | `#334fb8` | `#e1e9fe` |
| Violet | `#6c3faf` | `#ece5fe` |
| Magenta | `#a243a1` | `#fddefb` |
| Pink | `#b63a79` | `#fee0eb` |

Every strong tone SHALL reach a contrast ratio (WCAG 2) of at least 5.4:1 on white `#ffffff` and of at least 4.8:1 on the board `#f2f2f2` (V1, `unfix/02-lire-le-schema.md`); Indigo and Violet SHALL reach at least 7:1 on white. Every strong tone SHALL lie at a distance of at least 0.12 in the OKLab space from each of the seven Crew fills of the visual norm (V2 and the palette of `unfix/02-lire-le-schema.md`), so that a colored text, stroke or disc is never read as a Crew type. These three properties and the table SHALL be covered by unit tests, built on a contrast function and an OKLab distance function, so that no later edit of the palette can break them. A color picker SHALL show the three neutrals and the twelve strong tones (the fifteen swatches, five columns by three rows); a picker that asks for a fill SHALL also show, after them, a second block of the twelve light tones in the order of the table, in the same five columns, each light tone in the column of its strong tone, every swatch carrying `data-testid="color-<hex without #>"` and a name of its own (see `i18n`). The fill color picker of the shape style bar of a free shape (see `shapes`) is the picker that asks for a fill; every other picker of the interface (the disc color, the text color, the stroke color of a free shape and the line color of a connector) SHALL NOT show the light block. The default text color `#1f1f1f`, the six colors of a Post-it (`post-it`) and the fills of a Base (`base-toolbar`) are not part of this palette and do not change.

#### Scenario: The table holds the validated values
- **WHEN** the unit tests read the palette table
- **THEN** it holds the three neutrals `#000000`, `#6b6b6b` and `#ffffff`, then the twelve hues of the table with their strong and light hexes, in that order, and fifteen picker swatches, three neutrals then the twelve strong tones

#### Scenario: Every strong tone reads on white
- **WHEN** the unit tests compute the contrast ratio of each strong tone against `#ffffff`
- **THEN** every ratio is at least 5.4

#### Scenario: Every strong tone reads on the board
- **WHEN** the unit tests compute the contrast ratio of each strong tone against `#f2f2f2`
- **THEN** every ratio is at least 4.8

#### Scenario: Indigo and Violet reach seven to one
- **WHEN** the unit tests compute the contrast ratio of Indigo `#334fb8` and of Violet `#6c3faf` against `#ffffff`
- **THEN** both ratios are at least 7

#### Scenario: Every strong tone stays away from the Crew fills
- **WHEN** the unit tests compute the OKLab distance of each strong tone to each of the seven Crew fills of `unfix/02-lire-le-schema.md`
- **THEN** every distance is at least 0.12

#### Scenario: The contrast and distance functions give the known values
- **WHEN** the unit tests compute the contrast of black against white, of a color against itself, and the OKLab distance of a color to itself and of black to white
- **THEN** the contrasts are 21 and 1 and the distances are 0 and 1, within a rounding of 0.01

#### Scenario: A picker that asks for a fill shows the light block after the fifteen swatches
- **WHEN** the shared color palette is rendered open, asking for a fill, in English
- **THEN** it shows the fifteen swatches, then the twelve light swatches `color-ffe2df`, `color-fee3d4`, `color-fbe7c4`, `color-eaeec8`, `color-d9f2d3`, `color-ccf5e1`, `color-c3f4f6`, `color-d6edfe`, `color-e1e9fe`, `color-ece5fe`, `color-fddefb` and `color-fee0eb`, in that order, named "Light red" to "Light pink"

#### Scenario: A picker that does not ask for a fill shows no light tone
- **WHEN** the icon color palette and the text color palette are opened on the board, then the stroke color palette of a selected rectangle, and then the line color palette of a selected connector
- **THEN** none shows a light swatch: no button with the test id of a light tone is in the page

#### Scenario: The fill picker of a free shape shows the light block
- **WHEN** a rectangle is selected and the user opens the fill color palette of its shape style bar
- **THEN** it shows the fifteen swatches, then the twelve light swatches from `color-ffe2df` to `color-fee0eb` in the order of the table, each light swatch in the column of its strong tone

### Requirement: The color sub-menu shows the current color and opens the fifteen swatches

The system SHALL offer the disc color of a shape through one icon-only button, called the color sub-menu, that shows the current disc color of the shape (white when it holds none), carries `data-testid="shape-icon-color"`, has an accessible name and a tooltip and exposes whether its palette is open with `aria-expanded`. Pressing it SHALL open a popover grid of the fifteen swatches of "The disc color is chosen among fifteen swatches", laid out in five columns and three rows in the order of that table, in the secondary palette of "Every sub-menu of a toolbar opens in a secondary palette", which SHALL open above the toolbar of the shape. Pressing the button again, choosing a swatch, or a press outside the palette and the toolbar SHALL close the grid; a press outside SHALL then act as it would without the grid (a press on the board selects what it hits). Escape SHALL close the grid and nothing else: the shape SHALL stay selected, no tool SHALL be armed or disarmed and no undo step SHALL be added. Every swatch SHALL be reachable with the keyboard (Tab, then Enter or Space). The same sub-menu, with the same names, order, current-color marking and closing rules, SHALL serve the Base toolbar (see `base-toolbar`).

#### Scenario: The button shows the current color
- **WHEN** a Platform Crew is shown with no disc color, then given the disc color Violet
- **THEN** the icon color button shows white first, then `#6c3faf`

#### Scenario: The palette lists the fifteen swatches
- **WHEN** the user selects a Crew bar and presses the icon color button
- **THEN** the grid shows fifteen swatch buttons

#### Scenario: The palette lies in five columns and three rows
- **WHEN** the grid of disc colors is open
- **THEN** the fifteen swatches lie in five columns and three rows, in the order of the table: Black, Grey, White, Red and Orange on the first row, Ochre, Olive, Green, Emerald and Turquoise on the second, Blue, Indigo, Violet, Magenta and Pink on the third

#### Scenario: The current color is marked
- **WHEN** the grid of disc colors is open on a Crew bar with no disc color
- **THEN** the White swatch is the only one shown as pressed

#### Scenario: Choosing a swatch closes the palette
- **WHEN** a Crew bar is selected, the grid of disc colors is open, and the user presses the Violet swatch
- **THEN** the disc is drawn violet and the grid is closed

#### Scenario: Escape closes the palette only
- **WHEN** the grid of disc colors is open and the user presses Escape
- **THEN** the grid is closed, the disc color is unchanged, the shape is still selected and no undo step was added

#### Scenario: A press outside closes the palette
- **WHEN** the grid of disc colors is open and the user clicks the empty canvas
- **THEN** the grid is closed, the disc color is unchanged and nothing is selected

#### Scenario: The palette stays inside the board
- **WHEN** the shape lies at the bottom edge of the board and the user opens the grid
- **THEN** the whole grid is inside the board

#### Scenario: The palette scrolls in a short window
- **WHEN** the window is 400 pixels high and the grid of disc colors is open
- **THEN** every swatch can be reached by scrolling the grid, which stays inside the board

#### Scenario: A swatch is chosen with the keyboard
- **WHEN** the grid is open and the user presses Tab until the Violet swatch has the focus, then presses Enter
- **THEN** the disc is drawn violet, the grid is closed and the shape is still selected

### Requirement: The disc color is chosen among fifteen swatches

The system SHALL offer, for the disc behind a pictogram, the fifteen swatches of "The color palette holds three neutrals and twelve hues in a strong and a light tone": the three neutrals then the twelve strong tones, in this order, five columns by three rows:

| Row | Swatches |
|---|---|
| 1 | Black `#000000`, Grey `#6b6b6b`, White `#ffffff`, Red `#bf3a39`, Orange `#a85104` |
| 2 | Ochre `#896301`, Olive `#6a6d00`, Green `#227901`, Emerald `#057957`, Turquoise `#087679` |
| 3 | Blue `#0470a5`, Indigo `#334fb8`, Violet `#6c3faf`, Magenta `#a243a1`, Pink `#b63a79` |

Each swatch SHALL be a button that shows its color, SHALL carry `data-testid="color-<hex without #>"`, SHALL have an accessible name and a tooltip from its own key in the language of the interface (see `i18n`), and SHALL expose the current disc color with `aria-pressed`: exactly one swatch SHALL be pressed when the shape holds no disc color or one of the fifteen, White when it holds none. The grid of disc colors SHALL NOT show the light tones. Pressing a swatch SHALL set the disc color of the selected shape, or remove it for White, which is the default, and SHALL be one undo step (see `undo-redo`). Pressing the swatch of the color the shape already has SHALL change nothing and SHALL add no undo step. The disc color SHALL NOT change the kind, the fill, the position, the size, the label, the parent, the members or the place in the paint order of the shape. When the shape holds a color that the palette does not offer (a file written by another version, by hand, or with a color of an earlier palette), no swatch SHALL be pressed, White included, and the color SHALL be kept and drawn unchanged: a document is never migrated and the file format does not change.

#### Scenario: The fifteen swatches are in order
- **WHEN** the grid of disc colors is open
- **THEN** its buttons have the test ids `color-000000`, `color-6b6b6b`, `color-ffffff`, `color-bf3a39`, `color-a85104`, `color-896301`, `color-6a6d00`, `color-227901`, `color-057957`, `color-087679`, `color-0470a5`, `color-334fb8`, `color-6c3faf`, `color-a243a1` and `color-b63a79`, in that order, and no other swatch

#### Scenario: A new shape has the white disc
- **WHEN** the user creates a Turf and opens the grid of disc colors
- **THEN** the shape has no disc color in the document, its disc is white, and the White swatch is the only one pressed

#### Scenario: Choosing a swatch colours the disc
- **WHEN** a Turf is selected and the user presses the Violet swatch
- **THEN** its disc is drawn `#6c3faf` and the document holds that color for the Turf

#### Scenario: The chosen color is marked
- **WHEN** the grid of disc colors is open on a Crew bar whose disc color is Violet
- **THEN** the Violet swatch is the only one shown as pressed

#### Scenario: Choosing White gives the default disc
- **WHEN** a shape whose disc color is Violet is selected and the user presses the White swatch
- **THEN** its disc is drawn white and the document holds no disc color for it

#### Scenario: Choosing the current color adds no step
- **WHEN** the user gives a Turf the disc color Violet, presses the Violet swatch again, and presses undo once
- **THEN** the disc is white: the undo reverted the choice of Violet, not a second step for the same color

#### Scenario: A color outside the palette keeps no swatch pressed
- **WHEN** a `.ttufx` file whose Turf holds the disc color `#123456` is opened and the Turf is selected
- **THEN** its disc is drawn `#123456` and no swatch of the grid is pressed, White included

#### Scenario: A disc color of the earlier palette is kept and drawn
- **WHEN** a `.ttufx` file whose Turf holds the disc color `#7a487c` (the Plum of the earlier palette) is opened, the Turf is selected and the grid of disc colors is opened
- **THEN** its disc is drawn `#7a487c`, the document still holds `#7a487c`, no swatch of the grid is pressed, White included, and saving the file writes `#7a487c` unchanged

#### Scenario: The palette follows the selected shape
- **WHEN** the user selects in turn two shapes whose discs are Violet and White, and opens the grid of disc colors on each
- **THEN** the Violet swatch is pressed for the first and the White swatch for the second

### Requirement: The shape toolbar holds the font and the text color sub-menus

The system SHALL hold, in the shape toolbar, the Font and the Text color sub-menus of `text-style` beside the icon color sub-menu, in this order: icon color, then the font, then the text color, with a divider before the font, and, for a Turf, after the four type buttons and their divider. Each SHALL open its list or grid in the secondary palette of "Every sub-menu of a toolbar opens in a secondary palette", with the same entries, order, current-value marking and closing rules as everywhere. Choosing a font or a text color SHALL change the label of the selected Crew, Forum or Turf only, as one undo step each (see `undo-redo`), and SHALL NOT change its kind, its fill, its disc color, its position, its size, its parent, its members or its place in the paint order. Automatic SHALL remove the text color, which draws the label in the color of the kind: white for a Facilitation or a Capability Crew, black for the other kinds. The icon color sub-menu SHALL NOT change the font nor the text color, and the text color sub-menu SHALL NOT change the disc color.

#### Scenario: The shape toolbar holds the three sub-menus
- **WHEN** a Platform Crew is selected
- **THEN** its toolbar holds the icon color button, then the font button, then the text color button, with the test ids `shape-icon-color`, `text-font` and `text-color`

#### Scenario: Choosing a font changes the label
- **WHEN** a Governance Crew with the label "Ops" is selected and the user presses the font button then the Lora entry
- **THEN** the label is drawn in Lora and the Crew is still selected

#### Scenario: Choosing a text color changes the label
- **WHEN** a Governance Crew with the label "Ops" receives the text color Violet
- **THEN** the label is drawn `#6c3faf`

#### Scenario: Automatic gives the label its kind color
- **WHEN** a Platform Crew whose label is drawn Violet is selected and the user presses the Automatic swatch
- **THEN** the label is drawn black again

#### Scenario: The three sub-menus are independent
- **WHEN** the user gives a Platform Crew the text color Violet, then the font Caveat, then the disc color Black and opens the three menus
- **THEN** each menu marks its own value and the label is drawn in Caveat and Violet on a black disc

### Requirement: The shape toolbar holds the reset text position button

The system SHALL hold, in the shape toolbar, the reset button of `text-box` as its last button, after the icon color, the font and the text color buttons and after a divider, and, for a Turf, after the four type buttons and their divider, when the Crew, Forum or Turf it belongs to carries a text box, and SHALL NOT show it otherwise: a box in the auto mode of `text-box`, which hugs the text and is not stored, is not a text box for this button. The button SHALL have the accessible name, the tooltip, the test id, the marking and the undo step of `text-box`, SHALL contain no visible word, and SHALL be reachable and operable with the keyboard (Tab, then Enter or Space). A press on it SHALL NOT change the selection and SHALL NOT start a drag or a click on the board. It SHALL NOT change the kind, the fill, the disc color, the font, the text color, the position, the size, the parent, the members or the place in the paint order of the shape.

#### Scenario: The reset button comes after the text color
- **WHEN** a Platform Crew whose label box was moved is selected
- **THEN** its toolbar holds the reset button as its last button, with the test id `reset-text-box`, after the icon color, the font and the text color buttons

#### Scenario: The reset button is shown only with a text box
- **WHEN** the user creates a Turf holding "Field" and selects it, then moves its label box and looks at the toolbar
- **THEN** the first toolbar holds no reset button, and the second holds one

#### Scenario: The reset button changes no other field
- **WHEN** a Governance Crew whose disc color is Violet and whose label "Ops" is drawn in Caveat has its label box reset
- **THEN** it is still the same Governance Crew with its disc, its label, its font and its place in the paint order, and only its text box is gone

#### Scenario: The auto box shows no reset button
- **WHEN** the user creates a Platform Crew, types "Ops", leaves the edit mode and clicks the label so that its box is selected
- **THEN** the box hugs the text, the toolbar is shown, and it holds no reset button

### Requirement: The Turf toolbar holds the four Turf types

The system SHALL offer, at the head of the toolbar of the only selected Turf of any type, and of the old `turf` kind, one button per Turf type in this order: Team of Teams, House, Product Area, Business Unit. Each button SHALL be drawn as a mini grey band with the pictogram of its type, SHALL be named and described by the name of that Turf kind in the language of the interface (see `i18n`), and SHALL expose the state of the selected shape with `aria-pressed`: exactly one button SHALL be pressed, the one of the type the shape has; when the shape is of the old `turf` kind, no button SHALL be pressed. Pressing the button of another type SHALL change the kind of the selected shape in place: the shape SHALL keep its id, its position, its size, its label text, its fill, its disc color, its font, its text color, its text box, its parent and its descendants, and its place in the paint order; only its kind, its drawing and its pictogram SHALL change. The change SHALL be one undo step (see `undo-redo`), the Turf SHALL stay the only selected shape, and the toolbar SHALL show the new type as pressed. Pressing the button of the type the Turf already has SHALL change nothing and SHALL add no undo step. Choosing a type on a shape of the old `turf` kind SHALL convert it to that type, and the same conversions SHALL be undone and redone like any other. A press on the type buttons SHALL NOT change the selection and SHALL NOT start a drag or a click on the board. The buttons SHALL be reachable and operable with the keyboard (Tab, then Enter or Space).

#### Scenario: The four Turf type buttons are in order
- **WHEN** the Turf toolbar is shown in English
- **THEN** its first four buttons are named "Team of Teams Turf", "House Turf", "Product Area Turf" and "Business Unit Turf", in that order

#### Scenario: Pressing another Turf type changes the kind in place
- **WHEN** a Team of Teams Turf at a known place with the label "Sales" is the only selected shape and the user presses the "House Turf" button
- **THEN** the shape is a House Turf with the same id, position, size and label, and it is still the only selected shape

#### Scenario: The current Turf type is marked
- **WHEN** a Product Area Turf is selected
- **THEN** the "Product Area Turf" button is the only one shown as pressed

#### Scenario: Pressing the current Turf type adds no step
- **WHEN** the user selects a Team of Teams Turf, presses the button of its current type, and presses undo once
- **THEN** the Turf is gone: the undo reverted its creation, not a second step for the type

#### Scenario: A Turf type change keeps the members and the descendants
- **WHEN** a House Turf holding a Crew bar, which holds an avatar, is selected and the user presses another type button, then drags the Turf
- **THEN** the Crew bar and the avatar are still descendants of the Turf and move with it

#### Scenario: A Turf type change keeps the label, the style and the text box
- **WHEN** a Turf with the label "Field", the disc color Violet, the font Caveat and a moved text box is selected and the user presses another type button
- **THEN** the Turf still holds "Field", Violet and Caveat and keeps its text box, and it is drawn with them

#### Scenario: A Turf type change keeps the place in the paint order
- **WHEN** a document holds a Base with a Turf holding a Crew bar, and a Post-it in front of both, and the user changes the type of the Turf
- **THEN** the Turf is still before the Post-it and after the Base in the paint order

#### Scenario: The Turf toolbar follows the type
- **WHEN** the user presses the "Business Unit Turf" button on a Team of Teams Turf
- **THEN** the "Business Unit Turf" button is pressed, the "Team of Teams Turf" button is not, and the Turf shows the Business Unit pictogram

#### Scenario: The old Turf shows no type pressed
- **WHEN** a shape of the old `turf` kind is selected
- **THEN** its toolbar holds the four type buttons and none of them is pressed

#### Scenario: Choosing a type converts the old Turf
- **WHEN** a shape of the old `turf` kind with the label "Field" is selected and the user presses the "Product Area Turf" button
- **THEN** the shape is a Product Area Turf with the same id, position, size, label and parent, and the Product Area Turf button is pressed

#### Scenario: Undo gives the old Turf kind back
- **WHEN** the user converts a shape of the old `turf` kind to House and presses undo once
- **THEN** the shape is of the old `turf` kind again, with the same id and label, and one redo makes it a House Turf again

#### Scenario: A Turf type change is one undo step
- **WHEN** the user changes a Team of Teams Turf to Business Unit and presses undo once, then redo once
- **THEN** the first undo gives the Team of Teams Turf back with the same id, position, size, label, descendants and place in the paint order, and the redo gives the Business Unit Turf back

#### Scenario: A press on a type button keeps the selection
- **WHEN** a Turf is selected and the user presses one of its type buttons
- **THEN** the Turf is still the only selected shape and the toolbar is still shown

#### Scenario: The turf toolbar works with the keyboard
- **WHEN** a Team of Teams Turf is selected and the user presses Tab until the "House Turf" button has the focus, then presses Enter
- **THEN** the kind of the Turf changes to House and the toolbar marks the House type

### Requirement: Every color picker of the shared palette shows the document colors

The system SHALL show, in every color picker built on the color sub-menu of "The color sub-menu shows the current color and opens the fifteen swatches" — the disc color of a Crew, a Forum, a Turf and a Base (see `base-toolbar`), the text color of every toolbar that holds one (see `text-style`), the stroke color and the fill color of a free shape (see `shapes`) and the line color of a connector (see `connectors`) — a **Document colors** row after its existing rows: after the fifteen swatches, and after the twelve light tones in the picker that asks for a fill. The row SHALL hold one swatch per **filled** slot of the document colors of the document (see `document-properties`), in slot order, an empty slot showing nothing and leaving no gap; it SHALL be separated from the rows above by the same thin line as the light block, laid in the same five columns, and SHALL be a group with the accessible name "Document colors" in English and "Couleurs du document" in French (see `i18n`), with no visible word. The row SHALL NOT be shown, its line included, when no slot is filled. Each swatch SHALL show the hex of its slot, SHALL carry `data-testid="doc-color-<n>"` where `<n>` is the number of its slot, 1 to 6, and SHALL have as its accessible name and its tooltip the name of its slot, or its hex when the slot has no name. The six colors of a Post-it (`post-it-color-palette`, see `post-it`) and the fill swatches of a Base (`base-fill-palette`, see `base-toolbar`) SHALL NOT show the row. The fifteen swatches, the light tones, the Automatic swatch, their order and their names SHALL NOT change. The swatches of the row SHALL follow the keyboard and closing rules of "Every sub-menu of a toolbar opens in a secondary palette", Tab and the arrow keys reaching them after the swatches above. The row SHALL follow the document colors at once: a slot filled, changed or emptied by Apply, or by an undo or a redo, SHALL show in the next opening of a picker.

#### Scenario: A new document shows no Document colors row
- **WHEN** the board is opened on a new document, a Crew bar is selected and the user opens the icon color palette, then the text color palette
- **THEN** neither palette holds a group named "Document colors" nor a button whose test id starts with `doc-color-`

#### Scenario: Two filled slots show two swatches in slot order
- **WHEN** the user fills slot 4 with `#c0392b` and no name and slot 1 with `#0a7f5c` named "Brand" in the Properties dialog, presses Apply, selects a Crew bar and opens the icon color palette
- **THEN** after the fifteen swatches the palette holds a group named "Document colors" with exactly two swatches, `doc-color-1` showing `#0a7f5c` then `doc-color-4` showing `#c0392b`, named and described "Brand" and "#c0392b"

#### Scenario: The row is in every picker of the shared palette
- **WHEN** slot 1 is filled, and the user opens in turn the icon color palette of a Turf, the text color palette of a Post-it, the stroke and the fill palettes of a rectangle, and the line color palette of a connector
- **THEN** each palette holds the swatch `doc-color-1`, after the fifteen swatches, and after the twelve light tones in the fill palette

#### Scenario: The Post-it colors and the Base fills show no document colors
- **WHEN** slot 1 is filled, and the user opens the color palette of a selected Post-it, then the fill palette of a selected Base
- **THEN** neither the `post-it-color-palette` nor the `base-fill-palette` holds a button whose test id starts with `doc-color-`

#### Scenario: A document color swatch is chosen with the keyboard
- **WHEN** slot 1 is filled, a Crew bar is selected, the icon color palette is open, and the user presses Tab until `doc-color-1` has the focus, then presses Enter
- **THEN** the disc is drawn in the color of slot 1, the palette is closed and the Crew bar is still selected

### Requirement: A document color picked for an element follows its slot

The system SHALL record, when the user presses a swatch of the Document colors row of a picker, the hex of the slot in the field the picker sets, as a swatch of the palette does, **and a reference to the slot** for that field. A field keeps the hex exactly as the slot holds it, even when it equals the default of the field (Black for a stroke, White for a fill or a disc): a referenced field is never removed. The hex SHALL stay the color the element is drawn with, on the board and in the exports, so that an element is drawn the same with or without its reference. While an element references a slot, the change of the hex of that slot SHALL change the hex of the field, and emptying that slot SHALL drop the reference and keep the hex (see "Applying the document colors is one undo step that recolors the elements" in `document-properties`). Choosing any other value for the same field — a swatch of the palette, a light tone, Automatic, White or Black as a default, a color of a Post-it, a fill of a Base — SHALL remove the reference of that field. The references of the other fields of the element SHALL NOT change. A swatch of the row SHALL be pressed when every element the picker sets references its slot for that field, and SHALL NOT be pressed when the field merely holds the same hex without the reference; while a field references a slot, no swatch of the palette, Automatic included, SHALL be pressed for it. Choosing the swatch of the slot the field already references SHALL change nothing and SHALL add no undo step; choosing it for a field that holds the same hex without the reference SHALL add the reference, as one undo step. Every choice of a document color SHALL be one undo step (see `undo-redo`). For the disc of a Crew, a Forum, a Turf and a Base, choosing a document color SHALL set the disc color and its reference under these rules.

#### Scenario: Choosing a document color colors the disc
- **WHEN** slot 2 holds `#336699`, a Turf is selected and the user presses `doc-color-2` in the icon color palette
- **THEN** the disc is drawn `#336699`, the document holds the disc color `#336699` and a reference to slot 2 for it, and `doc-color-2` is the only swatch pressed when the palette is opened again

#### Scenario: Choosing a document color for the disc is one undo step
- **WHEN** slot 2 holds `#336699`, the user gives a Turf the disc color `doc-color-2`, presses undo once and then redo once
- **THEN** the undo gives the white disc back with no reference, and the redo the disc `#336699` with its reference to slot 2

#### Scenario: Picking a palette color drops the reference
- **WHEN** slot 2 holds `#336699`, a Turf's disc references slot 2, the user presses the Violet swatch, and then sets slot 2 to `#aa3300` in the Properties dialog and presses Apply
- **THEN** the disc is drawn `#6c3faf` after the Violet choice and stays `#6c3faf` after the Apply, and the Turf holds no reference

#### Scenario: A matching hex without a reference presses no document swatch
- **WHEN** slot 2 holds `#6c3faf` and the user gives a Turf the Violet swatch and opens the icon color palette
- **THEN** the Violet swatch is pressed and `doc-color-2` is not

#### Scenario: Choosing the referenced slot again adds no step
- **WHEN** the user gives a Turf the disc color `doc-color-2`, presses `doc-color-2` again, and presses undo once
- **THEN** the disc is white: the undo reverted the first choice, not a second step

#### Scenario: A document color that equals the default is kept
- **WHEN** slot 1 holds `#ffffff`, the user gives a Crew bar the disc color `doc-color-1`, saves, and a fresh page opens the file
- **THEN** the disc is drawn white, and the Crew bar of the new window still holds the disc color `#ffffff` with its reference to slot 1, `doc-color-1` being the swatch pressed

### Requirement: The shape toolbar holds the text size control

The system SHALL hold, in the shape toolbar of a Crew, a Forum and a Turf, the text size control of "The text size is chosen with minus, a field, plus and Auto" in `text-style`, right after the text color button: icon color, a divider, the font, the text color, then the text size control (for a Turf, after its four type buttons and their divider). Choosing a size SHALL change the label of the selected Crew, Forum or Turf only, as one undo step (see `undo-redo`), and SHALL NOT change its kind, its fill, its disc color, its font, its text color, its position, its size, its parent, its members or its place in the paint order. A press on the control SHALL NOT change the selection, and the toolbar SHALL keep its place while the user types in the field.

#### Scenario: The shape toolbar holds the size control after the text color
- **WHEN** a Platform Crew is selected
- **THEN** its toolbar holds the icon color button, the font button, the text color button and the text size control, with the test ids `shape-icon-color`, `text-font`, `text-color` and `text-size`, in that order

#### Scenario: The placeholder of a Crew shows its fitted size
- **WHEN** a Governance Crew holding "Ops" with no size is selected
- **THEN** the field of its toolbar is empty and its placeholder is 14

#### Scenario: Choosing a size keeps the other choices of a Turf
- **WHEN** a Turf with the label "Core", the font Caveat and the text color Red is selected and the user presses plus
- **THEN** the label is drawn one size larger, still in Caveat and Red, and the Turf keeps its type and its size

### Requirement: The shape toolbar holds the lock button

The system SHALL end the shape toolbar of an unlocked Crew, Forum or Turf (see "Selecting one Crew, Forum or Turf shows its toolbar") with a divider and the shared lock button of "Every formatting bar ends with the lock button" in `shape-lock` (Lucide `lock` glyph, named Lock, `data-testid="lock-button"`), as every formatting bar does. Pressing it SHALL lock the shape (one undo step, see `undo-redo`) and SHALL keep it selected. A locked Crew, Forum or Turf SHALL show no shape toolbar: it SHALL show the lock bar of "A locked selection shows the lock bar alone" in `shape-lock`, whose Unlock button unlocks the shape and shows the whole shape toolbar again.

#### Scenario: The lock button locks the Crew
- **WHEN** the user selects a Platform Crew and presses the Lock button of its shape toolbar
- **THEN** the Crew is locked, still selected, a padlock is drawn on it, no shape toolbar is shown, and the lock bar holds the Unlock button alone

#### Scenario: The unlock button gives the whole toolbar back
- **WHEN** a locked Turf is selected and the user presses the Unlock button of the lock bar
- **THEN** the Turf is unlocked, no lock bar is shown, and its shape toolbar holds its type buttons, the icon color, font, text color and text size buttons and the Lock button last
