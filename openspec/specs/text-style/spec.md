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

The system SHALL record the vertical alignment of the label of a Base, a Turf, a Crew, a Forum and a free shape of `shapes` as a choice of the shape itself — one of **top**, **middle** and **bottom** — never in the text of `rich-text`, never per selection, per paragraph or per mark, and SHALL keep it apart from the kind, the position, the size, the text, the font, the text color, the fill, the disc color, the text box, the parent, the members and the place in the paint order of the shape. A kind SHALL offer the choice only when its definition says so (see `shape-definitions`): Start, the Post-it, the free text and the name of an avatar do not, and a choice recorded on a shape of such a kind SHALL have no effect. The default of a kind that offers the choice is the one its definition gives: **top** for the Base, the Turf, the Crew and the Forum kinds, the vertical place their label had before, and **middle** for the free shapes with inside labels. A shape that holds no vertical alignment SHALL have the default of its kind, and choosing the default SHALL remove the choice from the shape instead of writing it. The effective alignment SHALL apply to the whole label of the shape, as soon as it is chosen, whether its text is open for editing or not, and SHALL be visible at once in the drawing and in the editor (see `text-box`). Choosing the alignment the shape already has SHALL change nothing and SHALL add no undo step (see `undo-redo`). Choosing a font or a text color SHALL NOT change the alignment, and choosing the alignment SHALL NOT change the font nor the text color. A value that is not one of the three SHALL be ignored when read (see `document-file`).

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

### Requirement: The text of an element may hold an imposed size

The system SHALL let every element that carries text — a Base, a Turf, a Crew, a Forum, a free shape of `shapes`, a Post-it, a free text, an avatar (its name), a Base drawn as a marker (its name, see `base-marker`) and a connector (its label) — hold an optional **imposed text size**: one whole number of document units, from **6 to 200**, that applies to the whole text of the element. A kind SHALL carry text when its definition has a text part (see `shape-definitions`), never by its key. The size SHALL be a choice of the element itself, like its font and its text color: never in the text of `rich-text`, never per selection, per paragraph or per mark, and the text format SHALL NOT change. The unit is the document unit, the one in which the sizes of today are given (8 is the size of the name of an avatar), so that a size is drawn as that many pixels at 100 % zoom and follows the zoom like the rest of the drawing. Headings SHALL keep their relative sizes: a heading 1 is twice and a heading 2 one and a half times the size of the paragraphs of the element, whatever that size is (see `rich-text`). The size SHALL be kept apart from the kind, the position, the size of the box, the text, the font, the text color, the fill, the disc color, the vertical alignment, the text box, the parent, the members and the place in the paint order of the element, and choosing one of them SHALL NOT change the others. A new element SHALL hold no imposed size. The core SHALL store and validate the value: a size below 6 or above 200 SHALL be brought back to the nearest bound and a size that is not whole SHALL be rounded to the nearest whole number, wherever it comes from.

#### Scenario: A new element holds no imposed size
- **WHEN** the user creates a Post-it, a Governance Crew, a rectangle, a free text, an avatar and a connector, and saves
- **THEN** no shape of `document.json` holds a `fontSize` field

#### Scenario: The size is not in the text
- **WHEN** a Post-it holds `**Plan**` and the user gives it the size 24
- **THEN** the text in the document is still `**Plan**` and the Post-it holds the size 24

#### Scenario: A size keeps the other fields of the element
- **WHEN** a Governance Crew with the label "Ops", the font Lora, the text color Violet and the bottom alignment receives the size 20
- **THEN** the Crew keeps its id, kind, position, size, label, font, text color and alignment, and only its text size changed

#### Scenario: The size applies to the whole text
- **WHEN** a Post-it holds three paragraphs, the user selects a word of the second one and types 20 in the size field of the open text
- **THEN** the paragraphs of the three are drawn at the size 20

### Requirement: The effective text size of an element follows one rule

The system SHALL compute the size at which the text of an element is drawn and measured with one rule, the same for the board, the editor of an open text, the measures that reach the core and the exports: the imposed size of the element when it holds one; otherwise the size the document gives to the text size family of the element, when it gives one (see "The document gives a text size to each family of elements"); otherwise the behaviour of its kind as it is without a size, a fixed size or a fit to its box (see "With no imposed size every text keeps its size of today"). The rule SHALL read the definition of the kind and the mode of the shape (a Base drawn as a marker, see `base-marker`), never its key. An element drawn at an imposed size or at the size of its family SHALL be drawn at the same size on the board, in the open editor and in the exported file, with the same line breaks.

