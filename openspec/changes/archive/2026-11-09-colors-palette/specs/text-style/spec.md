## RENAMED Requirements

- FROM: `### Requirement: The text color is chosen among the twelve swatches and Automatic`
- TO: `### Requirement: The text color is chosen among the fifteen swatches and Automatic`

## MODIFIED Requirements

### Requirement: The text color is chosen among the fifteen swatches and Automatic

The system SHALL offer the text color of a shape through one icon-only button, named in the language of the interface, carrying `data-testid="text-color"`, showing the current text color and exposing whether its palette is open with `aria-expanded`. Pressing it SHALL open the text color palette of "Every sub-menu of a toolbar opens in a secondary palette" in `shape-toolbar`: an **Automatic** swatch on a row of its own, followed by the fifteen swatches of "The disc color is chosen among fifteen swatches" in `shape-toolbar` (the three neutrals and the twelve strong tones of the shared palette of "The color palette holds three neutrals and twelve hues in a strong and a light tone"), in five columns and three rows and in that order, with the same table, the same test ids (`color-automatic` for Automatic and `color-<hex without #>` for the fifteen), the same palette test id `color-palette`, and the same closing rules; the text color palette SHALL NOT show the light tones. The Automatic swatch SHALL be named "Automatic" in English and "Automatique" in French. A shape that holds no text color SHALL be drawn in the color of its kind: the white label of a Facilitation Crew and of a Capability Crew, the black label of every other Base, Turf, Crew and Forum, `#1f1f1f` for a Post-it and a free text (see `shape-icons` and `free-text`), and black for the name of an avatar; these defaults do not change with the palette. The text color SHALL apply to the whole text of the shape and to every paragraph, and SHALL be the color of the drawn text outside the edit mode as inside it; a link SHALL keep the color and the underline that `rich-text` gives it, whatever the text color. Choosing a swatch SHALL set the color of the selected shape, SHALL close the palette and SHALL be one undo step (see `undo-redo`); choosing Automatic SHALL remove the color, which draws the color of the kind again, SHALL close the palette, and SHALL also be one undo step when the shape held a color. Choosing the value the shape already holds SHALL change nothing and SHALL add no undo step. When the shape holds a color the palette does not offer (a file written by another version, by hand, or with a color of an earlier palette), no swatch SHALL be pressed, Automatic included, and the color SHALL be kept and drawn unchanged: a document is never migrated and the file format does not change.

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
- **THEN** the text around the link is drawn `#6c3faf`, and "unFIX" is still drawn underlined and in the link color of `rich-text`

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

### Requirement: The font and the color belong to the shape and not to its text

The system SHALL record the font and the text color of a shape as choices of the shape itself, never in the text of `rich-text`, never per selection, per paragraph or per mark, and SHALL keep them apart from the kind, the position, the size, the text, the fill, the disc color, the parent, the members and the place in the paint order of the shape. Choosing a font SHALL NOT change the text color, and choosing a color SHALL NOT change the font. The two choices SHALL apply to the shape as soon as they are made, whether its text is open for editing or not, and SHALL be visible at once in the drawing and in the editor.

#### Scenario: The text in the document does not change with the style
- **WHEN** the user gives a Post-it holding `**Plan**` the font Caveat and the text color Violet
- **THEN** the text in the document is still `**Plan**`

#### Scenario: A font and a color keep the other fields of the shape
- **WHEN** a Strongly Aligned Base with the fill `#bfbfbf`, the disc color Violet and the label "Sales" receives the font Lora and the text color `#227901`
- **THEN** the Base is still a Strongly Aligned Base with the same id, position, size, label, fill and disc color, and only its font and its text color changed

#### Scenario: The font and the color are chosen one at a time
- **WHEN** the user gives a Governance Crew the font Caveat, then the text color Red, and opens the two menus in turn
- **THEN** the font menu marks Caveat, the text color menu marks Red, and both choices are drawn together

#### Scenario: A choice made while editing shows at once
- **WHEN** the user types "Plan" in an open Post-it and chooses Caveat and Violet without leaving the edit mode
- **THEN** the text in the editor is drawn in Caveat and Violet at once, and the Post-it is still open

### Requirement: The fill color of a Post-it is chosen apart from its font and text color

