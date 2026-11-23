# text-style Specification

## Purpose

Defines the font and the text color of a shape: one font per shape among four fonts bundled with the application or the system font, one text color among the palette or Automatic (the color of its kind), the two sub-menus that choose them, and how the drawing, the measure and the fit follow them. The text format of `rich-text` does not change.

## Requirements

### Requirement: The text of a shape takes one of four bundled fonts or the system font

The system SHALL draw the text of every shape that carries text — the label of a Base, a Turf, a Crew and a Forum, the Post-it, the free text and the name of an avatar — in the system font of the interface unless the shape holds a font. It SHALL offer four fonts **bundled with the application** under the SIL Open Font License, in their latin subset, with nothing loaded from the network: **Inter** (key `inter`, sans), **Lora** (`lora`, serif), **Caveat** (`caveat`, handwriting) and **JetBrains Mono** (`jetbrains-mono`, mono), at the weights 400 and 700 and with the italics that exist. The system font SHALL stay the default, listed first as "System" in English and "Système" in French (see `i18n`), and a shape that holds no font SHALL be drawn in it. One font SHALL apply to the whole text of a shape, never to a selection: the format of the text (see `rich-text`) SHALL NOT change and SHALL NOT hold a font. Headings SHALL keep their relative sizes in the chosen font. A font key that the page does not know (a file written by a newer version) SHALL be drawn in the system font without an error, and SHALL be kept as it is in the document.

#### Scenario: A new shape keeps the system font
- **WHEN** the user creates a Post-it and a Governance Crew, types a text in each and selects nothing
- **THEN** both texts are drawn in the system font and the document holds no font for either shape

#### Scenario: Each font is drawn on the text
- **WHEN** the user gives the same Post-it each of the four fonts in turn
- **THEN** the drawn text takes the family Inter, then Lora, then Caveat, then JetBrains Mono

#### Scenario: The font of a label is drawn
- **WHEN** the user gives a Fully Integrated Base, a Turf, a Governance Crew and a Regional Forum the font Lora, with a label on each
- **THEN** the label of each of the four is drawn in Lora

#### Scenario: The font of a Post-it and of a free text is drawn
- **WHEN** the user gives a Post-it and a free text the font JetBrains Mono, with a text on each
- **THEN** the text of the Post-it and the text of the free text are drawn in JetBrains Mono

#### Scenario: The font of an avatar name is drawn
- **WHEN** the user names an avatar "Alice" and gives the avatar the font Caveat
- **THEN** "Alice" is drawn under the disc in Caveat

#### Scenario: The font applies to the whole text
- **WHEN** the user selects a part of the text of a Post-it and chooses Caveat
- **THEN** the whole text of the Post-it is drawn in Caveat and the text in the document is unchanged

#### Scenario: The headings keep their relative sizes in another font
- **WHEN** the user types a heading 1 and a paragraph in a Post-it, and chooses Lora
- **THEN** the heading is drawn in Lora and its drawn size is still larger than the size of the paragraph

#### Scenario: A font the page does not know is drawn in the system font and kept
- **WHEN** a `.ttufx` file whose Post-it holds the font `no-such-font` is opened, and the file is saved again
- **THEN** the Post-it is drawn in the system font and the saved file still holds `no-such-font` for it

### Requirement: The font is chosen in a font sub-menu

The system SHALL offer the font of a shape through one icon-only button, named in the language of the interface (see `i18n`), carrying `data-testid="text-font"` and exposing whether its list is open with `aria-expanded`. Pressing it SHALL open the font palette of "Every sub-menu of a toolbar opens in a secondary palette" in `shape-toolbar`, a list of five entries, in this order: System, Inter, Lora, Caveat and JetBrains Mono. Each entry SHALL be drawn in its own font with its name, SHALL carry `data-testid="font-system"` for System and `data-testid="font-<key>"` for the four others, SHALL have an accessible name and a tooltip in the language of the interface, and SHALL expose the current font with `aria-pressed`. The list SHALL carry `data-testid="font-palette"`, SHALL open above the toolbar that holds the button, below it when there is no room above, SHALL stay inside the board, and SHALL scroll vertically when the window is too short to show it. Pressing the button again, choosing an entry, or a press outside the palette and the toolbar SHALL close it; a press outside SHALL then act as it would without the palette. Escape SHALL close the palette and nothing else: the shape SHALL stay selected, no tool SHALL be armed or disarmed and no undo step SHALL be added, and the focus SHALL come back to the font button. Every entry SHALL be reachable and operable with the keyboard (Tab, then Enter or Space). Choosing an entry SHALL give the font to the whole shape at once and SHALL close the palette; choosing the font the shape already has SHALL change nothing and SHALL add no undo step (see `undo-redo`).