#### Scenario: The board, the editor and the export draw the same size
- **WHEN** a Post-it holding "Plan" has the size 24, the user opens its text, leaves it, and exports the page as SVG
- **THEN** "Plan" is drawn at 24 on the board, at 24 in the open editor, and at 24 in the SVG file

#### Scenario: An element with no size keeps the size of its kind
- **WHEN** a Post-it holding "Plan" has the size 24 and the user presses the Auto button of its toolbar
- **THEN** the Post-it holds no size and "Plan" is drawn at the size the fit of a Post-it gives it, as before the size was chosen

#### Scenario: The family size is drawn the same on the board, in the editor and in the export
- **WHEN** the document gives the Post-its the size 30, a Post-it holding "Plan" holds no size, the user opens its text, leaves it, and exports the page as SVG
- **THEN** "Plan" is drawn at 30 on the board, at 30 in the open editor, and at 30 in the SVG file

### Requirement: With no imposed size every text keeps its size of today

The system SHALL draw, measure and export the text of an element that holds no imposed size exactly as it did before this change: the label of a Base, a Turf, a Crew and a Forum fitted from 8 to 14, the name of an avatar and the name of a Base marker at 8, the label of a free shape fitted from 8 to 16, the Post-it fitted from 8 to 72 and grown in height when even 8 does not fit, the free text at 16 in the auto mode and fitted from 8 to 72 in the fit mode, and the label of a connector at 14. A document written before this change SHALL be drawn unchanged.

#### Scenario: An unFIX label is fitted as before
- **WHEN** the user creates a Governance Crew and types "Ops" in it
- **THEN** its label is drawn at 14 and the Crew holds no size

#### Scenario: The name of an avatar is drawn at 8 as before
- **WHEN** the user names an avatar "Alice"
- **THEN** "Alice" is drawn at 8 and the avatar holds no size

#### Scenario: The name of a Base marker is drawn at 8 as before
- **WHEN** a Base named "Sales" is reduced to a marker
- **THEN** "Sales" is drawn at 8 under its ring and the Base holds no size

#### Scenario: The label of a free shape is fitted as before
- **WHEN** the user creates a rectangle and types "Go" in it
- **THEN** its label is drawn at 16 and the rectangle holds no size

#### Scenario: An empty Post-it is drawn at 72 as before
- **WHEN** the user creates a Post-it
- **THEN** the font size of its text is 72 and the Post-it holds no size

#### Scenario: A free text is drawn at 16 as before
- **WHEN** the user types "Plan" in a free text
- **THEN** "Plan" is drawn at 16 and the free text holds no size

#### Scenario: The label of a connector is drawn at 14 as before
- **WHEN** the user opens the label of a connector, types "Yes" and presses Escape
- **THEN** "Yes" is drawn at 14 and the connector holds no size

### Requirement: An imposed text size is fixed and never fitted

The system SHALL draw the text of an element that holds an imposed size at that size, and SHALL NOT fit it to the box: the size SHALL stay the same when the text grows, when the box is resized and at every zoom, and the fit of "The measure and the fit follow the font" SHALL NOT apply to it; a change of font SHALL lay the text out again at the same size. When the text does not fit the box at that size, a kind whose text already grows its shape SHALL grow it through the rules of that kind — the Post-it and the free text in the fit mode in height (see `post-it` and `free-text`), the free text in the auto mode through the height of its wrapped text — and every other kind — the label of a Base, a Turf, a Crew, a Forum and a free shape, the name of an avatar, the name of a Base marker, the label of a connector — SHALL draw its text **beyond its box, visible and never clipped**, on the board and in the exports, without changing the size of the element (see `text-box`, `unfix-shapes`, `shapes`, `avatars` and `connectors`). An imposed size smaller than the box SHALL leave the rest of the box empty. Headings SHALL be drawn at their relative sizes of the imposed size.

#### Scenario: An imposed size does not change with the text
- **WHEN** a Post-it of the default size has the size 24 and the user types three more paragraphs in it
- **THEN** the text is still drawn at 24

