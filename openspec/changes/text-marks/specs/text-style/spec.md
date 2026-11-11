## MODIFIED Requirements

### Requirement: The text color is chosen among the fifteen swatches and Automatic

The system SHALL offer the text color of a shape through one icon-only button, named in the language of the interface, carrying `data-testid="text-color"`, showing the current text color and exposing whether its palette is open with `aria-expanded`. Pressing it SHALL open the text color palette of "Every sub-menu of a toolbar opens in a secondary palette" in `shape-toolbar`: an **Automatic** swatch on a row of its own, followed by the fifteen swatches of "The disc color is chosen among fifteen swatches" in `shape-toolbar` (the three neutrals and the twelve strong tones of the shared palette of "The color palette holds three neutrals and twelve hues in a strong and a light tone"), in five columns and three rows and in that order, with the same table, the same test ids (`color-automatic` for Automatic and `color-<hex without #>` for the fifteen), the same palette test id `color-palette`, and the same closing rules; the text color palette SHALL NOT show the light tones. The Automatic swatch SHALL be named "Automatic" in English and "Automatique" in French. A shape that holds no text color SHALL be drawn in the color of its kind: the white label of a Facilitation Crew and of a Capability Crew, the black label of every other Base, Turf, Crew and Forum, `#1f1f1f` for a Post-it and a free text (see `shape-icons` and `free-text`), and black for the name of an avatar; these defaults do not change with the palette. The text color SHALL apply to the whole text of the shape and to every paragraph, and SHALL be the color of the drawn text outside the edit mode as inside it; a link SHALL keep the color and the underline that `rich-text` gives it, the Blue strong tone `#0470a5` of the shared palette, whatever the text color, and the line through a struck text (see "Strikethrough" in `rich-text`) SHALL take the color of the text it crosses, the text color of the shape or, inside a link, the color of the link. Choosing a swatch SHALL set the color of the selected shape, SHALL close the palette and SHALL be one undo step (see `undo-redo`); choosing Automatic SHALL remove the color, which draws the color of the kind again, SHALL close the palette, and SHALL also be one undo step when the shape held a color. Choosing the value the shape already holds SHALL change nothing and SHALL add no undo step. When the shape holds a color the palette does not offer (a file written by another version, by hand, or with a color of an earlier palette), no swatch SHALL be pressed, Automatic included, and the color SHALL be kept and drawn unchanged: a document is never migrated and the file format does not change.

#### Scenario: The text color palette lists Automatic and the fifteen swatches
- **WHEN** a Governance Crew is selected and the user opens the text color palette
- **THEN** it holds `color-automatic` on a row of its own, then the fifteen swatches of `shape-toolbar` in five columns and three rows and in the order of its table, and no light swatch

#### Scenario: Automatic uses the color of the kind
- **WHEN** the user types "A" in a Facilitation Crew and in a Platform Crew with no text color chosen
- **THEN** the first label is drawn white and the second black

#### Scenario: A swatch colors the whole text
- **WHEN** a Post-it holding three paragraphs is selected and the user presses the Violet swatch of the text color palette
- **THEN** every paragraph is drawn `#6c3faf`

#### Scenario: Automatic restores the color of the kind
- **WHEN** a Platform Crew whose label is drawn Violet is selected and the user presses the Automatic swatch
- **THEN** its label is drawn black again and the document holds no text color for the Crew

#### Scenario: The current text color is marked
- **WHEN** a shape whose text color is Violet is selected and the user opens the text color palette
- **THEN** the Violet swatch is the only one shown as pressed

#### Scenario: Automatic is marked when there is no color
- **WHEN** a shape with no text color is selected and the user opens the text color palette
- **THEN** the Automatic swatch is the only one shown as pressed

#### Scenario: A link keeps its own color
- **WHEN** a Post-it holds `[unFIX](https://unfix.com)` and the user gives it the text color Violet
- **THEN** the text around the link is drawn `#6c3faf`, and "unFIX" is still drawn underlined and `#0470a5`, the link color of `rich-text`

#### Scenario: The line through takes the text color
- **WHEN** a Post-it holds `~~Alpha~~ [~~Beta~~](https://unfix.com)` and the user gives it the text color Red
- **THEN** "Alpha" and the line through it are drawn `#bf3a39`, and "Beta" and the line through it are drawn `#0470a5`

#### Scenario: A color outside the palette keeps no swatch pressed
- **WHEN** a `.ttufx` file whose Turf label holds the text color `#123456` is opened and the Turf is selected
- **THEN** its label is drawn `#123456` and no swatch of the text color palette is pressed, Automatic included

#### Scenario: A text color of the earlier palette is kept and drawn
- **WHEN** a `.ttufx` file whose Post-it holds the text color `#8d4540` (the Brick of the earlier palette) is opened, the Post-it is selected and its text color palette is opened
- **THEN** its text is drawn `#8d4540`, the document still holds `#8d4540`, and no swatch of the palette is pressed, Automatic included

#### Scenario: The text color menu stays inside the board
- **WHEN** the shape lies at the bottom edge of the board and the user opens the text color palette
- **THEN** the whole grid is inside the board

#### Scenario: The text color menu follows the language
- **WHEN** the interface is in French and the user opens the text color palette, then switches to English
- **THEN** the Automatic swatch is named "Automatique" then "Automatic", and the palette stays open

