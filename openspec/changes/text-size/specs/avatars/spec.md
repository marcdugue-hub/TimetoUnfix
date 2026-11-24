## MODIFIED Requirements

### Requirement: Selecting one avatar shows its toolbar

The system SHALL show the avatar toolbar when exactly one avatar is selected, no gesture is running and its name is not open for editing: above the avatar, or below it when there is no room above, kept inside the board, in screen pixels so that its size does not follow the zoom, and following the avatar when the camera moves. It SHALL hold six buttons and one control, in this order: the four icon buttons Face, Role, Name and Delete, then a divider, the Font and the Text color sub-menus of `text-style` and the text size control of "The text size is chosen with minus, a field, plus and Auto" in `text-style`; each of the four icon buttons SHALL have an accessible name and a tooltip in the language of the interface and no visible word, and the two sub-menus SHALL be those of the shape toolbars. The face grid SHALL open in the secondary palette of "Every sub-menu of a toolbar opens in a secondary palette" in `shape-toolbar`, so that opening it SHALL NOT change the size or the place of the toolbar. It SHALL hold, after them and with a divider, the reset button of `text-box` when the avatar carries a text box, and SHALL NOT show that button otherwise. It SHALL NOT be shown with no selection, with several shapes selected, or when the only selected shape is another kind. A press on one of its buttons SHALL NOT change the selection, and SHALL NOT start a drag or a click on the board. The toolbar SHALL be reachable and operable with the keyboard (Tab, then Enter or Space).

#### Scenario: The toolbar appears on selection
- **WHEN** the user clicks an avatar
- **THEN** a toolbar with the buttons Face, Role, Name and Delete, then the font and the text color sub-menus and the text size control, is shown above the avatar

#### Scenario: The face grid opens in a palette
- **WHEN** an avatar is selected, the user notes the box of its toolbar, and presses the Face button
- **THEN** the face palette is shown above the avatar toolbar, and the toolbar has the same box as before

#### Scenario: The toolbar goes under the avatar when there is no room
- **WHEN** an avatar lies at the top edge of the board and the user selects it
- **THEN** the toolbar is shown below the avatar, inside the board

#### Scenario: The toolbar has no visible text
- **WHEN** the avatar toolbar is shown
- **THEN** each of its buttons has an accessible name and no button contains visible text

#### Scenario: The toolbar holds the font and the text color
- **WHEN** an avatar is selected and the user presses the font button of its toolbar, then the text color button
- **THEN** the font palette is open, then the text color palette is open

#### Scenario: The toolbar holds the text size control
- **WHEN** an avatar named "Alice" is selected
- **THEN** its toolbar holds the text size control right after the text color button, its field is empty and its placeholder is 8

#### Scenario: The toolbar is not shown for another kind
- **WHEN** the user selects a Crew bar
- **THEN** no avatar toolbar is shown

#### Scenario: The toolbar is not shown for two shapes
- **WHEN** the user selects an avatar and a Crew bar together
- **THEN** no avatar toolbar is shown

#### Scenario: The toolbar hides while the avatar is dragged
- **WHEN** the user presses an avatar and drags it
- **THEN** no avatar toolbar is shown during the drag, and it is shown again above the avatar after the drop

#### Scenario: The toolbar follows the camera
- **WHEN** an avatar is selected and the user pans the camera
- **THEN** the toolbar stays above the avatar

#### Scenario: A press on the toolbar keeps the selection
- **WHEN** an avatar is selected and the user presses the Role button
- **THEN** the avatar is still the only selected shape

#### Scenario: The toolbar works with the keyboard
- **WHEN** an avatar is selected and the user presses Tab until the Role button has the focus, then presses Enter
- **THEN** the role of the avatar changes

### Requirement: An avatar has an optional name under its disc

