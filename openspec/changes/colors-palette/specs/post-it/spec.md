## MODIFIED Requirements

### Requirement: Selecting one Post-it shows its text toolbar

The system SHALL show a text toolbar when exactly one Post-it is selected, no gesture is running (no drag, no resize, no rotation, no rectangle and no lasso) and its text is not open for editing. It SHALL be placed above the Post-it, or below it when there is no room above, at least 12 screen pixels away from the edge it faces — farther than the 6 screen pixels within which a resize handle is hit, so that the eight handles stay reachable (see `shape-resize`) —, kept inside the board, drawn in screen pixels so that its size does not follow the zoom, and following the Post-it when the camera moves, after a move and after a resize. For a Post-it that carries an angle (see `rotation`), the box it is placed above, or below, SHALL be the axis-aligned bounding box of its turned outline, at the same distance, and it SHALL follow that box when the shape turns, after a move and after a resize. It SHALL hold, in this order, the Color sub-menu of "A Post-it takes one of six colors", then the Font and the Text color sub-menus of `text-style`, each with an accessible name and a tooltip in the language of the interface, and nothing else; later changes may add more buttons. A free text shares this toolbar and keeps the two sub-menus of `text-style` only: the Color button is shown for a Post-it and not for a free text (see `free-text`). Each of the three sub-menus SHALL open in the secondary palette of "Every sub-menu of a toolbar opens in a secondary palette" in `shape-toolbar`, so that opening one SHALL NOT change the size or the place of the toolbar. It SHALL carry `data-testid="post-it-toolbar"`. A press on the toolbar SHALL NOT change the selection and SHALL NOT start a drag, a click or a selection on the board. It SHALL NOT be shown with no selection, with several shapes selected, for another kind (see `shape-toolbar`, `base-toolbar` and `avatars`), or while the text of the Post-it is open for editing, when the toolbar of the open text takes over (see `rich-text`). It SHALL be reachable and operable with the keyboard (Tab, then Enter or Space). Choosing a color, a font or a text color SHALL give it to the Post-it at once, whether its text is open or not, and the drawn text SHALL keep it after the edit mode closes.

#### Scenario: The text toolbar appears on selection
- **WHEN** the user clicks a Post-it that is not open for editing
- **THEN** a toolbar is shown above it, holding the color button, then the font button, then the text color button, and the Post-it is the only selected shape

#### Scenario: The sub-menus of the text toolbar open in a palette
- **WHEN** a Post-it is selected, the user notes the box of its text toolbar, and presses the font button
- **THEN** the font palette is shown above the text toolbar, and the toolbar has the same box as before

#### Scenario: The text toolbar goes under the post-it when there is no room
- **WHEN** a Post-it lies at the top edge of the board and the user selects it
- **THEN** the toolbar is shown below it, inside the board, at least 12 screen pixels under its bottom edge

#### Scenario: The text toolbar stays inside the board
- **WHEN** a Post-it lies at the right edge of the board and the user selects it
- **THEN** the whole toolbar is inside the board, next to the Post-it

#### Scenario: The text toolbar has no visible text
- **WHEN** the text toolbar of a Post-it is shown
- **THEN** each of its buttons has an accessible name and no button contains visible text

#### Scenario: The text toolbar hides while the text is open
- **WHEN** the user double clicks a selected Post-it so that its text is open for editing
- **THEN** no text toolbar of the Post-it is shown, the toolbar of the open text is shown, and the text toolbar is back after the user leaves the edit mode

#### Scenario: The text toolbar hides while the post-it is dragged and follows it after the drop
- **WHEN** the user presses a selected Post-it and drags it
- **THEN** no text toolbar is shown during the drag, and it is shown again above the Post-it at its new place after the release

#### Scenario: The text toolbar is not shown for two shapes
- **WHEN** the user selects a Post-it and a Crew bar together
- **THEN** no text toolbar of the Post-it is shown

#### Scenario: The text toolbar is not shown with no selection
- **WHEN** a Post-it is selected and the user clicks the empty canvas
- **THEN** no text toolbar is shown

#### Scenario: The text toolbar follows the camera
- **WHEN** a Post-it is selected and the user pans the camera
- **THEN** the toolbar stays above the Post-it

#### Scenario: A press on the text toolbar keeps the selection
- **WHEN** a Post-it is selected and the user presses the text color button
- **THEN** the Post-it is still the only selected shape and the toolbar is still shown

#### Scenario: The text toolbar works with the keyboard
- **WHEN** a Post-it is selected and the user presses Tab until the font button has the focus, then presses Enter
- **THEN** the font palette is open

#### Scenario: The style of an edited post-it is kept
- **WHEN** the user types "Plan" in an open Post-it, chooses Caveat and the text color Violet, and presses Escape
- **THEN** the drawn text is in Caveat and `#6c3faf`, and the Post-it still holds "Plan"

#### Scenario: The toolbar of a turned Post-it stays above its turned box
- **WHEN** a Post-it carries the angle 45 and the user selects it
- **THEN** the bottom edge of the text toolbar is at least 12 screen pixels above the top edge of the axis-aligned bounding box of its turned outline, and the whole toolbar is inside the board
