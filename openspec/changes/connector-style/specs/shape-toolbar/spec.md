## MODIFIED Requirements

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
