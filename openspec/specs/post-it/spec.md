# post-it Specification

## Purpose
Defines the Post-it: a free shape that carries formatted text, opens for editing in place, fits its font to its box and grows in height when its text cannot fit. It is the first shape with text, and the behaviors of its edit mode (enter, leave, keys, undo) are the model for every later shape that carries text. The behaviors follow the catalog of `docs/research/tldraw-ergonomics.md` §6 and the measures of `docs/decisions/0008-tldraw-spike-findings.md` (R2).

## Requirements

### Requirement: A post-it is a free shape

The system SHALL treat the Post-it as the only free shape of the board (see `shape-definitions`): the only kind that is neither a container nor can be contained, hit on its whole surface, with no parent, no members and no footprint, drawn in the free stack of `stacking-order`, in front of every unFIX element; among the free elements its place is the one the document holds, which the user changes with the commands of `stacking-order`, and a new post-it goes on top of the free stack. A post-it SHALL move, be selected, be deleted and be created like the other shapes, and the Base non-overlap rule SHALL NOT apply to it.

#### Scenario: A post-it moves alone over a Base
- **WHEN** a post-it lies over a Base with members and the user drags the post-it
- **THEN** only the post-it moves, it follows the pointer without stopping, and the Base and its members do not move

#### Scenario: A post-it stays in front
- **WHEN** a post-it is created over a Crew bar and a Turf
- **THEN** the post-it is drawn in front of both, and a click on the overlapping area selects the post-it

#### Scenario: A post-it can be sent below an image
- **WHEN** a post-it lies over an image that it overlaps and the user selects the post-it and presses `[`
- **THEN** the post-it is before the image in the paint order, it is still after every unFIX shape, and a click on the overlapping area selects the image

#### Scenario: Delete removes a selected post-it
- **WHEN** a post-it is selected and the user presses Delete
- **THEN** the post-it is removed from the document and from the drawing

### Requirement: A created post-it opens for editing

The system SHALL open a post-it for editing as soon as the user creates it, with the caret in the empty text and the keyboard focus in the text, so that what the user types next goes into the post-it with no further click. After the creation the tool SHALL be disarmed and the post-it SHALL be the only selected shape, as for every kind (`shape-lifecycle`). Typing right after the creation SHALL lose no character. A post-it left empty SHALL be kept.

#### Scenario: A created post-it is open for editing
- **WHEN** the user arms the Post-it tool and clicks an empty place of the canvas
- **THEN** a post-it centered on the click exists, it is the only selected shape, the tool is disarmed, and the text of the post-it has the keyboard focus

#### Scenario: Typing right after creation loses no character
- **WHEN** the user creates a post-it and types "Bonjour" at once, with no pause
- **THEN** after leaving the edit mode the text of the post-it is "Bonjour"

#### Scenario: An empty post-it is kept
- **WHEN** the user creates a post-it and presses Escape without typing
- **THEN** the post-it is still in the document, with no text, and it is still selected

### Requirement: Leaving the edit mode

The system SHALL close the edit mode and keep the text when the user presses Escape, and when the user presses anywhere outside the post-it and its formatting toolbar. The press outside SHALL then act as it would have with no edit mode open (it selects the shape under the pointer, or clears the selection on the empty canvas, or presses the palette button). After Escape the post-it SHALL remain selected.

#### Scenario: Escape keeps the text and the selection
- **WHEN** the user types "Plan" in an open post-it and presses Escape
- **THEN** the edit mode is closed, the post-it holds "Plan" and it is still the only selected shape

#### Scenario: A click on the canvas keeps the text
- **WHEN** the user types "Plan" in an open post-it and clicks an empty place of the canvas
- **THEN** the edit mode is closed, the post-it holds "Plan", and nothing is selected

#### Scenario: A click on another shape selects it
- **WHEN** the user types "Plan" in an open post-it and clicks a Turf
- **THEN** the edit mode is closed, the post-it holds "Plan", and the Turf is the only selected shape

#### Scenario: A palette button leaves the edit mode and arms the tool
- **WHEN** the user types "Plan" in an open post-it and presses the Turf button of the palette
- **THEN** the post-it holds "Plan" and the Turf tool is armed

### Requirement: While editing, the keyboard and the pointer belong to the text