#### Scenario: The font menu lists the five choices
- **WHEN** a Post-it is selected and the user presses the font button
- **THEN** the list shows five entries named System, Inter, Lora, Caveat and JetBrains Mono, in that order

#### Scenario: Each entry is drawn in its own font
- **WHEN** the font list is open
- **THEN** the entry System is drawn in the system font and each of the four others is drawn in the family it names

#### Scenario: Choosing an entry changes the whole shape
- **WHEN** a Post-it holding "Plan" is selected and the user presses the font button then the Caveat entry
- **THEN** the whole text is drawn in Caveat, the palette is closed and the Post-it is still the only selected shape

#### Scenario: The current font is marked
- **WHEN** a Post-it whose font is Lora is selected and the user opens the font list
- **THEN** the Lora entry is the only one shown as pressed

#### Scenario: A shape with no font marks System
- **WHEN** a Post-it with no font is selected and the user opens the font list
- **THEN** the System entry is the only one shown as pressed

#### Scenario: Escape closes the font list only
- **WHEN** the font list is open and the user presses Escape
- **THEN** the list is closed, the font is unchanged, the shape is still selected and no undo step was added

#### Scenario: A press outside closes the font list
- **WHEN** the font list is open and the user clicks the empty canvas
- **THEN** the list is closed, the font is unchanged and nothing is selected

#### Scenario: The font list stays inside the board
- **WHEN** the shape lies at the bottom edge of the board and the user opens the font list
- **THEN** the whole list is inside the board

#### Scenario: A font is chosen with the keyboard
- **WHEN** the font list is open and the user presses Tab until the JetBrains Mono entry has the focus, then presses Enter
- **THEN** the text is drawn in JetBrains Mono, the list is closed and the shape is still selected

#### Scenario: The font menu follows the language
- **WHEN** the interface is in French and the user opens the font list, then switches to English
- **THEN** the first entry is named "Système" then "System", the four font names are the same in both languages, and the list stays open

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

### Requirement: The measure and the fit follow the font

The system SHALL measure the text of a shape with the font of the shape, so that the fitted font size of a Post-it, of a free text and of a label (see `post-it`, `free-text` and `shape-icons`) SHALL be derived from the text, the box and the font, and SHALL be redone when the font changes. The four fonts SHALL be loaded before the first measure, and a fit SHALL be redone when a font finishes loading. A face that cannot be loaded SHALL NOT keep the board from opening: the text SHALL be drawn with the rest of its stack (the system font) and fitted with it, and SHALL be fitted again if the face arrives later. The result of a fit SHALL be kept per font, so that two shapes with the same text and the same box in different fonts are fitted apart. The default font SHALL give the fits it gave before this change, and the measure SHALL continue to reach the core as data.

#### Scenario: A long label is fitted again in a wider font
- **WHEN** a Value Stream Crew holds a long label at the font size of 14 and the user gives it the font Caveat
- **THEN** the label is drawn at the largest whole font size at which it fits in its area in Caveat, and no part of it lies outside the area

#### Scenario: A text still fits its area after a font change
- **WHEN** the user gives a long label of a Governance Crew each of the four fonts in turn
- **THEN** after each choice the drawn text lies inside the label area and its font size is at least 8

#### Scenario: Two shapes with the same text in different fonts are fitted apart
- **WHEN** two Post-its of the same size hold the same long text, one in the system font and one in Caveat
- **THEN** the font size of each is the largest that fits its text in its own font, and the two sizes need not be equal

#### Scenario: A Post-it keeps its text inside after a font change
- **WHEN** a Post-it holds a long text and the user gives it the font Caveat
- **THEN** all its text lies inside the Post-it and the Post-it is no smaller than before

#### Scenario: A font that fails to load leaves the board usable
- **WHEN** the woff2 files of the four fonts cannot be fetched and a `.ttufx` file whose Post-it holds the font Caveat is opened
- **THEN** the board opens, the Post-it is drawn with the rest of its stack, the system font, and its text still fits inside the Post-it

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

