# Spec Delta

## ADDED Requirements

### Requirement: Selecting one free text shows its text toolbar

The system SHALL show the text toolbar of `post-it` when exactly one free text is selected, no gesture is running and its text is not open for editing, with the same placement, the same hiding rules, the same keyboard support and the same two sub-menus, and SHALL carry `data-testid="post-it-toolbar"` with the same component. It SHALL NOT be shown with no selection, with several shapes selected, for another kind, or while the text of the free text is open for editing, when the toolbar of the open text takes over (see `rich-text`).

#### Scenario: The free text toolbar appears on selection
- **WHEN** the user clicks a free text that is not open for editing
- **THEN** a toolbar is shown above it, holding the font button then the text color button, and the free text is the only selected shape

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
- **THEN** the free text is still the only selected shape and the list of fonts is open

### Requirement: The free text follows its font and its text color

The system SHALL draw the text of a free text in the font of the shape and in its text color, Automatic being `#1f1f1f`, and SHALL fit a fitted free text again when its font changes, so that its text stays inside its box (see `text-style`). The color SHALL apply to the whole text, and a link SHALL keep its own color and underline.

#### Scenario: A free text is drawn in its font
- **WHEN** the user types "Plan" in a free text and gives it the font Lora
- **THEN** the text is drawn in Lora

#### Scenario: A fitted free text is fitted again when its font changes
- **WHEN** a free text in the fit mode holds a long text and the user gives it the font Caveat
- **THEN** the text lies inside the box and its drawn font size is at least 8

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
- **WHEN** the user types "Plan" in a free text, presses the text color button of its toolbar and presses the Plum swatch
- **THEN** the whole text is drawn `#7a487c`

#### Scenario: Automatic gives the dark grey back
- **WHEN** a free text whose text color is Plum is selected and the user presses the Automatic swatch
- **THEN** its text is drawn `#1f1f1f` again
