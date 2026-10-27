# Spec Delta

## MODIFIED Requirements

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