While a post-it is open for editing, the keys SHALL act on the text and not on the board: Delete and Backspace SHALL erase characters and SHALL NOT delete the shape, the arrow keys SHALL move the caret, and the undo and redo shortcuts SHALL act on the text (see `undo-redo`). A press, a drag and a double click inside the open post-it SHALL place the caret, select text and select a word, and SHALL NOT move the shape. The wheel and the zoom gesture SHALL keep moving the camera, and the open post-it SHALL stay exactly over its shape. Keys sent one after the other without a pause SHALL all be applied, in order.

#### Scenario: Backspace erases text and keeps the shape
- **WHEN** the user types "ab" in an open post-it and presses Backspace
- **THEN** the text is "a" and the post-it is still in the document

#### Scenario: Fast keys are all applied
- **WHEN** the user types a line of 40 characters with no pause in an open post-it, then presses the left arrow 16 times with no pause and types "X"
- **THEN** the text is the first 24 characters, then "X", then the last 16 characters

#### Scenario: A drag inside the open post-it selects text
- **WHEN** the user presses inside the text of an open post-it and drags the pointer along the text
- **THEN** a part of the text is selected and the position of the post-it has not changed

#### Scenario: The camera still moves
- **WHEN** a post-it is open for editing and the user scrolls the canvas and zooms with Ctrl and the wheel
- **THEN** the camera has moved, and the open post-it is over the screen box of its shape within one pixel

### Requirement: The text is fitted to the post-it

The system SHALL draw the text of a post-it that holds no imposed text size (see `text-style`) at the largest whole font size, from 8 to 72 document units, at which all its text fits in the box less a padding of 12 units on each side, with a line height of 1.3. The fitted font size SHALL be derived from the text and the size of the box and SHALL NOT be stored in the document; only a size the user imposes is stored (see "An imposed text size replaces the fit of a Post-it"). A post-it with no text SHALL use the largest size. The font size SHALL be the same at every zoom level and in the edit mode and outside it, SHALL be recomputed as the user types and as the box is resized, and SHALL change at most once per key press or per resize step (no intermediate size is ever drawn). A font size at which a word would have to be broken to fit the width SHALL NOT count as fitting: the text is drawn at the largest size at which every word stays whole on its line. Only a word longer than the width at the smallest size of 8 SHALL break at the edge, instead of overflowing. Headings (see `rich-text`) SHALL scale with the fitted size, so that the whole text fits.

#### Scenario: An empty post-it uses the largest size
- **WHEN** the user creates a post-it
- **THEN** the font size of its text is 72

#### Scenario: A short text is large and a long text is small
- **WHEN** the user types "Oui" in a post-it, and "Oui" followed by 300 words in another one of the same size
- **THEN** the font size of the first is larger than the font size of the second, and both are between 8 and 72

#### Scenario: The text fits the box
- **WHEN** the user types three paragraphs in a post-it
- **THEN** the drawn text lies inside the box less the padding, and one size more would not fit

#### Scenario: A larger box gives a larger font
- **WHEN** a post-it holds a paragraph of 20 words and the user resizes it to twice its width and height
- **THEN** the font size after the resize is larger than before

#### Scenario: The font size does not depend on the zoom
- **WHEN** the user zooms from 100 % to 200 % on a post-it holding a paragraph
- **THEN** the font size, in document units, is unchanged

#### Scenario: The font size is not in the document
- **WHEN** the user types a text in a post-it and the document is read
- **THEN** the post-it holds its text, its position and its size, and no font size

#### Scenario: No intermediate size is drawn
- **WHEN** the user types 30 characters one by one in a post-it and every change of the font size is recorded
- **THEN** there is at most one change per character typed, and the font size after each key is the final size for the text typed so far

#### Scenario: A long word breaks at the edge
- **WHEN** the user types a word of 80 letters with no space in a post-it
- **THEN** the drawn word lies inside the box, on several lines

#### Scenario: A word is not broken when a smaller size holds it
- **WHEN** the user types a sentence whose longest word is wider than the box at the size that the height alone would allow, but fits at a smaller size
- **THEN** the font size is the largest at which that word is on one line, and no word of the drawn text is cut in the middle

### Requirement: A post-it grows in height when its text does not fit

