# Spec Delta

## MODIFIED Requirements

### Requirement: A formatting toolbar while editing

The system SHALL show a formatting toolbar for as long as a post-it is open for editing, whether the
caret is collapsed or some text is selected. The toolbar SHALL be anchored to the open post-it,
centered above its top edge, or below its bottom edge when there is no room above, SHALL stay inside
the visible board, SHALL follow the post-it when the camera moves, and SHALL keep a constant size on
the screen whatever the zoom. It SHALL offer the Font and the Text color sub-menus of `text-style`,
in this order and before the marks, then bold, italic, underline, heading 1, 2 and 3, bullet list,
link, and align left, center and right; each mark, heading, bullet, link and alignment button SHALL
have the same effect as its shortcut, and every button SHALL have a tooltip in the language of the
interface. The two sub-menus SHALL open in the secondary palette of "Every sub-menu of a toolbar
opens in a secondary palette" in `shape-toolbar`, above the toolbar and below it when there is no
room above, so that opening one SHALL NOT change the size or the place of the toolbar. With a
selection a button SHALL act on the selection; with a collapsed caret a mark button SHALL apply to
the next characters typed, and a heading, bullet or alignment button SHALL apply to the paragraph of
the caret. The link button SHALL be disabled while no text is selected. A button SHALL show that it
is pressed when the whole selection, or the caret, has that format. Pressing a button SHALL NOT close
the edit mode and SHALL NOT change the text or the selection. Choosing a font or a text color SHALL
give it to the shape at once and SHALL show it in the open editor without closing the edit mode,
without changing the text, the selection or the caret. The toolbar SHALL disappear when the edit mode
closes.

#### Scenario: The toolbar is shown as soon as the post-it opens

- **WHEN** the user opens a post-it holding "Alpha", with the caret at the end and nothing selected
- **THEN** the toolbar is shown above the post-it

#### Scenario: The toolbar stays while the selection changes

- **WHEN** the user selects the word "Alpha" of an open post-it, then puts the caret in the text with
  no selection
- **THEN** the toolbar is shown both times

#### Scenario: A toolbar button formats the selection

- **WHEN** the user selects "Alpha" and presses the bold button of the toolbar
- **THEN** the text in the document, after leaving the edit mode, is `**Alpha**`, and the post-it
  stayed open until the user left it

#### Scenario: A mark button with a collapsed caret formats what is typed next

- **WHEN** the user opens an empty post-it, presses the bold button of the toolbar, types "ab", and
  leaves the edit mode
- **THEN** the text in the document is `**ab**`

#### Scenario: A block button with a collapsed caret formats the paragraph

- **WHEN** the user types "Titre" in an open post-it, with no selection, presses the heading 2 button
  and then the center button, and leaves the edit mode
- **THEN** the text in the document is `::center:: ## Titre`

#### Scenario: A button shows the format at the caret and of the selection

- **WHEN** the text is `**Alpha** beta`, and the user puts the caret inside "Alpha", then selects
  "Alpha", then selects "beta"
- **THEN** the bold button is pressed with the caret in "Alpha", pressed with "Alpha" selected, and
  not pressed with "beta" selected

#### Scenario: The link button needs selected text

- **WHEN** the user opens a post-it with a collapsed caret, then selects a word
- **THEN** the link button is disabled with the collapsed caret and enabled with the word selected

#### Scenario: The toolbar has the same size at every zoom

- **WHEN** the user opens a post-it at 100 % and at 200 %
- **THEN** the toolbar has the same size on the screen both times and is inside the board

#### Scenario: The toolbar stays inside the board

- **WHEN** the user opens a post-it whose top edge is at the top of the visible board
- **THEN** the toolbar is shown below the post-it, inside the board

#### Scenario: The toolbar follows the post-it

- **WHEN** a post-it is open and the user scrolls the canvas
- **THEN** the toolbar stays anchored to the post-it

#### Scenario: The toolbar closes with the edit mode

- **WHEN** the user presses Escape in an open post-it
- **THEN** the toolbar is gone

#### Scenario: The text toolbar holds the font and the text color

- **WHEN** the user opens a post-it for editing
- **THEN** the toolbar holds a font button and a text color button before the buttons of the marks

#### Scenario: The formatting toolbar keeps its size when a palette opens

- **WHEN** the user opens a post-it for editing, notes the box of the toolbar, and presses the font
  button
- **THEN** the font palette is shown above the toolbar, the toolbar has the same box as before, and
  the post-it is still open

#### Scenario: Escape closes the palette and keeps the text open

- **WHEN** the user opens a post-it for editing, opens the text color palette, and presses Escape
- **THEN** the palette is closed, the post-it is still open for editing, and the text is unchanged

#### Scenario: A font chosen while editing shows at once

- **WHEN** the user types "Plan" in an open post-it, presses the font button and chooses Caveat
- **THEN** the text in the editor is drawn in Caveat, the palette is closed, the post-it is still
  open and its text is still "Plan"

#### Scenario: A text color chosen while editing shows at once

- **WHEN** the user types "Plan" in an open post-it, presses the text color button and presses the
  Plum swatch
- **THEN** the text in the editor is drawn `#7a487c`, the palette is closed, the post-it is still
  open and its text is still "Plan"

#### Scenario: A style choice keeps the selection

- **WHEN** the user selects "Plan" in an open post-it and chooses the font Lora
- **THEN** "Plan" is still selected, the toolbar is still shown and the drawn text is in Lora
