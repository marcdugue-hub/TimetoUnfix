## MODIFIED Requirements

### Requirement: A formatting toolbar while editing

The system SHALL show a formatting toolbar for as long as a post-it is open for editing, whether the caret is collapsed or some text is selected. The toolbar SHALL be anchored to the open post-it, centered above its top edge, or below its bottom edge when there is no room above, SHALL stay inside the visible board, SHALL follow the post-it when the camera moves, and SHALL keep a constant size on the screen whatever the zoom. It SHALL offer the Font and the Text color sub-menus of `text-style` and the text size control of "The text size is chosen with minus, a field, plus and Auto" in `text-style`, in this order and before the marks, then bold, italic, underline, strikethrough, heading 1, 2 and 3, bullet list, link, and align left, center and right; each mark, heading, bullet, link and alignment button that has a shortcut SHALL have the same effect as its shortcut, the strikethrough button, which has none, SHALL have the effect that "Strikethrough" gives it, and every button SHALL have a tooltip in the language of the interface. The two sub-menus SHALL open in the secondary palette of "Every sub-menu of a toolbar opens in a secondary palette" in `shape-toolbar`, above the toolbar and below it when there is no room above, so that opening one SHALL NOT change the size or the place of the toolbar. With a selection a button SHALL act on the selection; with a collapsed caret a mark button SHALL apply to the next characters typed, and a heading, bullet or alignment button SHALL apply to the paragraph of the caret. The link button SHALL be disabled while no text is selected. A button SHALL show that it is pressed when the whole selection, or the caret, has that format. Pressing a button SHALL NOT close the edit mode and SHALL NOT change the text or the selection. Choosing a font, a text color or a text size SHALL give it to the shape at once and SHALL show it in the open editor without closing the edit mode, without changing the text, the selection or the caret; the keys typed in the size field SHALL go to the field and not to the text, and after Enter or Escape in the field the text SHALL still be open, with its selection or its caret. The toolbar SHALL disappear when the edit mode closes.

#### Scenario: The toolbar is shown as soon as the post-it opens
- **WHEN** the user opens a post-it holding "Alpha", with the caret at the end and nothing selected
- **THEN** the toolbar is shown above the post-it

#### Scenario: The toolbar stays while the selection changes
- **WHEN** the user selects the word "Alpha" of an open post-it, then puts the caret in the text with no selection
- **THEN** the toolbar is shown both times

#### Scenario: A toolbar button formats the selection
- **WHEN** the user selects "Alpha" and presses the bold button of the toolbar
- **THEN** the text in the document, after leaving the edit mode, is `**Alpha**`, and the post-it stayed open until the user left it

#### Scenario: A mark button with a collapsed caret formats what is typed next
- **WHEN** the user opens an empty post-it, presses the bold button of the toolbar, types "ab", and leaves the edit mode
- **THEN** the text in the document is `**ab**`

#### Scenario: A block button with a collapsed caret formats the paragraph
- **WHEN** the user types "Titre" in an open post-it, with no selection, presses the heading 2 button and then the center button, and leaves the edit mode
- **THEN** the text in the document is `::center:: ## Titre`

#### Scenario: A button shows the format at the caret and of the selection
- **WHEN** the text is `**Alpha** beta`, and the user puts the caret inside "Alpha", then selects "Alpha", then selects "beta"
- **THEN** the bold button is pressed with the caret in "Alpha", pressed with "Alpha" selected, and not pressed with "beta" selected

#### Scenario: The link button needs selected text
- **WHEN** the user opens a post-it with a collapsed caret, then selects a word
- **THEN** the link button is disabled with the collapsed caret and enabled with the word selected

#### Scenario: The strikethrough button follows the underline button
- **WHEN** the user opens a post-it for editing
- **THEN** the toolbar holds the bold, italic, underline and strikethrough buttons in that order, and the heading 1 button comes after the strikethrough button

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
- **WHEN** the user opens a post-it for editing, notes the box of the toolbar, and presses the font button
- **THEN** the font palette is shown above the toolbar, the toolbar has the same box as before, and the post-it is still open

#### Scenario: Escape closes the palette and keeps the text open
- **WHEN** the user opens a post-it for editing, opens the text color palette, and presses Escape
- **THEN** the palette is closed, the post-it is still open for editing, and the text is unchanged

#### Scenario: A font chosen while editing shows at once
- **WHEN** the user types "Plan" in an open post-it, presses the font button and chooses Caveat
- **THEN** the text in the editor is drawn in Caveat, the palette is closed, the post-it is still open and its text is still "Plan"