When the text does not fit in the box even at the font size of 8, or, for a post-it that holds an imposed text size, at that size, the system SHALL grow the post-it in height until it fits: the height stored in the document is a minimum that the post-it never goes below, and it grows only (it does not shrink back when text is erased; the user resizes it). While the post-it is open the growth SHALL be shown at once; leaving the edit mode SHALL store it. The growth made in an edit session SHALL be undone and redone with the text of that session, as one step.

#### Scenario: A very long text grows the post-it
- **WHEN** the user types 600 words in a post-it of the default size and leaves the edit mode
- **THEN** the font size is 8, the height of the post-it in the document is larger than 200, and all the text is visible inside the box

#### Scenario: The growth is shown while typing
- **WHEN** the user types 600 words in an open post-it
- **THEN** before leaving the edit mode the drawn post-it is already taller than 200 and the text is inside the box

#### Scenario: Erasing text does not shrink the post-it
- **WHEN** a post-it has grown to hold a long text, the user erases most of the text and leaves the edit mode
- **THEN** the height of the post-it is the same as before the erasure

#### Scenario: Undo gives back the text and the height
- **WHEN** the user types a long text that makes the post-it grow, leaves the edit mode, and presses undo once
- **THEN** the post-it has its former text and its former height

### Requirement: A post-it never gets smaller than its text at the smallest size

The system SHALL NOT let a resize make the post-it smaller than the box that holds its text at the font size of 8 at the new width — at its imposed text size when it holds one (see `text-style`) —, nor smaller than 60 by 60 document units. When a resize reaches that limit, the dragged edge SHALL stop and the opposite edge SHALL stay where it is.

#### Scenario: The height stops at the text
- **WHEN** a post-it holds a paragraph of 200 words and the user drags its bottom handle upwards past the point where the text still fits at the font size of 8
- **THEN** the height stops at the height that holds the text at that size, and the top edge has not moved

#### Scenario: Narrowing makes the post-it taller
- **WHEN** a post-it holds a paragraph of 200 words at the font size of 8 and the user drags its right handle to the left
- **THEN** the post-it gets taller as it gets narrower so that the text stays inside the box

#### Scenario: The smallest empty post-it
- **WHEN** the user drags the bottom right handle of an empty post-it towards its top left corner, far beyond it
- **THEN** the post-it is 60 by 60 and its top left corner has not moved

#### Scenario: The height stops at the text at its imposed size
- **WHEN** a post-it with the size 24 holds a paragraph of 60 words and the user drags its bottom handle far upwards
- **THEN** the height stops at the height that holds the text at the size 24, and the top edge has not moved

### Requirement: A post-it shows its formatted text

Outside the edit mode, the system SHALL draw the text of a post-it with the formatting that the editor shows: bold, italic, underline, headings, bullets, links and the alignment of each paragraph (see `rich-text`). The text SHALL be drawn the same way before and after the edit mode, with the same line breaks. A press on the text of a post-it that is not open SHALL select the post-it and SHALL NOT place a caret.

#### Scenario: Formatting is kept after leaving the edit mode
- **WHEN** the user types a word, selects it, presses the bold shortcut, and leaves the edit mode
- **THEN** the word is drawn in bold in the post-it

#### Scenario: Line breaks do not move when leaving the edit mode
- **WHEN** the user types a paragraph of 60 words in a post-it, notes where each line starts, and leaves the edit mode
- **THEN** each line starts with the same word as before

#### Scenario: A press on the text selects the post-it
- **WHEN** the user clicks on the drawn text of a post-it that is not open
- **THEN** the post-it is selected and is not open for editing

### Requirement: Entering the edit mode of a text

The system SHALL open a shape that carries text for editing when the user double clicks it, and when the user presses Enter while it is the only selected shape: a post-it, and the Bases, Turfs, Crews and Forums for their label (see `shape-icons`). Two clicks on the same shape within 450 ms and within 4 screen pixels of each other SHALL count as a double click. On entering, the caret SHALL be placed at the end of the text with nothing selected, and the keyboard focus SHALL be in the text. Typing right after entering SHALL add to the end of the text and SHALL NOT replace or lose anything. Enter with no shape, with several shapes, or with a shape that carries no text SHALL do nothing. A double click on a shape that carries no text SHALL do nothing more than its two clicks.

