## MODIFIED Requirements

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
