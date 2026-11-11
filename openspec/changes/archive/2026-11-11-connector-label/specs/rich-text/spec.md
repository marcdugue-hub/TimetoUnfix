## ADDED Requirements

### Requirement: The label of a connector has a short formatting toolbar

The system SHALL apply the rules of this capability to the label of a connector (see "A double click on a connector opens its label" in `connectors`) as to the text of a free text: the same stored format, the same editor overlay, the same keys, the same Enter and Escape behavior, the same shortcuts and the same undo of the typing inside the session, a typed paragraph taking the centred alignment of the kind. The formatting toolbar of an open label SHALL be the **short toolbar**: it SHALL hold, in this order, the Text color sub-menu of `text-style` (the Automatic swatch and the fifteen swatches of the shared palette, Automatic drawing `#000000`, the color of the kind), then bold, italic and underline, then align left, center and right, with the same test ids, the same names, the same tooltips and the same effects as in the toolbar of the other texts; it SHALL hold no font sub-menu, no heading button, no bullet list button, no link button and no vertical alignment group. The toolbar SHALL be anchored to the field of the open label as the toolbar of every text is anchored to its shape, above it or below it inside the board, SHALL keep a constant size on the screen at every zoom, and SHALL disappear when the edit mode closes. Which toolbar a text gets SHALL be read from the definition of its kind (see `shape-definitions`), never from the key of the kind. The text of a label is content and SHALL NOT be translated (see `i18n`).

#### Scenario: The label toolbar holds the short set of controls
- **WHEN** the user double clicks the line of a connector to open its label
- **THEN** the formatting toolbar is shown with the text color button, the bold, italic and underline buttons and the align left, center and right buttons, in that order, and holds no font button, no heading 1, 2 or 3 button, no bullet list button, no link button and no vertical alignment group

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