The system SHALL keep the fill color of a Post-it (see "A Post-it takes one of six colors" in
`post-it`) apart from its font and from its text color: the Color sub-menu of the Post-it toolbar
SHALL NOT change the font nor the text color, the Font and the Text color sub-menus SHALL NOT
change the fill, and the text SHALL keep the color of its kind, `#1f1f1f`, on every fill until the
user chooses another text color. The three choices SHALL be held apart in the document and in the
file (see `document-file`), each SHALL be one undo step of its own (see `undo-redo`), the palette
of the fill SHALL NOT offer the fifteen text colors and Automatic, and the text color palette SHALL
NOT offer the six colors of a Post-it.

#### Scenario: A fill choice keeps the font and the text color
- **WHEN** a Post-it holding "Plan" in Caveat with the text color Violet is given the Green color
- **THEN** its text is still drawn in Caveat and `#6c3faf`

#### Scenario: A text color choice keeps the fill
- **WHEN** a Post-it drawn Blue is given the text color Violet
- **THEN** the Post-it is still drawn blue and the document still holds its color

#### Scenario: The fill of a Post-it is not a text color
- **WHEN** a Post-it is given the Orange color and the user opens its text color palette
- **THEN** its text is drawn `#1f1f1f`, the document holds no text color for it, the Automatic swatch is the only one shown as pressed, and the palette holds the fifteen swatches and no swatch of the six colors of a Post-it (no `color-ffd8a8`)

### Requirement: The vertical alignment belongs to the shape and not to its text

The system SHALL record the vertical alignment of the label of a Base, a Turf, a Crew and a Forum as a choice of the shape itself — one of **top**, **middle** and **bottom** — never in the text of `rich-text`, never per selection, per paragraph or per mark, and SHALL keep it apart from the kind, the position, the size, the text, the font, the text color, the fill, the disc color, the text box, the parent, the members and the place in the paint order of the shape. A kind SHALL offer the choice only when its definition says so (see `shape-definitions`): the Post-it, the free text and the name of an avatar do not, and a choice recorded on a shape of such a kind SHALL have no effect. The default of every kind that offers the choice is **top**, the vertical place the label had before: a shape that holds no vertical alignment SHALL have the default of its kind, and choosing the default SHALL remove the choice from the shape instead of writing it. The effective alignment SHALL apply to the whole label of the shape, as soon as it is chosen, whether its text is open for editing or not, and SHALL be visible at once in the drawing and in the editor (see `text-box`). Choosing the alignment the shape already has SHALL change nothing and SHALL add no undo step (see `undo-redo`). Choosing a font or a text color SHALL NOT change the alignment, and choosing the alignment SHALL NOT change the font nor the text color. A value that is not one of the three SHALL be ignored when read (see `document-file`).

#### Scenario: The alignment is not in the text
- **WHEN** the user gives a Governance Crew holding `**Ops**` the bottom alignment
- **THEN** the text in the document is still `**Ops**`

#### Scenario: The alignment keeps the other fields of the shape
- **WHEN** a Strongly Aligned Base with the fill `#bfbfbf`, the disc color Violet, the label "Sales", the font Lora and the text color `#227901` receives the middle alignment
- **THEN** the Base is still a Strongly Aligned Base with the same id, position, size, label, fill, disc color, font and text color, and only its vertical alignment changed

#### Scenario: The font, the color and the alignment are independent
- **WHEN** the user gives a Turf the font Caveat, the text color Red and the bottom alignment, then chooses the font System
- **THEN** the Turf is still bottom-aligned and Red, and only the font changed

#### Scenario: The default is top
- **WHEN** the user creates a Base, a Turf, a Crew and a Forum, types a label in each, and opens the text toolbar of each
- **THEN** the top button is the only one shown as pressed for each of the four, and the document holds no vertical alignment for any of them

#### Scenario: Choosing the default removes the choice
- **WHEN** the user gives a Turf the bottom alignment, then the top alignment, saves, and reads `document.json`
- **THEN** the shape of the Turf has no `verticalAlign` field

#### Scenario: The current alignment changes nothing
- **WHEN** a Turf has the middle alignment and the user presses the middle button again
- **THEN** the document is unchanged and no undo step was added

#### Scenario: A choice on a kind that offers none has no effect
- **WHEN** a `.ttufx` file whose Post-it holds the vertical alignment `bottom` is opened
- **THEN** the Post-it lays out its text as a Post-it without a choice does, and the toolbar of its open text holds no vertical alignment button