The system SHALL let the user write a name for an avatar, as plain text on one line, shown under the disc, centered (P5). An avatar SHALL have no name until the user first writes one: an avatar never named holds no text and draws nothing under its disc. The name field SHALL open when the user presses the Name button, when the user double clicks the avatar or its name, and when the user presses Enter while the avatar is the only selected shape. While it is open, the field SHALL be under the disc where the name is shown, the caret at the end of the name, no avatar toolbar SHALL be shown, and the text toolbar SHALL be shown with only the Font and the Text color sub-menus and the text size control of `text-style` — no bold, italic, heading, bullet, link or alignment button, since the name is plain text — and the keyboard and the pointer belong to the field as for any text (see `post-it`). Enter SHALL leave the edit mode and keep the name (the name has one line: a line feed typed or pasted SHALL become a space). Escape, or a press outside, SHALL leave it and keep the name, as for any text (see `post-it`). A name left empty, or emptied, SHALL leave the avatar with no text and nothing drawn under it. The name SHALL be kept as written, with no format: characters such as `*`, `#` or `[` typed in it SHALL be shown as typed. The name SHALL be drawn at a size of 8 document units, or at the imposed text size of the avatar when it holds one (see `text-style`), in black — unless the shape holds a text color, which replaces it for the whole name, Automatic being that black (see `text-style`) — in the font of the shape, cut at the edge of its text box when it does not fit — or, at an imposed size, drawn beyond both sides of its box, visible and never cut (see "The name of an avatar has a text box under its disc" in `text-box`); the size of the avatar SHALL NOT change with its name. The **text box** of the avatar (see `text-box`) is the tight box of its name: it hugs the letters of the name, is one line high, is centred under the disc, and is never wider than the field of 96 document units of its kind, which bounds it (see "A shape without a text box hugs its text" in `text-box`). The user may select the box on the name, move it inside the rectangle that holds the disc and the field, widen or narrow it, and press the reset button to give the tight box back, and the name SHALL be drawn in the box, cut at its edge; an avatar with no text box SHALL keep the tight box of its name. While the name exists, the box of its letters is clickable (see "An avatar is drawn as a smiley on a disc"): a press on it SHALL select the avatar, a drag from it SHALL move the avatar, and a double click on it SHALL open the field; once the name is emptied, nothing under the disc is clickable. Leaving the edit mode with a name equal to the one the avatar had SHALL add no undo step.

#### Scenario: The Name button opens the field
- **WHEN** the user selects an avatar and presses the Name button
- **THEN** the name field is open under the avatar, with the caret in it, and the avatar toolbar is hidden

#### Scenario: A double click opens the field
- **WHEN** the user double clicks an avatar
- **THEN** the name field is open and the avatar is the only selected shape

#### Scenario: A double click on the name opens the field
- **WHEN** an avatar has the name "Alice" and the user double clicks on the name
- **THEN** the name field is open with "Alice" in it and the avatar is the only selected shape

#### Scenario: Enter opens the field of the selected avatar
- **WHEN** an avatar is the only selected shape and the user presses Enter
- **THEN** the name field is open

#### Scenario: An avatar never named draws nothing under it
- **WHEN** the user creates an avatar and does not write a name
- **THEN** the avatar has no text and nothing is drawn under its disc

#### Scenario: Opening and leaving the field does not create a name
- **WHEN** the user presses the Name button and then presses Escape with nothing typed
- **THEN** the avatar still has no text, nothing is drawn under its disc and no undo step was added

#### Scenario: A written name is drawn under the disc
- **WHEN** the user presses the Name button, types "Alice" and presses Enter
- **THEN** "Alice" is drawn centered under the disc at font size 8, the avatar holds the text "Alice" and it is still selected with its toolbar shown

#### Scenario: A name read from a file is drawn at 8
- **WHEN** a document written before this change holds a 40 by 40 avatar with the name "Alice" and the user opens it
- **THEN** "Alice" is drawn under the disc at font size 8 and the avatar is still 40 by 40

#### Scenario: Enter ends the name
- **WHEN** the user types "Alice" in the field and presses Enter
- **THEN** the field is closed and the name has one line

