# shape-toolbar Specification

## Purpose

Defines the floating toolbar of a single selected Crew, Forum or Turf, the reusable color sub-menu it holds, and the twelve swatches that color the disc behind a pictogram. The Base keeps its own toolbar (`base-toolbar`), which holds the same sub-menu, so that the color of a disc is chosen the same way on every kind.

## Requirements

### Requirement: Selecting one Crew, Forum or Turf shows its toolbar

The system SHALL show the shape toolbar when exactly one shape is selected, the kind of that shape has a pictogram (see `shape-icons`) and is not a Base, no gesture is running (no drag, no resize, no rectangle and no lasso) and the label of the shape is not open for editing. It SHALL be placed above the shape, or below it when there is no room above, at least 12 screen pixels away from the edge it faces — farther than the 6 screen pixels within which a resize handle is hit, so that the eight handles stay reachable (see `shape-resize`) —, kept inside the board, drawn in screen pixels so that its size does not follow the zoom, and following the shape when the camera moves, after a move and after a resize. For a Crew or a Forum it SHALL hold the icon color button of "The color sub-menu shows the current color and opens the palette", then a divider and the font and the text color buttons of "The shape toolbar holds the font and the text color sub-menus". For a Turf of any type, and for the old `turf` kind, it SHALL hold first the four type buttons of "The Turf toolbar holds the four Turf types", then a divider, then the same icon color button, divider, font and text color buttons, in that order. Later changes may add more buttons to it. A press on the toolbar SHALL NOT change the selection and SHALL NOT start a drag, a click or a selection on the board. It SHALL NOT be shown with no selection, with several shapes selected, for a Base (which has its own toolbar, see `base-toolbar`), or for a Post-it, a free text or an avatar (which have their own toolbars, see `post-it`, `free-text` and `avatars`). It SHALL carry `data-testid="shape-toolbar"` and SHALL be reachable and operable with the keyboard (Tab, then Enter or Space).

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

The system SHALL draw every sub-menu of a toolbar — the font list, the text color grid, the icon color grid, the fill swatches of a Base, the six colors of a Post-it (see `post-it`) and the face grid of an avatar — in one **secondary palette**: a floating panel, drawn in screen pixels like the toolbar so that its size does not follow the zoom, placed right above the toolbar that opened it and below that toolbar when there is no room above, 8 screen pixels away from the edge of the toolbar it faces, kept inside the board, and following the toolbar when the camera moves. Opening a palette SHALL NOT change the size, the place or the content of the toolbar, and the button that opened it SHALL stay marked as open with `aria-expanded` for as long as the palette is open. At most one palette SHALL be open at a time: opening another SHALL close the open one without a choice and without an undo step. A palette SHALL close when the user chooses an entry — the entry then applies at once, with the undo step that the rule of its option gives it —, on Escape, on a press elsewhere on the board, on a press on another button of the toolbar, when the selection changes, and when a gesture starts. A press elsewhere SHALL then act as it would have with no palette. Closing a palette SHALL add no undo step, SHALL NOT change the selection, SHALL NOT arm or disarm a tool and SHALL NOT change the document. Escape SHALL close the palette and nothing else, and SHALL return the keyboard focus to the button that opened it. Opening a palette SHALL put the focus on the entry that is marked, or on its first entry when none is; Tab and the four arrow keys SHALL move between the entries, and Enter or Space SHALL choose the entry that has the focus, as a press does. A press on the palette SHALL NOT change the selection and SHALL NOT start a drag, a resize, a rectangle or a lasso. Each palette SHALL have an accessible name in the language of the interface (see `i18n`) and SHALL scroll when the room on its side is too small to show it whole, every entry being then reachable by scrolling and the palette staying inside the board. Each palette SHALL carry a `data-testid` of its own: `color-palette` for the icon color and the text color grids, `font-palette` for the font list, `base-fill-palette` for the fill swatches of a Base (see `base-toolbar`), `post-it-color-palette` for the six colors of a Post-it (see `post-it`) and `avatar-face-palette` for the face grid (see `avatars`).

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
- **WHEN** a Crew bar is selected, the icon color palette is open, and the user presses the Plum swatch
- **THEN** the disc is drawn `#7a487c`, the palette is closed, and one undo gives the white disc back while one redo gives the plum disc back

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
- **WHEN** the icon color palette is open and the user presses Tab until the Plum swatch has the focus, then presses Enter
- **THEN** the disc is drawn plum, the palette is closed and the shape is still selected

#### Scenario: A change of the selection closes the sub-menu palette
- **WHEN** the icon color palette is open on a Crew bar and the user clicks another Crew bar
- **THEN** no palette is shown, and the other Crew bar is the only selected shape

#### Scenario: A gesture closes the sub-menu palette
- **WHEN** the icon color palette is open on a selected Crew bar and the user drags the Crew bar
- **THEN** no palette is shown during the drag, and none is shown after the release