#### Scenario: An imposed size does not change with the box
- **WHEN** a rectangle holding "Go" has the size 20 and the user resizes it to twice its width and height
- **THEN** "Go" is still drawn at 20

#### Scenario: A smaller size leaves room in the box
- **WHEN** a Value Stream Crew holding "Payments" has the size 10
- **THEN** "Payments" is drawn at 10 in its label area and the Crew keeps its size

#### Scenario: The headings stay relative to the imposed size
- **WHEN** a Post-it holds a heading 1, a heading 2 and a paragraph, and the user gives it the size 20
- **THEN** the heading 1 is drawn at 40, the heading 2 at 30 and the paragraph at 20

#### Scenario: A font change keeps the imposed size
- **WHEN** a Post-it holding "Plan" has the size 24 and the user gives it the font Caveat
- **THEN** "Plan" is drawn in Caveat at 24

### Requirement: The text size is chosen with minus, a field, plus and Auto

The system SHALL offer the text size through one **text size control**, carrying `data-testid="text-size"`, made of, in this order: a **minus** button (`text-size-minus`), a **numeric field** (`text-size-input`), a **plus** button (`text-size-plus`) and an **Auto** button (`text-size-auto`). The control SHALL be held by every toolbar that offers a font or a text color: the shape toolbar of a Crew, a Forum and a Turf (see `shape-toolbar`), the Base toolbar (see `base-toolbar`), the toolbar of a Post-it and of a free text (see `post-it` and `free-text`), the avatar toolbar (see `avatars`), and the formatting toolbar of an open text, the toolbar of an open avatar name and the short toolbar of an open connector label included (see `rich-text` and `avatars`), always right after the text color button; and by the composition palette for a selection of several elements (see "The text size applies to every selected element that carries text" and `selection-composition`). When the element holds a size, the field SHALL show it. When it holds none, the field SHALL be empty and SHALL show, as a greyed placeholder, the effective size at which the paragraphs of the text are drawn at that moment (the fitted size of a fitted text), so that minus and plus start from it. The step SHALL be 1 and the bounds 6 and 200. Each press on minus or plus SHALL set the size of the element to the shown value, or the placeholder, less or plus one, kept within the bounds; plus SHALL be disabled when the shown value is 200 and minus when it is 6, and a press on a disabled button SHALL change nothing. A value typed in the field SHALL be applied when the user presses Enter or when the field loses the focus, rounded to a whole number and brought back within 6 and 200; an empty field, or a text that is not a number, SHALL change nothing and SHALL show the current value again. Escape in the field SHALL cancel the typing, show the current value again and keep the selection, the open text and the toolbar as they were. Keys typed in the field SHALL go to the field only: no shortcut of the board and no key of an open text SHALL act on them. The Auto button SHALL remove the imposed size, which draws the text at the size of its kind again, and SHALL expose with `aria-pressed` whether the element holds no size. Applying the value the element already holds, or Auto on an element that holds none, SHALL change nothing and SHALL add no undo step (see `undo-redo`). A choice SHALL apply at once, whether the text is open for editing or not, and SHALL be visible at once in the drawing and in the editor. The buttons SHALL have an accessible name and a tooltip in the language of the interface and no visible word (the Auto button shows a pictogram), the field SHALL have an accessible name, and the only text the control draws is the number of the field or its placeholder. A press on the control SHALL NOT change the selection and SHALL NOT start a drag, a click or a selection on the board. The control SHALL be reachable and operable with the keyboard (Tab, then Enter or Space on a button).

#### Scenario: The field shows the imposed size
- **WHEN** a Post-it with the size 24 is selected
- **THEN** the field of its toolbar shows 24 and the Auto button is not pressed

#### Scenario: The placeholder shows the effective size
- **WHEN** the user creates a Post-it, leaves its text empty and selects it
- **THEN** the field of its toolbar is empty, its placeholder is 72, and the Auto button is pressed

#### Scenario: Typing a size imposes it
- **WHEN** a Governance Crew holding "Ops" is selected and the user types 20 in the field and presses Enter
- **THEN** the label is drawn at 20, the Crew holds the size 20 and is still selected, and the field shows 20

#### Scenario: A typed size is applied when the field loses the focus
- **WHEN** a Post-it is selected, the user types 30 in the field and presses Tab
- **THEN** the Post-it holds the size 30