#### Scenario: A pasted line break becomes a space
- **WHEN** the user pastes the two lines "Alice" and "Martin" in the field and presses Enter
- **THEN** the name is "Alice Martin"

#### Scenario: Escape keeps the name
- **WHEN** the user types "Alice" in the field and presses Escape
- **THEN** the field is closed, the avatar holds the text "Alice" and it is still the only selected shape

#### Scenario: A click on the canvas keeps the name
- **WHEN** the user types "Alice" in the field and clicks the empty canvas
- **THEN** the field is closed, the avatar holds the text "Alice" and nothing is selected

#### Scenario: Emptying the name removes it
- **WHEN** an avatar has the name "Alice", the user opens the field, deletes all the text and presses Enter
- **THEN** the avatar holds no text and nothing is drawn under its disc

#### Scenario: Characters of the format stay as typed
- **WHEN** the user types `*a* # [b](c)` as the name and presses Enter
- **THEN** the name shows exactly `*a* # [b](c)` with no formatting, and the same after the document is saved and opened

#### Scenario: No formatting toolbar for a name
- **WHEN** the name field is open
- **THEN** the toolbar of the open text is shown with only the font and the text color buttons and the text size control, with no bold, italic, heading, bullet, link or alignment button, and the formatting shortcuts do not change the name

#### Scenario: The name takes the font of the shape
- **WHEN** an avatar has the name "Alice" and the user gives it the font Caveat
- **THEN** "Alice" is drawn in Caveat under the disc

#### Scenario: The name takes the text color of the shape
- **WHEN** an avatar has the name "Alice" and the user gives it the text color Violet
- **THEN** "Alice" is drawn `#6c3faf`

#### Scenario: Automatic keeps the name black
- **WHEN** an avatar whose name is drawn Violet is selected and the user presses the Automatic swatch
- **THEN** "Alice" is drawn black again

#### Scenario: The clickable box follows the font
- **WHEN** an avatar has the name "Alice", the user gives it the font Caveat, and then clicks on the name under the disc
- **THEN** the avatar is the only selected shape

#### Scenario: A long name in a wider font is still cut
- **WHEN** an avatar with a name of 80 letters is given the font Caveat
- **THEN** the name is drawn on one line, cut at the edge of its field, and the avatar keeps its size

#### Scenario: A long name is cut, not wrapped
- **WHEN** an avatar has a name of 80 letters
- **THEN** the name is drawn on one line, cut at the edge of its field, and the avatar keeps its size

#### Scenario: An avatar name at 12 is drawn at 12 under the avatar
- **WHEN** an avatar is named "Alice" and the user types 12 in the size field of its toolbar and presses Enter
- **THEN** "Alice" is drawn at 12 on one line, centred under the disc, the avatar holds the size 12 and keeps its size, and a press on the name selects the avatar

#### Scenario: A long name at an imposed size is drawn whole beyond its field
- **WHEN** an avatar has a name of 30 letters and the user gives it the size 14
- **THEN** the name is drawn at 14 on one line, centred under the disc, its letters beyond the field of 96 units are drawn and visible, and the avatar keeps its size

#### Scenario: The name moves with the avatar
- **WHEN** an avatar has the name "Alice" and the user drags it
- **THEN** the name stays centered under the disc during the drag and after the drop

#### Scenario: A drag from the name moves the avatar
- **WHEN** an avatar has the name "Alice" and the user presses on the name and drags 60 pixels to the right
- **THEN** the avatar and its name have moved 60 pixels to the right together, and the avatar is 40 by 40

#### Scenario: An emptied name is no longer clickable
- **WHEN** an avatar had the name "Alice", the user emptied it, and clicks the empty canvas just under the disc
- **THEN** the avatar is not selected

#### Scenario: Leaving with the same name adds no step
- **WHEN** the user creates an avatar, writes the name "Alice", opens the field again, leaves it with Escape with no change, and presses undo once
- **THEN** the avatar holds no text: the undo reverted the writing of the name, not a second step