#### Scenario: The sub-menu palette follows the toolbar when the camera pans
- **WHEN** the icon color palette is open on a selected Turf and the user pans the camera
- **THEN** the palette is still 8 screen pixels above the toolbar and the toolbar is still above the Turf

### Requirement: The color sub-menu shows the current color and opens the palette

The system SHALL offer the disc color of a shape through one icon-only button, called the color sub-menu, that shows the current disc color of the shape (white when it holds none), carries `data-testid="shape-icon-color"`, has an accessible name and a tooltip and exposes whether its palette is open with `aria-expanded`. Pressing it SHALL open a popover grid of the twelve swatches of "The disc color is chosen among twelve swatches", laid out in four columns and three rows in the order of that table, in the secondary palette of "Every sub-menu of a toolbar opens in a secondary palette", which SHALL open above the toolbar of the shape. Pressing the button again, choosing a swatch, or a press outside the palette and the toolbar SHALL close the grid; a press outside SHALL then act as it would without the grid (a press on the board selects what it hits). Escape SHALL close the grid and nothing else: the shape SHALL stay selected, no tool SHALL be armed or disarmed and no undo step SHALL be added. Every swatch SHALL be reachable with the keyboard (Tab, then Enter or Space). The same sub-menu, with the same names, order, current-color marking and closing rules, SHALL serve the Base toolbar (see `base-toolbar`).

#### Scenario: The button shows the current color
- **WHEN** a Platform Crew is shown with no disc color, then given the disc color Plum
- **THEN** the icon color button shows white first, then `#7a487c`

#### Scenario: The palette lists the twelve swatches
- **WHEN** the user selects a Crew bar and presses the icon color button
- **THEN** the grid shows twelve swatch buttons

#### Scenario: The palette lies in four columns and three rows
- **WHEN** the grid of disc colors is open
- **THEN** the twelve swatches lie in four columns and three rows, in the order of the table

#### Scenario: The current color is marked
- **WHEN** the grid of disc colors is open on a Crew bar with no disc color
- **THEN** the White swatch is the only one shown as pressed

#### Scenario: Choosing a swatch closes the palette
- **WHEN** a Crew bar is selected, the grid of disc colors is open, and the user presses the Plum swatch
- **THEN** the disc is drawn plum and the grid is closed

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
- **WHEN** the grid is open and the user presses Tab until the Plum swatch has the focus, then presses Enter
- **THEN** the disc is drawn plum, the grid is closed and the shape is still selected

### Requirement: The disc color is chosen among twelve swatches

The system SHALL offer twelve swatches, held as one constant table of the interface with a name in French and in English for each (see `i18n`), in this order, four columns by three rows:

| Row | Swatches |
|---|---|
| neutrals | White `#ffffff`, Light grey `#d0d0d0`, Grey `#757575`, Black `#000000` |
| hues | Brick `#8d4540`, Ochre `#7e5403`, Olive `#5c6413`, Forest `#236e44` |
| hues | Teal `#006e6f`, Steel `#176490`, Indigo `#4e5895`, Plum `#7a487c` |

Each swatch SHALL be a button that shows its color, SHALL carry `data-testid="color-<hex without #>"`, SHALL have an accessible name and a tooltip from its own key in the language of the interface, and SHALL expose the current disc color with `aria-pressed`: exactly one swatch SHALL be pressed when the shape holds no disc color or one of the twelve, White when it holds none. The hues SHALL stay deep and muted, in the hue families of the unFIX palette (`unfix/02-lire-le-schema.md`) and far enough from the fills of the Crew types that a disc is never mistaken for a Crew type color; the reason is recorded in `design.md`. Pressing a swatch SHALL set the disc color of the selected shape, or remove it for White, which is the default, and SHALL be one undo step (see `undo-redo`). Pressing the swatch of the color the shape already has SHALL change nothing and SHALL add no undo step. The disc color SHALL NOT change the kind, the fill, the position, the size, the label, the parent, the members or the place in the paint order of the shape. When the shape holds a color that the palette does not offer (a file written by another version or by hand), no swatch SHALL be pressed, White included, and the color SHALL be kept and drawn.

#### Scenario: The twelve swatches are in order
- **WHEN** the grid of disc colors is open
- **THEN** its buttons have the test ids `color-ffffff`, `color-d0d0d0`, `color-757575`, `color-000000`, `color-8d4540`, `color-7e5403`, `color-5c6413`, `color-236e44`, `color-006e6f`, `color-176490`, `color-4e5895` and `color-7a487c`, in that order

#### Scenario: A new shape has the white disc
- **WHEN** the user creates a Turf and opens the grid of disc colors
- **THEN** the shape has no disc color in the document, its disc is white, and the White swatch is the only one pressed

#### Scenario: Choosing a swatch colours the disc
- **WHEN** a Turf is selected and the user presses the Plum swatch
- **THEN** its disc is drawn `#7a487c` and the document holds that color for the Turf

