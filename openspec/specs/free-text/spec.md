# free-text Specification

## Purpose

Defines the free text: text alone on the board, with no fill and no outline, that either wraps at its width with a fixed font and a height equal to what it holds, or keeps the box the user dragged and fits its font to it like a Post-it.

## Requirements

### Requirement: A free text is a contained shape with no fill and no outline

The system SHALL treat the free text as a contained shape with no fill and no outline (see `shape-definitions`): hit on its whole box, never a container, contained by the topmost container drawn below it whose outline contains its center, or by none (see "Membership of a created shape" in `shape-lifecycle`), drawn in the free stack of `stacking-order`, in front of every unFIX element, at the place among the free elements that the document holds and that the user changes with the commands of `stacking-order` (see `unfix-shapes`), and the Base non-overlap rule SHALL NOT apply to it, since it owns no footprint (B1 and B2 in `unfix/17-regles-implicites.md`). It SHALL follow its container when it moves, and change parent at the drop of a move like any contained shape (see "The parent of a shape is recomputed when a move ends" in `shape-lifecycle`). It SHALL be drawn with **no fill and no outline**: only its text, and the usual selection outline while it is selected, are visible. It SHALL move, be selected and be deleted like the other contained shapes.

#### Scenario: A free text moves alone over a Base
- **WHEN** a free text lies over a Base that has members and the user drags the free text
- **THEN** only the free text moves, it follows the pointer without stopping, and the Base and its members have not moved

#### Scenario: A free text is hit on its whole box
- **WHEN** the user clicks inside the box of a free text that holds the word "Plan", on the empty part of the box to the right of the word
- **THEN** the free text is the only selected shape

#### Scenario: A free text created inside a Base is contained by it
- **WHEN** the user creates a free text inside the ellipse of a Base and then drags the Base by its outline
- **THEN** the free text has that Base as its parent and has moved with it

#### Scenario: A free text dropped on a Crew follows the Crew
- **WHEN** the user drags a free text that lies on a Base so that its center comes to lie on a Crew bar of that Base
- **THEN** the free text has the Crew bar as its parent, and dragging the Crew bar moves the free text

#### Scenario: A free text stays in front of a Post-it
- **WHEN** a document holds a Post-it and the user creates a free text over it
- **THEN** the free text is after the Post-it in the paint order, and a click on the overlapping part selects the free text