#### Scenario: A typed size is brought back within the bounds
- **WHEN** a Post-it is selected and the user types 300 and presses Enter, then types 2 and presses Enter, then types 12.6 and presses Enter
- **THEN** the Post-it holds the size 200, then 6, then 13

#### Scenario: A text that is not a number changes nothing
- **WHEN** a Post-it with the size 24 is selected, the user empties the field and presses Enter, then types "abc" and presses Enter
- **THEN** the Post-it still holds the size 24, the field shows 24 both times, and no undo step was added

#### Scenario: Escape cancels the typing
- **WHEN** a Post-it with the size 24 is selected, the user types 40 in the field and presses Escape
- **THEN** the field shows 24, the Post-it still holds the size 24 and is still selected, and no undo step was added

#### Scenario: Plus and minus step by one
- **WHEN** a Post-it with the size 24 is selected and the user presses plus twice, then minus once
- **THEN** the Post-it holds the size 26, then 25, and the field shows each value

#### Scenario: Minus starts from the placeholder
- **WHEN** the user creates a Post-it with no text, selects it and presses minus
- **THEN** the Post-it holds the size 71 and the field shows 71

#### Scenario: Plus stops at 200
- **WHEN** a Post-it with the size 199 is selected and the user presses plus twice
- **THEN** the Post-it holds the size 200, the plus button is disabled, and the second press added no undo step

#### Scenario: Minus stops at 6
- **WHEN** a Post-it with the size 7 is selected and the user presses minus twice
- **THEN** the Post-it holds the size 6, the minus button is disabled, and the second press added no undo step

#### Scenario: Auto goes back to the fit
- **WHEN** a Post-it holding "Plan" has the size 24, is selected, and the user presses Auto
- **THEN** the Post-it holds no size, "Plan" is fitted again to the Post-it, the field is empty with the fitted size as its placeholder, and the Auto button is pressed

#### Scenario: A key typed in the field does not reach the board
- **WHEN** a Post-it with the size 24 is selected, the user puts the focus in the field and presses Backspace twice, then Escape
- **THEN** the Post-it is still in the document and still selected, and it still holds the size 24

#### Scenario: A size chosen while editing shows at once
- **WHEN** the user types "Plan" in an open Post-it, presses plus in the formatting toolbar, then types "s"
- **THEN** the text in the editor is drawn one size larger at once, the Post-it is still open, and its text is "Plans"

#### Scenario: The control has no visible word
- **WHEN** a Post-it with no size is selected
- **THEN** the minus, plus and Auto buttons and the field each have an accessible name, the buttons have a tooltip, and the only text of the control is the placeholder of the field

#### Scenario: A press on the control keeps the selection
- **WHEN** a Governance Crew is selected and the user presses its plus button
- **THEN** the Crew is still the only selected shape and its toolbar is still shown

### Requirement: The text size applies to every selected element that carries text

When the selection holds two or more units (see `groups`), the members of a selected group counting as selected elements, and at least one of them carries text, the system SHALL show the text size control in the composition palette (see `selection-composition`), and the control SHALL apply to every selected element that carries text, leaving the others unchanged. The field SHALL show the size those elements share when they all hold the same size; when none holds a size and they are all drawn at the same effective size, the field SHALL be empty with that size as its placeholder; otherwise the field SHALL be empty with the placeholder **—**. A typed value SHALL give that size to every one of them. Minus and plus SHALL step each of them from its own size, or from its own effective size when it holds none, kept within 6 and 200; plus SHALL be disabled only when every one of them is at 200, and minus only when every one is at 6. Auto SHALL remove the size of every one of them and SHALL be shown as pressed when none holds a size. Each of these gestures SHALL be one undo step for the whole selection (see `undo-redo`), and SHALL add none when it changes no element.

#### Scenario: A typed size applies to every selected element
- **WHEN** the user selects a Post-it and a Governance Crew, types 20 in the field of the composition palette and presses Enter
- **THEN** both hold the size 20 and both texts are drawn at 20

#### Scenario: Different sizes show a dash
- **WHEN** the user selects a Post-it with the size 20 and a Post-it with the size 30
- **THEN** the field of the composition palette is empty and its placeholder is "—"

#### Scenario: A shared size is shown
- **WHEN** the user selects two Post-its that both hold the size 20
- **THEN** the field of the composition palette shows 20

