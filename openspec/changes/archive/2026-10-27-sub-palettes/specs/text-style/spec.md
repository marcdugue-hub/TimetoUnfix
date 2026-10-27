# Spec Delta

## MODIFIED Requirements

### Requirement: The font is chosen in a font sub-menu

The system SHALL offer the font of a shape through one icon-only button, named in the language of
the interface (see `i18n`), carrying `data-testid="text-font"` and exposing whether its list is
open with `aria-expanded`. Pressing it SHALL open the font palette of "Every sub-menu of a toolbar
opens in a secondary palette" in `shape-toolbar`, a list of five entries, in this order: System,
Inter, Lora, Caveat and JetBrains Mono. Each entry SHALL be drawn in its own font with its name,
SHALL carry `data-testid="font-system"` for System and `data-testid="font-<key>"` for the four
others, SHALL have an accessible name and a tooltip in the language of the interface, and SHALL
expose the current font with `aria-pressed`. The list SHALL carry `data-testid="font-palette"`,
SHALL open above the toolbar that holds the button, below it when there is no room above, SHALL
stay inside the board, and SHALL scroll vertically when the window is too short to show it.
Pressing the button again, choosing an entry, or a press outside the palette and the toolbar SHALL
close it; a press outside SHALL then act as it would without the palette. Escape SHALL close the
palette and nothing else: the shape SHALL stay selected, no tool SHALL be armed or disarmed and no
undo step SHALL be added, and the focus SHALL come back to the font button. Every entry SHALL be
reachable and operable with the keyboard (Tab, then Enter or Space). Choosing an entry SHALL give
the font to the whole shape at once and SHALL close the palette; choosing the font the shape
already has SHALL change nothing and SHALL add no undo step (see `undo-redo`).

#### Scenario: The font menu lists the five choices

- **WHEN** a Post-it is selected and the user presses the font button
- **THEN** the list shows five entries named System, Inter, Lora, Caveat and JetBrains Mono, in
  that order

#### Scenario: Each entry is drawn in its own font

- **WHEN** the font list is open
- **THEN** the entry System is drawn in the system font and each of the four others is drawn in
  the family it names

#### Scenario: Choosing an entry changes the whole shape

- **WHEN** a Post-it holding "Plan" is selected and the user presses the font button then the
  Caveat entry
- **THEN** the whole text is drawn in Caveat, the palette is closed and the Post-it is still the
  only selected shape

#### Scenario: The current font is marked

- **WHEN** a Post-it whose font is Lora is selected and the user opens the font list
- **THEN** the Lora entry is the only one shown as pressed

#### Scenario: A shape with no font marks System

- **WHEN** a Post-it with no font is selected and the user opens the font list
- **THEN** the System entry is the only one shown as pressed

#### Scenario: Escape closes the font list only

- **WHEN** the font list is open and the user presses Escape
- **THEN** the list is closed, the font is unchanged, the shape is still selected and no undo step
  was added

#### Scenario: A press outside closes the font list

- **WHEN** the font list is open and the user clicks the empty canvas
- **THEN** the list is closed, the font is unchanged and nothing is selected

#### Scenario: The font list stays inside the board

- **WHEN** the shape lies at the bottom edge of the board and the user opens the font list
- **THEN** the whole list is inside the board

#### Scenario: A font is chosen with the keyboard

- **WHEN** the font list is open and the user presses Tab until the JetBrains Mono entry has the
  focus, then presses Enter
- **THEN** the text is drawn in JetBrains Mono, the list is closed and the shape is still selected

#### Scenario: The font menu follows the language

- **WHEN** the interface is in French and the user opens the font list, then switches to English
- **THEN** the first entry is named "Système" then "System", the four font names are the same in
  both languages, and the list stays open

### Requirement: The text color is chosen among the twelve swatches and Automatic

The system SHALL offer the text color of a shape through one icon-only button, named in the
language of the interface, carrying `data-testid="text-color"`, showing the current text color and
exposing whether its palette is open with `aria-expanded`. Pressing it SHALL open the text color
palette of "Every sub-menu of a toolbar opens in a secondary palette" in `shape-toolbar`: a grid of
an **Automatic** swatch followed by the twelve swatches of "The disc color is chosen among twelve
swatches" in `shape-toolbar`, in four columns and in that order, with the same table, the same test
ids (`color-automatic` for Automatic and `color-<hex without #>` for the twelve), the same palette
test id `color-palette`, and the same closing rules; the Automatic swatch SHALL be named
"Automatic" in English and "Automatique" in French. A shape that holds no text color SHALL be drawn
in the color of its kind: the white label of a Facilitation Crew and of a Capability Crew, the
black label of every other Base, Turf, Crew and Forum, `#1f1f1f` for a Post-it and a free text (see
`shape-icons` and `free-text`), and black for the name of an avatar. The text color SHALL apply to
the whole text of the shape and to every paragraph, and SHALL be the color of the drawn text
outside the edit mode as inside it; a link SHALL keep the color and the underline that `rich-text`
gives it, whatever the text color. Choosing a swatch SHALL set the color of the selected shape,
SHALL close the palette and SHALL be one undo step (see `undo-redo`); choosing Automatic SHALL
remove the color, which draws the color of the kind again, SHALL close the palette, and SHALL also
be one undo step when the shape held a color. Choosing the value the shape already holds SHALL
change nothing and SHALL add no undo step. When the shape holds a color the palette does not offer
(a file written by another version or by hand), no swatch SHALL be pressed, Automatic included, and
the color SHALL be kept and drawn.

#### Scenario: Automatic uses the color of the kind

- **WHEN** the user types "A" in a Facilitation Crew and in a Platform Crew with no text color
  chosen
- **THEN** the first label is drawn white and the second black

#### Scenario: A swatch colors the whole text

- **WHEN** a Post-it holding three paragraphs is selected and the user presses the Plum swatch of
  the text color palette
- **THEN** every paragraph is drawn `#7a487c`

#### Scenario: Automatic restores the color of the kind

- **WHEN** a Platform Crew whose label is drawn Plum is selected and the user presses the
  Automatic swatch
- **THEN** its label is drawn black again and the document holds no text color for the Crew

#### Scenario: The current text color is marked

- **WHEN** a shape whose text color is Plum is selected and the user opens the text color palette
- **THEN** the Plum swatch is the only one shown as pressed

#### Scenario: Automatic is marked when there is no color

- **WHEN** a shape with no text color is selected and the user opens the text color palette
- **THEN** the Automatic swatch is the only one shown as pressed

#### Scenario: A link keeps its own color

- **WHEN** a Post-it holds `[unFIX](https://unfix.com)` and the user gives it the text color Plum
- **THEN** the text around the link is drawn `#7a487c`, and "unFIX" is still drawn underlined and
  in the link color of `rich-text`

#### Scenario: A color outside the palette keeps no swatch pressed

- **WHEN** a `.ttufx` file whose Turf label holds the text color `#123456` is opened and the Turf
  is selected
- **THEN** its label is drawn `#123456` and no swatch of the text color palette is pressed,
  Automatic included

#### Scenario: The text color menu stays inside the board

- **WHEN** the shape lies at the bottom edge of the board and the user opens the text color palette
- **THEN** the whole grid is inside the board

#### Scenario: The text color menu follows the language

- **WHEN** the interface is in French and the user opens the text color palette, then switches to
  English
- **THEN** the Automatic swatch is named "Automatique" then "Automatic", and the palette stays open