#### Scenario: A text color chosen while editing shows at once
- **WHEN** the user types "Plan" in an open post-it, presses the text color button and presses the Violet swatch
- **THEN** the text in the editor is drawn `#6c3faf`, the palette is closed, the post-it is still open and its text is still "Plan"

#### Scenario: A style choice keeps the selection
- **WHEN** the user selects "Plan" in an open post-it and chooses the font Lora
- **THEN** "Plan" is still selected, the toolbar is still shown and the drawn text is in Lora

#### Scenario: The text toolbar holds the size control after the text color
- **WHEN** the user opens a post-it for editing
- **THEN** the toolbar holds the font button, the text color button and the text size control, in that order, before the buttons of the marks

#### Scenario: Enter in the size field keeps the text open
- **WHEN** the user selects "Plan" in an open post-it, types 30 in the size field of the toolbar and presses Enter
- **THEN** the text in the editor is drawn at 30, the post-it is still open, "Plan" is still selected and its text is still "Plan"

#### Scenario: Escape in the size field keeps the text open
- **WHEN** the user types "Plan" in an open post-it, types 30 in the size field of the toolbar and presses Escape
- **THEN** the size of the post-it is unchanged, the post-it is still open and its text is still "Plan"

### Requirement: The label of a connector has a short formatting toolbar

The system SHALL apply the rules of this capability to the label of a connector (see "A double click on a connector opens its label" in `connectors`) as to the text of a free text: the same stored format, the same editor overlay, the same keys, the same Enter and Escape behavior, the same shortcuts and the same undo of the typing inside the session, a typed paragraph taking the centred alignment of the kind. The formatting toolbar of an open label SHALL be the **short toolbar**: it SHALL hold, in this order, the Text color sub-menu of `text-style` (the Automatic swatch and the fifteen swatches of the shared palette, Automatic drawing `#000000`, the color of the kind), then the text size control of `text-style` (its placeholder 14, the size of the kind, when the connector holds no size), then bold, italic and underline, then align left, center and right, with the same test ids, the same names, the same tooltips and the same effects as in the toolbar of the other texts; it SHALL hold no font sub-menu, no heading button, no bullet list button, no link button and no vertical alignment group. The toolbar SHALL be anchored to the field of the open label as the toolbar of every text is anchored to its shape, above it or below it inside the board, SHALL keep a constant size on the screen at every zoom, and SHALL disappear when the edit mode closes. Which toolbar a text gets SHALL be read from the definition of its kind (see `shape-definitions`), never from the key of the kind. The text of a label is content and SHALL NOT be translated (see `i18n`).

#### Scenario: The label toolbar holds the short set of controls
- **WHEN** the user double clicks the line of a connector to open its label
- **THEN** the formatting toolbar is shown with the text color button, the text size control, the bold, italic and underline buttons and the align left, center and right buttons, in that order, and holds no font button, no heading 1, 2 or 3 button, no bullet list button, no link button and no vertical alignment group

#### Scenario: The bold button formats the label
- **WHEN** the user opens the label of a connector, types "Yes", selects it, presses the bold button of the toolbar and presses Escape
- **THEN** the text of the connector in the document is `::center:: **Yes**`, and "Yes" is drawn in bold on the line

#### Scenario: The italic and underline shortcuts work in the label
- **WHEN** the user opens the label of a connector, types "Yes", selects it, presses the italic shortcut and the underline shortcut, and presses Escape
- **THEN** the text of the connector in the document is `::center:: ++*Yes*++`

#### Scenario: The alignment buttons align the paragraphs of the label
- **WHEN** the user opens the label of a connector, types "Yes", presses Enter, types "No", selects both paragraphs, presses the align left button and presses Escape
- **THEN** the text of the connector in the document is the two lines `Yes` and `No`, drawn aligned left in the field

#### Scenario: A text color is given to the label
- **WHEN** the user opens the label of a connector, types "Yes", presses the text color button and presses the Red swatch
- **THEN** the text in the editor is drawn `#bf3a39`, the label is still open, and after Escape the document holds the text color `#bf3a39` for the connector and the line keeps its own color

#### Scenario: Automatic gives the label its default color
- **WHEN** a connector carries the label "Yes" in Red, the user opens it, presses the text color button and presses Automatic
- **THEN** the label is drawn `#000000` and, after Escape, the document holds no text color for the connector

#### Scenario: The label toolbar is anchored to the label
- **WHEN** the user opens the label of a connector at 100 % and then at 200 %
- **THEN** the toolbar is shown above the field of the label, inside the board, with the same size on the screen both times

#### Scenario: A size is given to the label
- **WHEN** the user opens the label of a connector, types "Yes", types 20 in the size field of the toolbar, presses Enter and then Escape
- **THEN** the document holds the size 20 for the connector and "Yes" is drawn at 20 on the line