#### Scenario: A free text can be sent behind a Post-it
- **WHEN** a free text lies over a Post-it that it overlaps and the user selects the free text and presses Alt+[
- **THEN** the free text is before the Post-it in the paint order, and a click on the overlapping part selects the Post-it

#### Scenario: A free text has neither fill nor outline
- **WHEN** the user types "Plan" in a free text and leaves the edit mode
- **THEN** the drawing of the free text holds its text and no filled surface and no outline around its box

#### Scenario: Delete removes a selected free text
- **WHEN** a free text is selected and the user presses Delete
- **THEN** the free text is removed from the document and from the drawing

### Requirement: A created free text opens for editing

The system SHALL create a free text when the user arms its tile and clicks the canvas: the box SHALL be centered on the click, **200 document units wide and one line high** (20.8 units, the font size of 16 with a line height of 1.3), the tool SHALL be disarmed and the free text SHALL be the only selected shape, as for every kind (see `shape-lifecycle`). It SHALL be open for editing at once, with the caret in the empty text and the keyboard focus in the text, so that what the user types next goes into it with no further click. Typing right after the creation SHALL lose no character. A free text left empty SHALL be kept. Its paragraphs SHALL be aligned left and its text SHALL be drawn in `#1f1f1f` unless a paragraph says otherwise (see `rich-text`) and unless the shape holds a text color, which replaces that color for the whole text (see `text-style`).

#### Scenario: A created free text is open for editing
- **WHEN** the user arms the Text tile and clicks an empty place of the canvas
- **THEN** a free text 200 wide and one line high is centered on the click, it is the only selected shape, the tool is disarmed, and its text has the keyboard focus

#### Scenario: Typing right after creation loses no character
- **WHEN** the user creates a free text and types "Bonjour" at once, with no pause
- **THEN** after leaving the edit mode the text of the free text is "Bonjour"

#### Scenario: An empty free text is kept
- **WHEN** the user creates a free text and presses Escape without typing
- **THEN** the free text is still in the document, with no text, one line high, and it is still selected

#### Scenario: A new free text is left aligned and dark grey
- **WHEN** the user types "Plan" in a new free text and leaves the edit mode
- **THEN** the drawn line starts at the left edge of the box and its color is `#1f1f1f`, and the text in the document is "Plan" with no alignment marker

#### Scenario: A chosen color replaces the dark grey
- **WHEN** the user types "Plan" in a free text, presses the text color button of its toolbar and presses the Violet swatch
- **THEN** the whole text is drawn `#6c3faf`

#### Scenario: Automatic gives the dark grey back
- **WHEN** a free text whose text color is Violet is selected and the user presses the Automatic swatch
- **THEN** its text is drawn `#1f1f1f` again

### Requirement: In the auto mode the text wraps and the height follows it

While the fit mode is not set on the shape, the system SHALL draw the text at the fixed font size of **16** document units with a line height of 1.3, headings scaling as usual (see `rich-text`), and SHALL wrap the text at the stored width. The height stored in the document SHALL equal the height of the wrapped text, from **one line (20.8 units)** up, and SHALL both grow and shrink with the text and with the width, so that no line is ever cut and no empty band is left under the text. Words SHALL stay whole on their line, and only a word longer than the width SHALL break at the edge. The height SHALL be the one that is drawn, in the edit mode and outside it, and SHALL be stored when the session closes. The font size of the auto mode SHALL NOT change with the width, the height or the zoom.

#### Scenario: The auto font size is 16
- **WHEN** the user types "Plan" in a free text and leaves the edit mode, then drags its right handle to halve its width
- **THEN** the font size of the drawn text is 16 both times

#### Scenario: The height follows the wrapped text
- **WHEN** the user types three lines of text in a free text 200 wide and leaves the edit mode
- **THEN** the height of the free text in the document is 62.4 units, three lines of 20.8, and every line lies inside the box

#### Scenario: Erasing text gives the one-line height back
- **WHEN** a free text holds three lines of text, the user erases all but the word "Plan" and leaves the edit mode
- **THEN** the height of the free text is 20.8 units

#### Scenario: An empty free text is one line high
- **WHEN** the last characters of a free text are erased and the user leaves the edit mode
- **THEN** the height of the free text is 20.8 units

#### Scenario: A narrower box wraps the words and grows
- **WHEN** a free text holds a sentence of ten words that fits on one line at 200 wide and the user drags its right handle to 100 wide
- **THEN** no word is cut in the middle, the text is drawn on several lines, and the height of the free text is larger than 20.8

#### Scenario: A long word breaks at the edge
- **WHEN** the user types a word of 80 letters with no space in a free text 200 wide
- **THEN** the drawn word lies inside the box, on several lines, and the height of the free text is larger than 20.8

#### Scenario: A heading is larger than the text
- **WHEN** the user types `# Titre` in a free text and leaves the edit mode
- **THEN** the heading is drawn in a font size larger than 16, the height of the free text holds it, and the text in the document is `# Titre`

### Requirement: The width handles change the width only

The left and right middle handles of a free text SHALL change its width and nothing else: the opposite edge SHALL stay where it is, the minimum width SHALL be 40, the font of the auto mode SHALL stay at 16, the text SHALL re-wrap at the new width and the height SHALL follow it (see the auto mode above). In the fit mode the same handles SHALL change the width only, SHALL keep the height the user dragged and SHALL have the font fitted again at the new width (see the fit mode below). Neither handle SHALL change the layout mode of the shape.

#### Scenario: The right handle narrows an auto free text and the box gets taller
- **WHEN** the user drags the right handle of a free text that holds a sentence of ten words 100 pixels to the left at 100 % zoom
- **THEN** its width is 100, its left edge has not moved, its font size is 16, and its height is larger than 20.8

#### Scenario: The left handle keeps the right edge
- **WHEN** the user drags the left handle of a free text 40 pixels to the left at 100 % zoom
- **THEN** its width grows by 40, its right edge has not moved, and its font size is 16

#### Scenario: A width handle keeps a fitted free text fitted
- **WHEN** the user fits the font of a free text that holds a short word by dragging its bottom handle, then drags its right handle 60 pixels to the left
- **THEN** the free text is still in the fit mode, its height is the one the height drag gave, and its font size is no larger than before the width drag

#### Scenario: The width stops at 40
- **WHEN** the user drags the right handle of a free text far to the left of its left edge
- **THEN** the free text is 40 wide, its left edge has not moved, and it is not mirrored

### Requirement: Dragging a height handle enters the fit mode

The system SHALL set the fit mode of the free text when the user drags a handle that changes its height: the top, the bottom, or any corner. The box SHALL then be frozen at the size the drag gives, the opposite corner or edge staying where it is, and the text SHALL be drawn at the largest whole font size, from **8 to 72** document units, at which all its text fits in the box and every word stays whole, exactly as for a Post-it (see `post-it`); a size at which a word would have to be broken SHALL NOT count as fitting. When even 8 does not fit, the height of the box SHALL grow down to hold the text, and it SHALL never shrink back when the text is erased; the top edge SHALL stay where it is. The font size SHALL be recomputed as the user types and as the box is resized, SHALL be the same in the edit mode and outside it, and SHALL NOT be stored. The fit mode SHALL be recorded on the shape and there SHALL be no way back to the auto mode: a width drag and a later edit keep it. Escape SHALL cancel the drag, the size and the mode included.

#### Scenario: The bottom handle enters the fit mode
- **WHEN** the user drags the bottom handle of an empty 200 by 20.8 free text 100 pixels down at 100 % zoom
- **THEN** the free text is 200 wide and 120.8 high, it is in the fit mode, and its font size is larger than 16

#### Scenario: The top handle enters the fit mode
- **WHEN** the user drags the top handle of a free text 60 pixels upwards at 100 % zoom
- **THEN** its height grows by 60, its bottom edge has not moved, it is in the fit mode, and its font size is larger than 16

#### Scenario: A corner enters the fit mode
- **WHEN** the user drags a corner handle of a free text so that both its width and its height change
- **THEN** the box takes the size the drag gives and the free text is in the fit mode

#### Scenario: A larger fitted box gives a larger font
- **WHEN** the user fits the font of a free text that holds a word in a box 60 high, then drags its bottom handle down to 120 high
- **THEN** the font size of the second box is larger than that of the first, and both are whole numbers between 8 and 72

#### Scenario: A fitted box grows when even 8 does not fit
- **WHEN** a free text holds a long text, the user drags its bottom handle up so that the box would be shorter than the text at the font size of 8, and releases
- **THEN** the height of the free text is the height that holds the text at the font size of 8, and the top edge has not moved

#### Scenario: Erasing does not shrink a fitted box
- **WHEN** a free text in the fit mode has grown in height to hold a long text, the user erases most of the text and leaves the edit mode
- **THEN** the height of the free text is the same as before the erasure

#### Scenario: Typing in a fitted free text fits the font again
- **WHEN** a one-word free text in the fit mode is drawn at the font size of 72 in a box large enough for it, and the user types fifty more words and leaves the edit mode
- **THEN** the font size is smaller than 72, and all the text lies inside the box

#### Scenario: There is no way back to the auto mode
- **WHEN** the user fits a free text that holds a short word by dragging its bottom handle, then drags its right handle and edits its text
- **THEN** the free text is still in the fit mode after both, and its height is still the one the height drag gave

#### Scenario: Escape cancels a height drag and its mode
- **WHEN** the user drags the bottom handle of a free text, presses Escape, then releases the pointer
- **THEN** the free text is 200 by 20.8, its font size is 16, a long text typed afterwards grows its height, and erasing it shrinks the height back

#### Scenario: The fitted font size is not stored
- **WHEN** the user fits the font of a free text and the document is read
- **THEN** the free text holds its text, its position, its size and its fit mode, and no font size

### Requirement: The free text is drawn and edited with the formatting of a post-it

The system SHALL draw the text of a free text with the formatting that the editor shows, outside as inside the edit mode, as the Post-it does (see `rich-text`): bold, italic, underline, headings, bullets, links and the alignment of each paragraph, with the same line breaks. The formatting commands, their shortcuts, the formatting toolbar, the link field, the keys and the way the edit mode opens and closes SHALL be those of `rich-text`, with no rule of its own. A press on the text of a free text that is not open SHALL select the free text and SHALL NOT place a caret.

#### Scenario: Formatting is kept after leaving the edit mode
- **WHEN** the user types a word in a free text, selects it, presses the bold shortcut, and leaves the edit mode
- **THEN** the word is drawn in bold and the text in the document is `**word**`

#### Scenario: A press on the text selects the free text
- **WHEN** the user clicks on the drawn text of a free text that is not open
- **THEN** the free text is selected and is not open for editing

#### Scenario: A double click opens a free text
- **WHEN** the user double clicks a free text that holds the text "Alpha" and types "Beta" at once
- **THEN** after leaving the edit mode the text is "AlphaBeta"

#### Scenario: The formatting toolbar follows a free text
- **WHEN** a free text is open for editing and the user scrolls the canvas
- **THEN** the formatting toolbar is shown, anchored to the free text, and it stays anchored while the camera moves

#### Scenario: A link is created in a free text
- **WHEN** the user selects "unFIX" in a free text, presses the link button, types `https://unfix.com` and presses Enter
- **THEN** the text in the document, after leaving the edit mode, is `[unFIX](https://unfix.com)`

### Requirement: One gesture of a free text is one undo step

The system SHALL record one undo step for each completed gesture on a free text: one for its creation, one for each edit session (the height growth and the shrink included), and one for each resize (the change of layout mode included). Undo of an edit session SHALL restore the text and the height from before the session; undo of a resize SHALL restore the width, the height and the layout mode from before the drag, so that an undone height drag gives the auto mode back. Redo SHALL restore exactly what undo took away. A press on a handle released before 4 screen pixels of movement, and an edit session that changes nothing, SHALL add no step.

#### Scenario: Undo of a free text gives back the empty box, then removes it
- **WHEN** the user creates a free text, types "Plan", leaves the edit mode, and presses undo once, then once more
- **THEN** the first undo leaves an empty free text one line high and the second removes the free text

#### Scenario: Undo of a wrapped text gives back the one-line height
- **WHEN** the user types a paragraph that wraps to several lines in a free text, leaves the edit mode, and presses undo once
- **THEN** the free text has no text and is 20.8 high

#### Scenario: Undo of a width resize gives back the width and the height
- **WHEN** the user drags the right handle of a free text that holds a short sentence on one line so that its text wraps, releases, and presses undo once
- **THEN** the free text is 200 wide and 20.8 high

#### Scenario: Undo of a height drag gives back the auto mode
- **WHEN** the user drags the bottom handle of a free text to fit its font, releases, and presses undo once
- **THEN** the free text is 200 by 20.8, its font size is 16, and a text typed afterwards wraps and grows its height again

#### Scenario: Redo gives back the fitted box
- **WHEN** the user fits a free text by dragging its bottom handle, undoes, and redoes
- **THEN** the free text has the size, the font size and the fit mode it had after the drag

### Requirement: Selecting one free text shows its text toolbar

The system SHALL show the text toolbar of `post-it` when exactly one free text is selected, no gesture is running (no drag, no resize, no rotation, no rectangle and no lasso) and its text is not open for editing, with the same placement, the same hiding rules, the same keyboard support and the same two sub-menus, and SHALL carry `data-testid="post-it-toolbar"` with the same component. Each of the two sub-menus SHALL open in the secondary palette of "Every sub-menu of a toolbar opens in a secondary palette" in `shape-toolbar`, so that opening one SHALL NOT change the size or the place of the toolbar. For a free text that carries an angle (see `rotation`), the toolbar SHALL be placed above the axis-aligned bounding box of its turned outline, or below it when there is no room, at the same distance, and SHALL follow that box when the shape turns, after a move and after a resize. It SHALL NOT be shown with no selection, with several shapes selected, for another kind, or while the text of the free text is open for editing, when the toolbar of the open text takes over (see `rich-text`).

#### Scenario: The free text toolbar appears on selection
- **WHEN** the user clicks a free text that is not open for editing
- **THEN** a toolbar is shown above it, holding the font button then the text color button, and the free text is the only selected shape

#### Scenario: The free text toolbar keeps its size when a palette opens
- **WHEN** a free text is selected, the user notes the box of its toolbar, and presses the text color button
- **THEN** the text color palette is shown above the toolbar, and the toolbar has the same box as before

#### Scenario: The free text toolbar hides while the text is open
- **WHEN** the user double clicks a selected free text so that its text is open for editing
- **THEN** no text toolbar of the free text is shown, the toolbar of the open text is shown, and the text toolbar is back after the user leaves the edit mode

#### Scenario: The free text toolbar hides while the free text is dragged
- **WHEN** the user presses a selected free text and drags it
- **THEN** no text toolbar is shown during the drag, and it is shown again above the free text after the release

#### Scenario: The free text toolbar is not shown for another kind
- **WHEN** the user selects a Crew bar
- **THEN** no free text toolbar is shown

#### Scenario: The free text toolbar follows the camera
- **WHEN** a free text is selected and the user pans the camera
- **THEN** the toolbar stays above the free text

#### Scenario: A press on the free text toolbar keeps the selection
- **WHEN** a free text is selected and the user presses the font button
- **THEN** the free text is still the only selected shape and the font palette is open

#### Scenario: The toolbar of a turned free text stays above its turned box
- **WHEN** a free text carries the angle 30 and the user selects it
- **THEN** the bottom edge of the text toolbar is at least 12 screen pixels above the top edge of the axis-aligned bounding box of its turned outline, and the whole toolbar is inside the board

### Requirement: The free text follows its font and its text color

The system SHALL draw the text of a free text in the font of the shape and in its text color, Automatic being `#1f1f1f`, and SHALL fit a fitted free text again when its font changes, so that its text stays inside its box (see `text-style`). The color SHALL apply to the whole text, and a link SHALL keep its own color and underline.

#### Scenario: A free text is drawn in its font
- **WHEN** the user types "Plan" in a free text and gives it the font Lora
- **THEN** the text is drawn in Lora

#### Scenario: A fitted free text is fitted again when its font changes
- **WHEN** a free text in the fit mode holds a long text and the user gives it the font Caveat
- **THEN** the text lies inside the box and its drawn font size is at least 8

### Requirement: A free text can be created by pasting a text

The system SHALL create a free Text when the user pastes a text that this application did not copy (see "Pasting what this application did not copy" in `clipboard`, which states the source, the paragraphs, the limit of 10 000 characters, the place and the priorities). The free Text SHALL be a free text like the one the Text tile creates (see "A free text is a contained shape with no fill and no outline"): **200 document units wide** in the auto mode, paragraphs aligned left, drawn in `#1f1f1f`, with no fill, no outline, no text color and no font of its own. Its **height SHALL be the height of the wrapped text** at that width, as it is drawn with its formatting, one line (20.8 units) at least, as the auto mode states (see "In the auto mode the text wraps and the height follows it"), so that no line of the pasted text is cut and no empty band is left. Its text SHALL be the pasted text converted as `clipboard` states ("A pasted HTML keeps the formatting the text format can hold" and "A pasted Markdown text is read as formatting"): it SHALL hold the bold, italic, underline, strikethrough, links and bullet items that the conversion gives, and no heading and no alignment; every other character SHALL be kept as typed, a character that the text format reads as format (`#`, `-` at the start of a line, `*`, `+`, `~`, `[`, `` ` ``, `\`, `:`) being written after a backslash in the document so that it is drawn and read back as the character it is (see `rich-text`). A plain text that is not read as Markdown SHALL give lines with no heading, no bullet, no mark, no link and no alignment. The free Text SHALL be contained by the topmost container whose outline holds its center, or by none, and drawn in front of every other kind, as a free text created by a click is (see `shape-lifecycle`). It SHALL be selected, the tool SHALL be left as it was, and it SHALL NOT be open for editing: a double click, or Enter, opens it as for any free text. A free Text left by the paste SHALL be kept, and one undo step SHALL remove it (see `undo-redo`).

#### Scenario: A pasted free Text is 200 wide and as high as its text
- **WHEN** the user pastes a text of three short lines
- **THEN** the free Text is 200 wide and 62.4 units high, three lines of 20.8, and every line lies inside the box

#### Scenario: A pasted long paragraph wraps at 200
- **WHEN** the user pastes one paragraph of forty words
- **THEN** the free Text is 200 wide, no word is cut in the middle, the text is drawn on several lines and the height of the free Text holds them all

#### Scenario: A pasted text is left aligned and dark grey
- **WHEN** the user pastes the text "Plan"
- **THEN** the drawn line starts at the left edge of the box, its color is `#1f1f1f`, and the free Text has no fill, no outline, no text color and no font of its own

#### Scenario: A pasted formatted text is drawn with its formatting
- **WHEN** the user pastes the plain text made of the lines `# Plan`, `- **Un**` and `- [Deux](https://unfix.com)`
- **THEN** the free Text draws "Plan" in bold on a plain line, then two bullets, "Un" in bold and "Deux" as a link, every line lies inside the box, and the height of the free Text holds the three lines with no empty band

#### Scenario: A pasted free Text is not open for editing
- **WHEN** the user pastes the text "Plan"
- **THEN** the free Text is selected, no text edit session is open, and the keyboard focus is not in a text

#### Scenario: A pasted free Text opens for editing on a double click
- **WHEN** the user pastes the text "Plan" and double clicks the free Text
- **THEN** a text edit session opens on it with the text "Plan"

#### Scenario: A pasted free Text is in front of the other kinds
- **WHEN** a document holds a Post-it and the user pastes a text with the pointer over it
- **THEN** the free Text is after the Post-it in the paint order, and a click on the overlapping part selects the free Text

#### Scenario: A pasted free Text follows the Turf under its center
- **WHEN** the user pastes a text with the pointer over a Turf, then drags the Turf 100 pixels to the right
- **THEN** the free Text has the Turf as its parent and has moved 100 document units with it

#### Scenario: A pasted free Text outside every container has no parent
- **WHEN** the user pastes a text on an empty board
- **THEN** the free Text has no parent

### Requirement: An imposed text size replaces the size of both modes of a free text

The system SHALL draw the text of a free text that holds an imposed text size (see "An imposed text size is fixed and never fitted" in `text-style`) at that size, with the line height of 1.3, in both of its modes, and SHALL keep the rules of each mode with that size in place of its own. In the **auto mode** the size SHALL replace the fixed 16: the text wraps at the stored width, and the height stored in the document SHALL equal the height of the wrapped text at that size, from one line at that size up, growing and shrinking with the text, the width and the size. In the **fit mode** the size SHALL replace the fitted size: the box stays as the user dragged it, and when the text does not fit in it at that size its height SHALL grow down to hold it, the top edge staying where it is, and SHALL never shrink back when the text is erased or a smaller size is chosen. Choosing or removing a size SHALL NOT change the layout mode of the free text. The change of height that a choice of size gives SHALL belong to the undo step of that choice. Removing the size with Auto SHALL give the mode back its own size, 16 in the auto mode, the fit in the fit mode.

#### Scenario: An auto free text at an imposed size follows its text
- **WHEN** the user types "Plan" in a free text 200 wide and gives it the size 30
- **THEN** "Plan" is drawn at 30, the free text is still in the auto mode, and its height is 39 units, one line of 30 with a line height of 1.3

#### Scenario: An auto free text grows and shrinks with its imposed size
- **WHEN** a free text 200 wide holds a sentence of ten words on one line, the user gives it the size 40, then the size 10
- **THEN** the sentence wraps on several lines and the free text is taller after the first choice, and the height is one line of 10, 13 units, after the second

#### Scenario: A fitted free text grows when its imposed size does not fit
- **WHEN** a free text in the fit mode 200 by 60 holds a sentence of twenty words and the user gives it the size 30
- **THEN** the text is drawn at 30, the free text is taller than 60 and holds the whole text, its top edge has not moved, and it is still in the fit mode

#### Scenario: A fitted free text does not shrink with a smaller size
- **WHEN** a free text in the fit mode has grown to hold its text at the size 30 and the user gives it the size 10
- **THEN** the text is drawn at 10 and the height of the free text is the same as before

#### Scenario: Auto gives an auto free text its 16 back
- **WHEN** a free text in the auto mode holding "Plan" has the size 30 and the user presses Auto
- **THEN** "Plan" is drawn at 16 and the height of the free text is 20.8 units

### Requirement: The free text toolbar holds the text size control

The system SHALL hold, in the text toolbar of a free text, the text size control of `text-style` right after the text color button (see "The Post-it toolbar holds the text size control" in `post-it`); its placeholder SHALL be 16 for a free text in the auto mode that holds no size, and the fitted size for one in the fit mode.

#### Scenario: The free text toolbar holds the size control
- **WHEN** the user clicks a free text holding "Plan" that is not open for editing
- **THEN** its toolbar holds the font button, the text color button and the text size control, in that order, and the field is empty with the placeholder 16