#### Scenario: The chosen color is marked
- **WHEN** the grid of disc colors is open on a Crew bar whose disc color is Plum
- **THEN** the Plum swatch is the only one shown as pressed

#### Scenario: Choosing White gives the default disc
- **WHEN** a shape whose disc color is Plum is selected and the user presses the White swatch
- **THEN** its disc is drawn white and the document holds no disc color for it

#### Scenario: Choosing the current color adds no step
- **WHEN** the user gives a Turf the disc color Plum, presses the Plum swatch again, and presses undo once
- **THEN** the disc is white: the undo reverted the choice of Plum, not a second step for the same color

#### Scenario: A color outside the palette keeps no swatch pressed
- **WHEN** a `.ttufx` file whose Turf holds the disc color `#123456` is opened and the Turf is selected
- **THEN** its disc is drawn `#123456` and no swatch of the grid is pressed, White included

#### Scenario: The palette follows the selected shape
- **WHEN** the user selects in turn two shapes whose discs are Plum and White, and opens the grid of disc colors on each
- **THEN** the Plum swatch is pressed for the first and the White swatch for the second

### Requirement: The shape toolbar holds the font and the text color sub-menus

The system SHALL hold, in the shape toolbar, the Font and the Text color sub-menus of `text-style` beside the icon color sub-menu, in this order: icon color, then the font, then the text color, with a divider before the font, and, for a Turf, after the four type buttons and their divider. Each SHALL open its list or grid in the secondary palette of "Every sub-menu of a toolbar opens in a secondary palette", with the same entries, order, current-value marking and closing rules as everywhere. Choosing a font or a text color SHALL change the label of the selected Crew, Forum or Turf only, as one undo step each (see `undo-redo`), and SHALL NOT change its kind, its fill, its disc color, its position, its size, its parent, its members or its place in the paint order. Automatic SHALL remove the text color, which draws the label in the color of the kind: white for a Facilitation or a Capability Crew, black for the other kinds. The icon color sub-menu SHALL NOT change the font nor the text color, and the text color sub-menu SHALL NOT change the disc color.

#### Scenario: The shape toolbar holds the three sub-menus
- **WHEN** a Platform Crew is selected
- **THEN** its toolbar holds the icon color button, then the font button, then the text color button, with the test ids `shape-icon-color`, `text-font` and `text-color`

#### Scenario: Choosing a font changes the label
- **WHEN** a Governance Crew with the label "Ops" is selected and the user presses the font button then the Lora entry
- **THEN** the label is drawn in Lora and the Crew is still selected

#### Scenario: Choosing a text color changes the label
- **WHEN** a Governance Crew with the label "Ops" receives the text color Plum
- **THEN** the label is drawn `#7a487c`

#### Scenario: Automatic gives the label its kind color
- **WHEN** a Platform Crew whose label is drawn Plum is selected and the user presses the Automatic swatch
- **THEN** the label is drawn black again

#### Scenario: The three sub-menus are independent
- **WHEN** the user gives a Platform Crew the text color Plum, then the font Caveat, then the disc color Black and opens the three menus
- **THEN** each menu marks its own value and the label is drawn in Caveat and Plum on a black disc

### Requirement: The shape toolbar holds the reset text position button

The system SHALL hold, in the shape toolbar, the reset button of `text-box` as its last button, after the icon color, the font and the text color buttons and after a divider, and, for a Turf, after the four type buttons and their divider, when the Crew, Forum or Turf it belongs to carries a text box, and SHALL NOT show it otherwise: a box in the auto mode of `text-box`, which hugs the text and is not stored, is not a text box for this button. The button SHALL have the accessible name, the tooltip, the test id, the marking and the undo step of `text-box`, SHALL contain no visible word, and SHALL be reachable and operable with the keyboard (Tab, then Enter or Space). A press on it SHALL NOT change the selection and SHALL NOT start a drag or a click on the board. It SHALL NOT change the kind, the fill, the disc color, the font, the text color, the position, the size, the parent, the members or the place in the paint order of the shape.

#### Scenario: The reset button comes after the text color
- **WHEN** a Platform Crew whose label box was moved is selected
- **THEN** its toolbar holds the reset button as its last button, with the test id `reset-text-box`, after the icon color, the font and the text color buttons

#### Scenario: The reset button is shown only with a text box
- **WHEN** the user creates a Turf holding "Field" and selects it, then moves its label box and looks at the toolbar
- **THEN** the first toolbar holds no reset button, and the second holds one

#### Scenario: The reset button changes no other field
- **WHEN** a Governance Crew whose disc color is Plum and whose label "Ops" is drawn in Caveat has its label box reset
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
- **WHEN** a Turf with the label "Field", the disc color Plum, the font Caveat and a moved text box is selected and the user presses another type button
- **THEN** the Turf still holds "Field", Plum and Caveat and keeps its text box, and it is drawn with them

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