The system SHALL record the vertical alignment of the label of a Base, a Turf, a Crew, a Forum and a free shape of `shapes` as a choice of the shape itself — one of **top**, **middle** and **bottom** — never in the text of `rich-text`, never per selection, per paragraph or per mark, and SHALL keep it apart from the kind, the position, the size, the text, the font, the text color, the fill, the disc color, the text box, the parent, the members and the place in the paint order of the shape. A kind SHALL offer the choice only when its definition says so (see `shape-definitions`): the Post-it, the free text and the name of an avatar do not, and a choice recorded on a shape of such a kind SHALL have no effect. The default of a kind that offers the choice is the one its definition gives: **top** for the Base, the Turf, the Crew and the Forum kinds, the vertical place their label had before, and **middle** for the four free shapes. A shape that holds no vertical alignment SHALL have the default of its kind, and choosing the default SHALL remove the choice from the shape instead of writing it. The effective alignment SHALL apply to the whole label of the shape, as soon as it is chosen, whether its text is open for editing or not, and SHALL be visible at once in the drawing and in the editor (see `text-box`). Choosing the alignment the shape already has SHALL change nothing and SHALL add no undo step (see `undo-redo`). Choosing a font or a text color SHALL NOT change the alignment, and choosing the alignment SHALL NOT change the font nor the text color. A value that is not one of the three SHALL be ignored when read (see `document-file`).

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
- **THEN** the top button is the only one shown as pressed for each of the four, and the document holds no vertical alignment for any of them (the scenario keeps its name, which the validator requires; the default of a free shape is middle, see the next scenarios)

#### Scenario: Choosing the default removes the choice
- **WHEN** the user gives a Turf the bottom alignment, then the top alignment, saves, and reads `document.json`
- **THEN** the shape of the Turf has no `verticalAlign` field

#### Scenario: The current alignment changes nothing
- **WHEN** a Turf has the middle alignment and the user presses the middle button again
- **THEN** the document is unchanged and no undo step was added

#### Scenario: A choice on a kind that offers none has no effect
- **WHEN** a `.ttufx` file whose Post-it holds the vertical alignment `bottom` is opened
- **THEN** the Post-it lays out its text as a Post-it without a choice does, and the toolbar of its open text holds no vertical alignment button

#### Scenario: The default of a free shape is middle
- **WHEN** the user creates an oval, a rectangle, a diamond and a triangle, types a label in each, and opens the text toolbar of each
- **THEN** the middle button is the only one shown as pressed for each of the four, and the document holds no vertical alignment for any of them

#### Scenario: Choosing middle on a free shape removes the choice
- **WHEN** the user gives a rectangle the top alignment, then the middle alignment, saves, and reads `document.json`
- **THEN** the shape of the rectangle has no `verticalAlign` field

### Requirement: The text color can be a document color

The system SHALL show the Document colors row of "Every color picker of the shared palette shows the document colors" in `shape-toolbar` in every text color palette — the toolbars of a Base, a Crew, a Forum, a Turf, a Post-it, a free text, an avatar, a free shape and the toolbar of an open text, a connector label included — after the fifteen swatches, the Automatic swatch keeping its row above them. Pressing a swatch of the row SHALL give the whole text of the selected shape the color of its slot and a reference to that slot, under the rules of "A document color picked for an element follows its slot" in `shape-toolbar`, SHALL close the palette and SHALL be one undo step (see `undo-redo`). Automatic and every swatch of the palette SHALL remove the reference of the text color. A choice made while the text is open for editing SHALL show at once, as every text color does. The text color reference SHALL NOT change the font, the vertical alignment, the disc color, the fill or the other references of the shape. A link SHALL keep its own color whatever the document color of the text.

#### Scenario: Choosing a document color colors the text
- **WHEN** slot 2 holds `#336699`, a Post-it holding three paragraphs is selected and the user presses `doc-color-2` in its text color palette
- **THEN** every paragraph is drawn `#336699`, the document holds the text color `#336699` and a reference to slot 2 for the Post-it, and the palette is closed

#### Scenario: Choosing a document color for the text is one undo step
- **WHEN** slot 2 holds `#336699`, the user gives a Governance Crew the text color `doc-color-2`, presses undo once and then redo once
- **THEN** the undo draws the label in the color of its kind with no text color and no reference, and the redo draws it `#336699` with its reference to slot 2

#### Scenario: Automatic drops the reference of the text color
- **WHEN** slot 2 holds `#336699`, a Post-it's text color references slot 2, the user presses the Automatic swatch, and then sets slot 2 to `#aa3300` in the Properties dialog and presses Apply
- **THEN** the text is drawn `#1f1f1f` after Automatic and after the Apply, and the Post-it holds no text color and no reference

#### Scenario: The referenced text color is marked
- **WHEN** slot 2 holds `#336699`, a free text's text color references slot 2 and the user opens its text color palette
- **THEN** `doc-color-2` is the only swatch pressed, Automatic included

#### Scenario: A document color chosen while editing shows at once
- **WHEN** slot 2 holds `#336699`, the user types "Plan" in an open Post-it and presses `doc-color-2` in the text color palette of the toolbar of the open text
- **THEN** the text in the editor is drawn `#336699` at once, the Post-it is still open, and after the edit session the Post-it references slot 2 for its text color