#### Scenario: Plus steps each element from its own size
- **WHEN** the user selects a Post-it with the size 20 and a Post-it with the size 30 and presses plus
- **THEN** the first holds the size 21 and the second the size 31

#### Scenario: Auto clears every selected element
- **WHEN** the user selects a Post-it with the size 20 and a Governance Crew with the size 30 and presses Auto
- **THEN** neither holds a size, and both texts are drawn at the size of their kind

#### Scenario: An element without text is left alone
- **WHEN** the user selects a Post-it and an image, types 20 in the field of the composition palette and presses Enter
- **THEN** the Post-it holds the size 20 and the image is unchanged

#### Scenario: No control for a selection without text
- **WHEN** the user selects two images
- **THEN** the composition palette holds no text size control

#### Scenario: The members of a selected group take the size
- **WHEN** a group holds two Post-its, the user selects the group and Shift-clicks a third Post-it, types 18 in the field of the composition palette and presses Enter
- **THEN** the three Post-its hold the size 18

### Requirement: The text size travels with its element

The system SHALL copy the imposed size of an element with it: a copy and paste, a cut and paste and a duplicate SHALL give the new element the size of the original, and an element with no size SHALL be pasted with no size. The size SHALL be saved and opened with the element (see `document-file`).

#### Scenario: Copy and paste keep the size
- **WHEN** a Post-it holding "Plan" has the size 24, the user copies it and pastes it
- **THEN** the pasted Post-it holds the size 24 and "Plan" is drawn at 24 in it

#### Scenario: Duplicate keeps the size
- **WHEN** a Governance Crew has the size 20 and the user duplicates it
- **THEN** the copy holds the size 20

#### Scenario: A pasted element with no size holds none
- **WHEN** the user copies a Post-it that holds no size and pastes it
- **THEN** the pasted Post-it holds no size

### Requirement: The document gives a text size to each family of elements

The system SHALL group the elements that carry text into eleven **text size families**, read from the definition of their kind (see "A definition names the text size family of its kind" in `shape-definitions`): **avatar names** (the name under an avatar, see `avatars`); **Base marker names** (the name below the ring of a Base drawn as a marker, see `base-marker`); **Base and Turf titles** (the label of a Base drawn as a Base and of a Turf); **Crew titles** (the label of every Crew type, the Capability Crew included); **Forum titles**; **Post-its**; **free texts** (a free text in both of its modes, see `free-text`); **free shapes** (the label of an oval, a rectangle, a diamond, a triangle, Start or Subprocess, see `shapes`); **connector labels**; **frame names** (see `frames`); and the **legend** (see `legend`). The labels are free text (V11 in `unfix/02-lire-le-schema.md`) and the names under the avatars and the markers are the names of P5 and B4 (`unfix/02-lire-le-schema.md`, `unfix/17-regles-implicites.md`): a family size is a style choice of the document, never an unFIX rule. The document MAY give each family one size, a whole number of document units from 6 to 200, set in the Properties dialog (see "The Properties dialog sets the text sizes of the document" in `document-properties`); a new document gives none. An element of a family that holds no size of its own SHALL be drawn at the size of its family when the document gives one, by the rule of "The effective text size of an element follows one rule": the element's own size always wins, and a family the document gives no size keeps the behaviour of today. A family size SHALL be fixed and never fitted, exactly as an imposed size (see "An imposed text size is fixed and never fitted"): a Post-it and a free text grow to hold their text at that size, and every other kind draws its text beyond its box, visible and never clipped, on the board and in the exports; the frame names and the legend follow their own rules (see `frames` and `legend`). A new element of a family SHALL take the size of its family as soon as it is created. A Base reduced to a marker SHALL take the size of the Base marker names, and a marker enlarged to a Base the size of the Base and Turf titles. The text size control of the toolbars (see "The text size is chosen with minus, a field, plus and Auto") SHALL show, for an element that holds no size of its own, the effective size as its greyed placeholder, which is the size of its family when the document gives one, and minus and plus SHALL start from it; its Auto button SHALL remove the element's own size, so that the element follows its family again. A family size SHALL never be written on the elements: it stays in the document, and an element keeps holding no size of its own.