#### Scenario: Double click opens the post-it
- **WHEN** the user double clicks a post-it that holds the text "Alpha"
- **THEN** the post-it is open for editing and the text "Alpha" is shown in the editor

#### Scenario: Enter opens the selected post-it
- **WHEN** a post-it is the only selected shape and the user presses Enter
- **THEN** the post-it is open for editing

#### Scenario: Enter does nothing with two shapes selected
- **WHEN** two post-its are selected and the user presses Enter
- **THEN** no post-it is open for editing and the selection is unchanged

#### Scenario: Two slow clicks are not a double click
- **WHEN** the user clicks a post-it, waits 600 ms, and clicks it again
- **THEN** the post-it is selected and is not open for editing

#### Scenario: A double click on a Turf opens its label
- **WHEN** the user double clicks a Turf
- **THEN** the Turf is selected and open for editing

#### Scenario: The caret starts at the end
- **WHEN** the user opens a post-it holding "Alpha" and types "!" at once
- **THEN** the text becomes "Alpha!" after leaving the edit mode

#### Scenario: Typing right after a double click loses nothing
- **WHEN** the user double clicks a post-it holding "Alpha" and types "Beta" at once, with no pause
- **THEN** the text becomes "AlphaBeta" after leaving the edit mode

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

### Requirement: An imposed text size replaces the fit of a Post-it

The system SHALL draw the text of a Post-it that holds an imposed text size (see "An imposed text size is fixed and never fitted" in `text-style`) at that size, with the padding of 12 units and the line height of 1.3, every word whole on its line and only a word wider than the box breaking at its edge, whatever the size of the box and the length of the text. When the text does not fit in the box at that size, the Post-it SHALL grow in height until it fits, through the rule of "A post-it grows in height when its text does not fit": the growth is shown at once, also when the size is chosen with the text closed, the height stored in the document is a minimum that only grows, and erasing text or choosing a smaller size SHALL NOT shrink it. The growth made by a choice of size SHALL belong to the undo step of that choice. Removing the size with Auto SHALL fit the text to the box again and SHALL keep the height.

#### Scenario: Typing 24 on a Post-it imposes 24 and the Post-it grows
- **WHEN** a Post-it of the default size holds a paragraph of 80 words, the user selects it, types 24 in the size field of its toolbar and presses Enter
- **THEN** the text is drawn at 24, the Post-it is taller than 200 in the document, its width has not changed, and all the text lies inside the box

#### Scenario: A short text at an imposed size leaves room
- **WHEN** a Post-it of the default size holds "Oui" and the user gives it the size 20
- **THEN** "Oui" is drawn at 20 and the Post-it keeps its size

#### Scenario: A smaller size does not shrink the Post-it
- **WHEN** a Post-it has grown to hold its text at the size 24 and the user gives it the size 10
- **THEN** the text is drawn at 10 and the height of the Post-it is the same as before

#### Scenario: Undo of a size gives back the height
- **WHEN** a Post-it of the default size holds a paragraph of 80 words, the user gives it the size 24 so that it grows, and presses undo once
- **THEN** the Post-it holds no size, its text is fitted again, and its height is 200

#### Scenario: Auto fits a Post-it again and keeps its height
- **WHEN** a Post-it has grown to hold its text at the size 24 and the user presses Auto
- **THEN** the Post-it holds no size, its text is drawn at the largest size that fits its box, and its height is the same as before

### Requirement: The Post-it toolbar holds the text size control

The system SHALL hold, in the text toolbar of a Post-it and of a free text (see "Selecting one Post-it shows its text toolbar"), the text size control of "The text size is chosen with minus, a field, plus and Auto" in `text-style`, right after the text color button: color, font, text color, then the text size control for a Post-it, and font, text color, then the text size control for a free text. A press on the control SHALL NOT change the selection, and the toolbar SHALL keep its place while the user types in the field.

#### Scenario: The Post-it toolbar holds the size control
- **WHEN** the user clicks a Post-it that is not open for editing
- **THEN** its toolbar holds the color button, the font button, the text color button and the text size control, in that order

#### Scenario: The size control of the Post-it toolbar works with the keyboard
- **WHEN** a Post-it is selected and the user presses Tab until the plus button has the focus, then presses Enter
- **THEN** the Post-it holds a size one larger than the one its field showed, and it is still the only selected shape
