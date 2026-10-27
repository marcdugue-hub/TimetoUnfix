# Spec Delta

## ADDED Requirements

### Requirement: A Post-it takes one of six colors

The system SHALL give a Post-it one of six pastel colors, offered by a **Color** sub-menu of its
text toolbar: **Yellow** (the default of its kind), **Pink**, **Green**, **Blue**, **Orange** and
**Grey**, in that order, each with an accessible name and a tooltip in the language of the
interface (see `i18n`). The button of the sub-menu SHALL show the current color of the Post-it,
SHALL be named "Color" in English and "Couleur" in French, SHALL carry `data-testid="post-it-color"`
and SHALL expose whether its palette is open with `aria-expanded`; the six swatches SHALL carry
`data-testid="post-it-color-yellow"`, `post-it-color-pink`, `post-it-color-green`,
`post-it-color-blue`, `post-it-color-orange` and `post-it-color-grey`, in that order, and SHALL
expose the current color with `aria-pressed`. The palette SHALL carry
`data-testid="post-it-color-palette"` and SHALL open in the secondary palette of "Every sub-menu of
a toolbar opens in a secondary palette" in `shape-toolbar`, with its placement, its closing rules,
its keyboard and its undo rule. A Post-it that holds no color SHALL be drawn in the default yellow
of its kind, with the border of its kind (see `shape-definitions`), and the Yellow swatch SHALL be
the only one shown as pressed; a Post-it whose color the palette does not offer (a file written by
another version or by hand) SHALL be drawn in that color, with no swatch shown as pressed. A
colored Post-it SHALL be drawn in its color, and its border SHALL be a tone of that color slightly
darker than it, so that the sheet reads on the board. A color SHALL NOT change the kind, the
position, the size, the angle, the text, the font, the text color, the parent or the place in the
paint order of the Post-it. The six colors SHALL keep the text of a Post-it readable: each SHALL
leave the text at the color of its kind, `#1f1f1f` (see `text-style`), at a contrast of at least
7:1. Choosing a swatch SHALL give its color to the selected Post-it at once, SHALL close the
palette and SHALL be one undo step (see `undo-redo`); choosing Yellow SHALL remove the color, which
draws the Post-it as a new one, and SHALL be one undo step when the Post-it held another color.
Choosing the color the Post-it already shows SHALL change nothing and SHALL add no undo step.

#### Scenario: The six colors are offered in order
- **WHEN** a Post-it is selected and the user presses its color button
- **THEN** the palette shows six swatches named Yellow, Pink, Green, Blue, Orange and Grey, in that order, with the test ids `post-it-color-yellow`, `post-it-color-pink`, `post-it-color-green`, `post-it-color-blue`, `post-it-color-orange` and `post-it-color-grey`, and the Post-it is still the only selected shape

#### Scenario: A new Post-it is yellow and marks the default
- **WHEN** the user creates a Post-it, leaves the edit mode and opens its color palette
- **THEN** the Post-it holds no color in the document, it is drawn `#fff3a0` with the border `#d9c24a` of its kind, and the Yellow swatch is the only one shown as pressed

#### Scenario: The current color is marked
- **WHEN** a Post-it is given the Green color and the user opens its color palette
- **THEN** the Green swatch is the only one shown as pressed

#### Scenario: Choosing a color changes the fill and the border and closes the palette
- **WHEN** a Post-it is selected, the user presses its color button and then the Pink swatch
- **THEN** the Post-it is drawn `#ffd1dc`, its border is drawn in a tone of that color darker than it, the document holds `#ffd1dc` for it, and the palette is closed

#### Scenario: The border is a darker tone of the fill
- **WHEN** the user gives the same Post-it the Blue color and then the Orange color
- **THEN** the border of the Post-it is darker than its fill each time, and the two borders differ as the two fills do

#### Scenario: Choosing the default removes the color
- **WHEN** a Post-it drawn Pink is selected, the user opens its color palette and presses Yellow
- **THEN** the Post-it is drawn in the default yellow of its kind with the border of its kind, and the document holds no color for it

#### Scenario: The text stays readable on every color
- **WHEN** the user gives the same Post-it each of the six colors in turn
- **THEN** the text of the Post-it is drawn `#1f1f1f` on each of them, and the contrast between the fill and the text is at least 7:1

#### Scenario: Escape closes the color palette and keeps the color
- **WHEN** the color palette is open on a Post-it and the user presses Escape
- **THEN** the palette is closed, the color of the Post-it is unchanged, the Post-it is still the only selected shape, and no undo step was added

### Requirement: The color of a Post-it belongs to the shape

The system SHALL record the color of a Post-it as a choice of the shape itself, kept apart from its
kind, its position, its size, its angle, its text, its font and its text color, and SHALL never
write it in the text of `rich-text`. Choosing a color SHALL NOT change the text of the Post-it, its
formatting or its box, and SHALL NOT add a character to it. The color SHALL travel with the shape
wherever it is repeated or written: a duplicate, a copy and a paste keep it (see "A copy keeps the
color of a Post-it" in `clipboard`) and the file carries it (see "The fill of a Post-it travels in
the file" in `document-file`).

#### Scenario: The color is not in the text
- **WHEN** the user gives a Post-it holding `**Plan**` the Orange color
- **THEN** the text in the document is still `**Plan**` and the Post-it is drawn orange

#### Scenario: A color keeps the other fields of the Post-it
- **WHEN** a Post-it carrying the angle 30 holds a long text that made it grow, and the user gives it the Green color
- **THEN** the Post-it has the same id, position, size, angle and text as before, it is drawn green and turned by 30 degrees, and only its color changed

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
- **WHEN** the user types "Plan" in an open Post-it, chooses Caveat and the text color Plum, and presses Escape
- **THEN** the drawn text is in Caveat and `#7a487c`, and the Post-it still holds "Plan"

#### Scenario: The toolbar of a turned Post-it stays above its turned box
- **WHEN** a Post-it carries the angle 45 and the user selects it
- **THEN** the bottom edge of the text toolbar is at least 12 screen pixels above the top edge of the axis-aligned bounding box of its turned outline, and the whole toolbar is inside the board