#### Scenario: A new document gives no family size
- **WHEN** the user creates a Post-it, a Governance Crew holding "Ops", a rectangle holding "Go" and an avatar named "Alice" in a new document
- **THEN** the Post-it is fitted as before, "Ops" is drawn at 14, "Go" at 16 and "Alice" at 8

#### Scenario: An avatar with its own size keeps it
- **WHEN** an avatar named "Alice" holds the size 20, an avatar named "Bob" holds none, and the user sets the avatar names size to 12 in the Properties dialog and presses Apply
- **THEN** "Alice" is drawn at 20, "Bob" at 12, and "Alice" still holds the size 20 and "Bob" none

#### Scenario: Base and Turf titles at 20 impose 20
- **WHEN** a Strongly Aligned Base holds "Sales" and a Team of Teams Turf holds "Core", and the user sets the Base and Turf titles size to 20 and presses Apply
- **THEN** "Sales" and "Core" are drawn at 20, and neither shape holds a size of its own

#### Scenario: A title too big for its box overflows visibly
- **WHEN** a Team of Teams Turf holds "Customer onboarding and retention" and the user sets the Base and Turf titles size to 60 and presses Apply
- **THEN** the title is drawn at 60 beyond the box of the Turf, visible and not clipped, and the Turf keeps its size

#### Scenario: Crew titles reach every Crew type
- **WHEN** a Value Stream Crew holds "Pay", a Capability Crew holds "Data" and a Regional Forum holds "EU", and the user sets the Crew titles size to 20 and presses Apply
- **THEN** "Pay" and "Data" are drawn at 20, and "EU" is still fitted as before

#### Scenario: Post-its at 30 grow
- **WHEN** a Post-it of the default size holds eight short paragraphs and the user sets the Post-its size to 30 and presses Apply
- **THEN** the text is drawn at 30 and the Post-it is as high as its text needs at 30, higher than before

#### Scenario: A free text takes its family size
- **WHEN** a free text in its auto mode holds "Plan" and the user sets the free texts size to 30 and presses Apply
- **THEN** "Plan" is drawn at 30 and the free text is one line of 30 high

#### Scenario: A new element takes its family size
- **WHEN** the document gives the Post-its the size 30 and the user creates a Post-it and types "Plan"
- **THEN** "Plan" is drawn at 30 and the Post-it holds no size of its own

#### Scenario: The toolbar placeholder shows the family size
- **WHEN** the document gives the Crew titles the size 20 and the user selects a Governance Crew that holds no size
- **THEN** the field of its toolbar is empty, its placeholder is 20, and its Auto button is pressed

#### Scenario: Minus starts from the family size
- **WHEN** the document gives the Crew titles the size 20, a Governance Crew holds no size, and the user selects it and presses minus
- **THEN** the Crew holds the size 19 and its label is drawn at 19

#### Scenario: Auto goes back to the family size
- **WHEN** the document gives the Post-its the size 30, a Post-it holding "Plan" holds the size 24, and the user selects it and presses Auto
- **THEN** the Post-it holds no size and "Plan" is drawn at 30

#### Scenario: A connector label takes its family size
- **WHEN** a connector carries the label "Yes" and the user sets the connector labels size to 20 and presses Apply
- **THEN** "Yes" is drawn at 20

#### Scenario: The export draws the family sizes
- **WHEN** the document gives the avatar names the size 12 and the Crew titles the size 20, an avatar is named "Alice", a Governance Crew holds "Ops", and the user exports the page as SVG
- **THEN** "Alice" is drawn at 12 and "Ops" at 20 in the SVG file

#### Scenario: Both flowchart labels take the Free shapes size
- **WHEN** the user gives Free shapes the size 28 in Document Properties, then creates and labels a Start and Subprocess
- **THEN** both new labels draw at 28 in their normal positions with neither shape holding an individual size

#### Scenario: Default flowchart labels draw at the Free shapes default size
- **WHEN** the document gives Free shapes no size and the user creates and labels a Start, a Subprocess and a rectangle with the same short text
- **THEN** the three labels are drawn at the same size, 16, none of the shapes holds an individual size, and the label of Start is still placed below its circle

#### Scenario: Individual flowchart label sizes override the family
- **WHEN** the user sets size 20 on each new symbol's label, changes Free shapes to 28 in Document Properties and then uses Auto for each label
- **THEN** both labels initially stay at 20, and Auto makes each use 28 and clears its individual size
