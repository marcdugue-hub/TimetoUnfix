## ADDED Requirements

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

## MODIFIED Requirements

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
