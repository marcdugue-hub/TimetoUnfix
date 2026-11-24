# rich-text Specification

## Purpose
Defines the formatted text of a shape: the text format stored in the file (a dialect inspired by Markdown, owned by the application), the formatting the user can apply with shortcuts and a formatting toolbar, and links. Any shape that carries text uses it; the Post-it is the first (`post-it`).

## Requirements

### Requirement: Text is stored as one string in a Markdown-inspired format

The system SHALL store the text of a shape as one string in `document.json`, written in this format, where a paragraph is a line and lines are separated by a line feed:

| Meaning | Written |
|---|---|
| bold | `**text**` |
| italic | `*text*` |
| underline | `++text++` |
| strikethrough | `~~text~~` |
| heading 1, 2, 3 | `# `, `## `, `### ` at the start of the line |
| bullet item | `- ` at the start of the line |
| link | `[text](url)` |
| alignment | `::left::`, `::center::` or `::right::` at the very start of the line, then a space |

The alignment marker comes first on a line, then the heading or bullet marker, then the text. A line with no alignment marker is aligned left, and the system SHALL NOT write `::left::`. Marks SHALL be written in a fixed order, from the outside to the inside: link, underline, strikethrough, bold, italic. A pair of tildes opens or closes a strikethrough as a pair of plus signs opens or closes an underline, and a single tilde is a character. A character that would otherwise be read as format SHALL be written after a backslash; every tilde of the text SHALL be written `\~`. Every string SHALL be a valid text: a delimiter that has no match, an unknown marker or a stray backslash is read as the characters it is, and reading a text SHALL never fail. A text SHALL be read and written back without loss: what the editor shows after the text is written and read again SHALL be what it showed before. The text stored when the edit session ends SHALL be the text the shape draws and the text the box of `text-box` is fitted to, so that a box that hugs its text is refreshed at the end of the session at the latest (see "A shape without a text box hugs its text" in `text-box`). The canonical form changes the markers and never the letters of the text.

#### Scenario: Bold, italic and underline are written
- **WHEN** the user types "un deux trois", selects "deux", presses the bold shortcut, selects "trois", presses the italic shortcut and the underline shortcut, and leaves the edit mode
- **THEN** the text in the document is `un **deux** ++*trois*++`

#### Scenario: Marks are written in a fixed order
- **WHEN** the user types "mot", selects it, and presses the italic, the bold and the underline shortcuts in any order
- **THEN** the text in the document is `++***mot***++`

#### Scenario: Strikethrough is written
- **WHEN** the user types "un deux trois", selects "deux", presses the strikethrough button of the formatting toolbar, and leaves the edit mode
- **THEN** the text in the document is `un ~~deux~~ trois`

#### Scenario: Strikethrough takes its place in the fixed order
- **WHEN** the user types "mot", selects it, presses the strikethrough button, the italic shortcut, the underline shortcut and the bold shortcut, and leaves the edit mode
- **THEN** the text in the document is `++~~***mot***~~++`

#### Scenario: Headings and bullets are written
- **WHEN** the user writes a heading 1 "Titre", a heading 3 "Sous-titre" and a bullet item "Point", each in its own paragraph, and leaves the edit mode
- **THEN** the text in the document is the three lines `# Titre`, `### Sous-titre` and `- Point`

#### Scenario: Alignment is written at the start of the paragraph
- **WHEN** the user writes a centered paragraph "Au centre", a right-aligned heading 2 "À droite" and a paragraph "À gauche" aligned left, and leaves the edit mode
- **THEN** the text in the document is the three lines `::center:: Au centre`, `::right:: ## À droite` and `À gauche`

#### Scenario: Characters of the format typed as text are kept as text
- **WHEN** the user types the text `2 * 3 ++ 4 [x] \ # - ::fin::` and leaves the edit mode
- **THEN** the editor shows exactly that text with no formatting, and the same after the document is saved and opened again

#### Scenario: Tildes typed as text are kept as text
- **WHEN** the user types the text `~~a~~ ~b \~` and leaves the edit mode
- **THEN** the editor shows exactly that text with no strikethrough, the text in the document is `\~\~a\~\~ \~b \\\~`, and the post-it shows the same characters after the document is saved and opened again

#### Scenario: An empty paragraph is kept
- **WHEN** the user types "a", presses Enter twice, types "b" and leaves the edit mode
- **THEN** the text in the document has three lines, the second one empty, and the editor shows three paragraphs

#### Scenario: A document may hold any string
- **WHEN** a document is opened whose post-it text is `**ouvert, [mal](formé, ++ ::centre:: \`
- **THEN** the document opens, and the post-it shows the characters of that text, with no error

#### Scenario: A malformed strikethrough is read as its characters
- **WHEN** a document is opened whose post-it text is `~~~~ ~~ouvert ~ seul [a](https://unfix.com`
- **THEN** the document opens, and the post-it shows exactly the characters `~~~~ ~~ouvert ~ seul [a](https://unfix.com`, with no strikethrough, no link and no error

#### Scenario: Every mark survives a save and an open
- **WHEN** a document is opened whose post-it text is `~~a~~ [b](https://unfix.com) [++~~***c***~~++](mailto:team@unfix.com)`, and the user saves it and opens the saved file
- **THEN** the `document.json` of the saved file holds that string character for character, and the post-it of the new window draws "a" struck, "b" as a link, and "c" as a link that is also underlined, struck, bold and italic

#### Scenario: A line with the left marker is read as left
- **WHEN** a document is opened whose post-it text is `::left:: Texte`
- **THEN** the post-it shows "Texte" aligned left, and after the user edits and leaves the post-it the written text has no `::left::`

#### Scenario: Markup other than the format is shown as text
- **WHEN** a document is opened whose post-it text is `<b>gras</b> <script>x</script> ![i](a.png)`
- **THEN** the post-it shows those characters as they are, with no bold, no image and nothing run

#### Scenario: Leaving the edit mode fits the box to the stored text
- **WHEN** the user types "Management Team" in the label of a Governance Crew and leaves the edit mode
- **THEN** the document holds that text, the label is drawn with the font size and at the place it had in the editor, and the box of the label hugs the letters of the stored text

### Requirement: Formatting commands and their shortcuts

The system SHALL let the user apply the following formatting to the text of an open post-it, with the platform accelerator key (Cmd on macOS, Ctrl elsewhere): bold (accelerator and B), italic (I), underline (U), heading 1, 2 and 3 (accelerator, Alt and 1, 2, 3), bullet list (accelerator, Shift and 8), align left, center and right (accelerator, Shift and L, E, R). Applying a mark to a selection that has it all SHALL remove it; applying it to a selection that has it in part SHALL give it to all. With a collapsed caret, a mark SHALL apply to the next characters typed. A heading, a bullet or an alignment SHALL apply to every paragraph that the selection touches, and applying a heading or a bullet that the paragraph already has SHALL give back a plain paragraph. Typing `# `, `## `, `### ` or `- ` at the start of an empty or a plain paragraph SHALL turn it into a heading 1, 2, 3 or a bullet item and SHALL consume the marker typed; typing the marks of inline format, such as `**`, SHALL stay plain text. Enter SHALL end the paragraph; Enter in an empty bullet item SHALL turn it into a plain paragraph; Enter after a bullet item SHALL start another bullet item. Shift and Enter SHALL act as Enter. A bullet item SHALL not be nested and a list SHALL not be numbered.

#### Scenario: The bold shortcut toggles
- **WHEN** the user types "mot", selects it, presses the bold shortcut twice and leaves the edit mode
- **THEN** the text in the document is `mot`

#### Scenario: Bold on a mixed selection gives bold to all
- **WHEN** the text is `un **deux**`, the user selects all of it and presses the bold shortcut
- **THEN** the text becomes `**un deux**`

#### Scenario: A mark with a collapsed caret applies to what is typed next
- **WHEN** the user presses the italic shortcut with the caret in an empty post-it, types "ab", presses the italic shortcut again and types "cd"
- **THEN** the text in the document is `*ab*cd`

#### Scenario: A heading by shortcut
- **WHEN** the user types "Titre", presses the shortcut of heading 2, and leaves the edit mode
- **THEN** the text in the document is `## Titre`

#### Scenario: The same heading shortcut gives back a paragraph
- **WHEN** the paragraph is `## Titre` and the user presses the shortcut of heading 2 with the caret in it
- **THEN** the paragraph is `Titre`

#### Scenario: A marker typed at the start of a paragraph makes a heading
- **WHEN** the user types `# Titre` at the start of an empty paragraph
- **THEN** the paragraph is a heading 1 showing "Titre", and the `# ` typed is not in the text

#### Scenario: A marker typed in the middle of a line stays text
- **WHEN** the user types `a # b` in a plain paragraph
- **THEN** the paragraph still shows `a # b`, as plain text

#### Scenario: Inline markers typed stay text
- **WHEN** the user types `**gras**` in a paragraph
- **THEN** the editor shows the characters `**gras**` with no bold

#### Scenario: A bullet by marker
- **WHEN** the user types `- Un` at the start of an empty paragraph, presses Enter, types "Deux", presses Enter twice
- **THEN** the text in the document is `- Un`, `- Deux` and an empty plain line

#### Scenario: A bullet by shortcut applies to every touched paragraph
- **WHEN** the text has three paragraphs, the user selects from the middle of the first to the middle of the third and presses the bullet shortcut
- **THEN** all three paragraphs are bullet items

#### Scenario: Alignment applies to the paragraphs of the selection
- **WHEN** the text has three paragraphs, the user selects the second and the third and presses the center shortcut
- **THEN** the first paragraph has no marker and the other two start with `::center:: `

#### Scenario: Alignment is kept on the next paragraph
- **WHEN** the user centers a paragraph, types "a", presses Enter and types "b"
- **THEN** both paragraphs start with `::center:: `

#### Scenario: Shift Enter acts as Enter
- **WHEN** the user types "a", presses Shift and Enter, and types "b"
- **THEN** the text in the document has two lines, `a` and `b`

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

### Requirement: Links

The system SHALL let the user turn the selected text into a link with the link button of the toolbar, which opens a field for the address. Confirming a non-empty address with Enter SHALL link the selection; confirming an empty address SHALL remove the link from the selection; Escape SHALL close the field and leave the selection as it was. Only the schemes `http`, `https` and `mailto` SHALL be accepted: an address with no scheme SHALL be completed with `https://`, and an address with another scheme (for example `javascript:`) SHALL be refused with the field left open and the text unchanged. A link SHALL be shown underlined and in the Blue strong tone of the shared palette, `#0470a5` (see "The color palette holds three neutrals and twelve hues in a strong and a light tone" in `shape-toolbar`), in the edit mode and outside it, whatever the text color of the shape (see `text-style`). The text of a link SHALL keep every other mark it has (underline, strikethrough, bold, italic), drawn and written inside the link. The address of a link SHALL be kept in the document with its text. In the edit mode, the address of a link SHALL be shown as a tooltip when the pointer rests on the link, and a click on a link with no key held SHALL place the caret as on any other text and SHALL NOT open its address, change the page or ask the host for anything. Pressing a link with the platform accelerator key held SHALL open its address outside the page, through the host (see `docs/decisions/0012-file-format-and-layering.md`, `HostAdapter`); a press without the accelerator key SHALL NOT open it. A link whose scheme is not accepted, read from a document, SHALL be shown as its plain text, and its address SHALL be dropped when the text is written again.

#### Scenario: A link is created
- **WHEN** the user selects "unFIX" in a post-it, presses the link button, types `https://unfix.com` and presses Enter
- **THEN** the text in the document, after leaving the edit mode, is `[unFIX](https://unfix.com)`

#### Scenario: An address with no scheme is completed
- **WHEN** the user links the selection "site" to `exemple.org`
- **THEN** the text in the document is `[site](https://exemple.org)`

#### Scenario: An unsafe address is refused
- **WHEN** the user links the selection "x" to `javascript:alert(1)`
- **THEN** the field stays open, and the text of the post-it has no link

#### Scenario: An empty address removes the link
- **WHEN** the text is `[unFIX](https://unfix.com)`, the user selects the link text, presses the link button, erases the address and presses Enter
- **THEN** the text in the document is `unFIX`

#### Scenario: Escape closes the field only
- **WHEN** the user opens the link field and presses Escape
- **THEN** the field is closed, the post-it is still open and the selection is unchanged

#### Scenario: A link opens with the accelerator key
- **WHEN** a post-it that is not open holds `[unFIX](https://unfix.com)` and the user clicks the link with the Cmd key (Ctrl elsewhere) held
- **THEN** the address `https://unfix.com` is opened outside the page, once

#### Scenario: A plain click does not open the link
- **WHEN** the user clicks the link of a post-it that is not open, with no key held
- **THEN** the post-it is selected and no address is opened

#### Scenario: A link of an unsafe scheme in a document is plain text
- **WHEN** a document is opened whose post-it text is `[clic](javascript:alert(1))`
- **THEN** the post-it shows "clic" with no link, and a click with the accelerator key held opens nothing

#### Scenario: Only http, https and mailto links are kept
- **WHEN** a document is opened whose post-it text is `[a](http://unfix.com) [b](mailto:team@unfix.com) [c](ftp://unfix.com) [d](file:///etc/hosts) [e](data:text/html,x)`, and the user opens the post-it, types "!" at the end and leaves the edit mode
- **THEN** "a" and "b" are drawn as links and "c", "d" and "e" as plain text, and the text in the document is `[a](http://unfix.com) [b](mailto:team@unfix.com) c d e!`

#### Scenario: A link is shown as a link
- **WHEN** a post-it holds `[unFIX](https://unfix.com)`
- **THEN** the text "unFIX" is drawn underlined and `#0470a5`, in the edit mode and outside it

#### Scenario: The text of a link keeps its marks
- **WHEN** a document is opened whose post-it text is `[**un** ~~deux~~](https://unfix.com)`, and the user opens the post-it, types "!" at the end and leaves the edit mode
- **THEN** "un" is drawn bold and "deux" struck through, both underlined and `#0470a5`, in the edit mode and outside it, and the text in the document is `[**un** ~~deux~~](https://unfix.com)~~!~~` (the "!" typed after the link is outside it, a link not being continued, and struck, the strikethrough being continued like the other marks)

#### Scenario: The address of a link is shown on hover in the editor
- **WHEN** a post-it holding `[unFIX](https://unfix.com)` is open for editing and the user rests the pointer on "unFIX"
- **THEN** a tooltip shows `https://unfix.com`

#### Scenario: A click on a link in the editor follows nothing
- **WHEN** a post-it holding `[unFIX](https://unfix.com) fin` is open for editing and the user clicks inside "unFIX" with no key held
- **THEN** the caret is inside "unFIX", the post-it is still open, no address is opened, the page shows the same board, and the text is unchanged

### Requirement: The free text uses the formatting of a post-it

The system SHALL apply every rule of this capability to the free text exactly as to a Post-it: the same stored format, the same formatting commands and shortcuts, the same formatting toolbar anchored to the shape, the same link button and link field, the same keys, the same Enter and Escape behavior and the same undo of the typing inside the session. The shape is recognized by the definition of its kind (see `shape-definitions`), not by its name, so a kind that carries rich text needs no rule of its own. The text of a free text is content and SHALL NOT be translated (see `i18n`).

#### Scenario: The bold shortcut works in a free text
- **WHEN** the user types "un deux" in a free text, selects "deux", presses the bold shortcut, and leaves the edit mode
- **THEN** the text in the document is `un **deux**` and "deux" is drawn in bold

#### Scenario: A heading marker works in a free text
- **WHEN** the user types `# Titre` at the start of the paragraph of a free text
- **THEN** the paragraph is a heading 1 showing "Titre", and the text in the document is `# Titre`

#### Scenario: The toolbar formats a free text
- **WHEN** the user selects "Alpha" in a free text and presses the bold button of the formatting toolbar
- **THEN** the text in the document, after leaving the edit mode, is `**Alpha**`, and the free text stayed open until the user left it

#### Scenario: The formatting toolbar is anchored to a free text
- **WHEN** the user opens a free text for editing
- **THEN** the formatting toolbar is shown above it, inside the board, with the same size on the screen at 100 % and at 200 % zoom

#### Scenario: An address with no scheme is completed in a free text
- **WHEN** the user links the selection "site" of a free text to `exemple.org`
- **THEN** the text in the document is `[site](https://exemple.org)`

#### Scenario: Escape leaves a free text and keeps its text
- **WHEN** the user types "Plan" in an open free text and presses Escape
- **THEN** the edit mode is closed, the free text holds "Plan" and it is still the only selected shape

### Requirement: A turned text is edited in place

The system SHALL edit the text of a shape that carries an angle (see `rotation`) in an editor turned with the shape about its centre, so that the editor covers exactly the turned area the drawing shows, at every zoom level and camera position. The caret and the pointer SHALL agree inside the turned editor: a press on a letter SHALL put the caret at that letter, a drag SHALL select along the turned lines, and the text drawn before and after the edit mode SHALL be the same string with the same font size, the same line breaks and the same formatting as an unrotated shape of the same size. Entering and leaving the edit mode, the keyboard, the growth in height, the font and the text color SHALL be those of `post-it`, `free-text` and `rich-text`, with no rule of their own. The formatting toolbar of a turned text SHALL be anchored to the axis-aligned bounding box of its turned outline, above it or below it inside the board as for an unrotated shape, and SHALL follow the box when the camera moves or the shape turns. A rotation SHALL NOT open, close or change the edit mode.

#### Scenario: A turned text is edited in place
- **WHEN** the user double clicks a free text that holds "Alpha" and carries the angle 30, types "Beta" at once and presses Escape
- **THEN** the free text holds "AlphaBeta", it is still drawn turned by 30 degrees, and the drawn font size is the one the same box gives upright

#### Scenario: The formatting toolbar follows a turned text
- **WHEN** a free text that carries the angle 30 is open for editing
- **THEN** the formatting toolbar is shown above the axis-aligned bounding box of its turned outline, its bottom edge at least 12 screen pixels above the top edge of that box, and the whole toolbar is inside the board

### Requirement: The description of the document uses the formatting of a text

The system SHALL apply every rule of this capability to the description of the document (see
`document-properties`) exactly as to a text of a shape: the same stored format in `document.json`,
the same formatting commands and shortcuts, the same formatting button row (bold, italic,
underline, strikethrough, heading 1, 2 and 3, bullet list, link, and align left, center and right),
the same link button and link field with the same accepted schemes, and the same typing rules for
the `# `, `## `, `### ` and `- ` markers, Enter, Shift and Enter and an empty bullet item. The
description SHALL be read by the codec of the core that reads every text, so that a string read
from a file is shown as the same formatted text and written back without loss. The description
SHALL NOT be given the font sub-menu and the text colour sub-menu of the shape toolbar, which style
a shape (`text-style`) and have no field in the document for a text that belongs to no shape. The
description SHALL have no font size and SHALL be content: it SHALL NOT be translated (`i18n`).

#### Scenario: The description is stored in the format of a text
- **WHEN** the user writes "Plan" in the Description, selects it, presses the bold shortcut, presses Apply, saves and reads `document.json`
- **THEN** the description of the document is `**Plan**`

#### Scenario: A marker typed at the start of a description paragraph makes a heading
- **WHEN** the user types `# Plan` at the start of an empty paragraph of the Description, presses Apply, saves and reads `document.json`
- **THEN** the description of the document is `# Plan`, and the `# ` typed is not part of its letters

#### Scenario: A bullet by marker works in the description
- **WHEN** the user types `- Un` at the start of an empty paragraph of the Description, presses Enter, types "Deux", presses Enter twice, presses Apply and saves
- **THEN** the description of the document is `- Un`, `- Deux` and an empty line, and no list is nested

#### Scenario: An unsafe address is refused in the description
- **WHEN** the user selects "x" in the Description, presses the link button, types `javascript:alert(1)` and presses Enter, and presses Apply
- **THEN** the field stays open with the dialog, and the description of the document has no link

#### Scenario: The description of a file is written back unchanged
- **WHEN** a file whose description is `un **deux** ++**trois**++` is opened, the dialog is opened and applied without a change, and the document is saved again
- **THEN** the new `document.json` holds the same description string, character for character

#### Scenario: A struck description of a file is written back unchanged
- **WHEN** a file whose description is `~~ancien~~ [plan](https://unfix.com)` is opened, the dialog is opened and applied without a change, and the document is saved again
- **THEN** the Description shows "ancien" struck through and "plan" as a link, and the new `document.json` holds the same description string, character for character

### Requirement: The formatting toolbar offers the vertical alignment of a label

The system SHALL add to the formatting toolbar of an open label of a kind that offers the vertical alignment (a Base, a Turf, a Crew, a Forum, see `text-style` and `shape-definitions`) a group of three buttons, **top**, **middle** and **bottom**, after the buttons that align left, center and right and a divider. The group SHALL carry `data-testid="text-valign"` and the role `group` with an accessible name, and the buttons SHALL carry `data-testid="text-valign-top"`, `"text-valign-middle"` and `"text-valign-bottom"`, contain no visible word, show a pictogram each (see `assets/README.md`), have a tooltip and an accessible name in the language of the interface (see `i18n`), and expose the effective alignment of the shape with `aria-pressed`: exactly one of the three SHALL be pressed. The group SHALL NOT be shown for a Post-it, a free text, the name of an avatar, a Base drawn as a marker, nor for the description of the document. Pressing a button SHALL give the alignment to the shape at once, as one undo step (see `undo-redo`), SHALL show it in the open editor without closing the edit mode and without changing the text, the selection or the caret, and SHALL NOT change the size or the place of the toolbar. Each button SHALL be reachable with Tab and operable with Enter or Space, like the other buttons of the toolbar. The group SHALL disappear with the toolbar when the edit mode closes. The alignment SHALL be kept when the label is opened again.

#### Scenario: The control is shown for a Crew, a Forum, a Turf and a Base
- **WHEN** the user opens for editing, in turn, a Governance Crew, a Regional Forum, a Turf and a Strongly Aligned Base
- **THEN** the toolbar of each holds the vertical alignment group with its three buttons, after the buttons that align left, center and right

#### Scenario: The control is not shown for a Post-it or a free text
- **WHEN** the user opens a Post-it and then a free text for editing
- **THEN** neither toolbar holds the vertical alignment group

#### Scenario: The control is not shown for the name of an avatar or a marker
- **WHEN** the user opens the name of an avatar and the name of a Base drawn as a marker for editing
- **THEN** neither toolbar holds the vertical alignment group

#### Scenario: The top button is pressed by default
- **WHEN** the user opens a Turf with no vertical alignment for editing
- **THEN** the top button is shown as pressed and the middle and bottom buttons are not

#### Scenario: A button gives the alignment and keeps the edit
- **WHEN** the user opens a Turf holding "Field", selects the word, and presses the bottom button
- **THEN** the bottom button is pressed, the text is drawn at the bottom of its area, "Field" is still selected, the Turf is still open and its text is still "Field"

#### Scenario: One press changes the pressed button
- **WHEN** the user presses the middle button, then the bottom button, then the top button of an open Turf
- **THEN** after each press that button is the only one shown as pressed

#### Scenario: The toolbar keeps its place
- **WHEN** the user opens a Strongly Aligned Base, notes the box of the toolbar, and presses the bottom button
- **THEN** the toolbar has the same box as before

#### Scenario: The alignment is kept when the label is opened again
- **WHEN** the user gives a Crew the middle alignment, leaves the edit mode and opens the label again
- **THEN** the middle button is the only one shown as pressed

#### Scenario: The buttons are operated with the keyboard
- **WHEN** the user opens a Turf, presses Tab until the bottom button has the focus, and presses Enter
- **THEN** the bottom button is pressed, the text is drawn at the bottom of its area and the Turf is still open

#### Scenario: The description of the document has no vertical alignment
- **WHEN** the user opens the description of the document in the Properties dialog
- **THEN** its formatting row holds no vertical alignment group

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

### Requirement: Strikethrough

The system SHALL let the user strike through the text of an open text with the strikethrough button of the formatting toolbar (see "A formatting toolbar while editing"), which carries `data-testid="toolbar-strike"` (`properties-strike` in the Description of `document-properties`), contains no visible word, shows a pictogram (see `assets/README.md`), and has an accessible name and a tooltip in the language of the interface: "Strikethrough" in English and "Barré" in French (see `i18n`). The button SHALL follow the rules of the other mark buttons: pressed on a selection that is struck all through it SHALL remove the strikethrough, pressed on a selection that is struck in part it SHALL strike it all, and pressed with a collapsed caret it SHALL apply to the next characters typed; it SHALL be shown pressed when the whole selection, or the caret, is struck. The strikethrough SHALL have **no keyboard shortcut**: the accelerator key with Shift and S SHALL stay Save As (see `document-file`) and the accelerator key with Shift and X SHALL stay Export (see `export`), also while a text is open, and typing `~~` around a word SHALL stay plain text. A struck text SHALL be drawn with a line through its letters, in the color of the text (the color of the link for the text of a link), in the edit mode and outside it, with the same font size and the same line breaks as the same text not struck: the line takes no room. Striking text is part of the edit session: while the text is open, the undo and redo shortcuts SHALL take the strikethrough off and give it back as they do for the typing, and once the session is closed it SHALL be undone and redone with the session as one step (see "Editing text and resizing are undo steps" in `undo-redo`). The strikethrough SHALL be offered for every text that has the full formatting toolbar — a Post-it, a free text, the label of a Base, a Turf, a Crew, a Forum and a free shape, and the description of the document — and a text that holds a strikethrough SHALL draw it wherever it is shown, the label of a connector included, whose short toolbar has no strikethrough button (see "The label of a connector has a short formatting toolbar").

#### Scenario: The strikethrough button strikes the selection
- **WHEN** the user types "un deux" in an open post-it, selects "deux", presses the strikethrough button and leaves the edit mode
- **THEN** the text in the document is `un ~~deux~~`, and "deux" is drawn with a line through it and "un" without

#### Scenario: The strikethrough button toggles
- **WHEN** the user types "mot", selects it, presses the strikethrough button twice and leaves the edit mode
- **THEN** the text in the document is `mot`

#### Scenario: Strikethrough on a mixed selection strikes all
- **WHEN** the text is `un ~~deux~~`, the user selects all of it and presses the strikethrough button
- **THEN** the text becomes `~~un deux~~`

#### Scenario: The strikethrough button with a collapsed caret strikes what is typed next
- **WHEN** the user opens an empty post-it, presses the strikethrough button, types "ab", presses the strikethrough button again, types "cd" and leaves the edit mode
- **THEN** the text in the document is `~~ab~~cd`

#### Scenario: The strikethrough button shows the format
- **WHEN** the text is `~~Alpha~~ beta`, and the user puts the caret inside "Alpha", then selects "Alpha", then selects "beta"
- **THEN** the strikethrough button is pressed with the caret in "Alpha", pressed with "Alpha" selected, and not pressed with "beta" selected

#### Scenario: The strikethrough button has a pictogram and a name
- **WHEN** the user opens a post-it for editing with the interface in English, then switches the interface to French
- **THEN** the strikethrough button shows a pictogram and no visible word, and its accessible name and its tooltip are "Strikethrough", then "Barré"

#### Scenario: No shortcut strikes the text
- **WHEN** the user types "mot" in an open post-it, selects it, and presses the accelerator key with Shift and S
- **THEN** the Save As command runs as `document-file` says, and the text in the document is `mot`, with no strikethrough

#### Scenario: The line through is drawn in the editor and on the board
- **WHEN** a post-it holds `~~Alpha~~ beta`, the user opens it for editing and then leaves the edit mode
- **THEN** "Alpha" is drawn with a line through it and "beta" without, in the editor and on the board, with the same font size and the same line breaks in both

#### Scenario: Strikethrough does not change the fit
- **WHEN** two Post-its of the same size hold the same long text, the text of one struck through all along
- **THEN** both are drawn at the same font size, with the same line breaks

#### Scenario: Undo inside the session takes the strikethrough off
- **WHEN** the user types "mot" in an open post-it, selects it, presses the strikethrough button, presses the undo shortcut, then the redo shortcut
- **THEN** after the undo "mot" is not struck and the post-it is still open, and after the redo "mot" is struck again

#### Scenario: A session that strikes is one undo step
- **WHEN** a post-it holds "mot", the user opens it, selects "mot", presses the strikethrough button, leaves the edit mode, presses undo and then redo
- **THEN** after the undo the text in the document is `mot`, and after the redo it is `~~mot~~`

#### Scenario: A free text and a label are struck through
- **WHEN** the user strikes "Ops" in a free text and in the label of a Governance Crew with the strikethrough button, and leaves each edit mode
- **THEN** the text of each in the document is `~~Ops~~`, and each draws "Ops" with a line through it

#### Scenario: The label of a connector draws a strikethrough it holds
- **WHEN** a document is opened whose connector carries the text `::center:: ~~Yes~~`, and the user opens its label
- **THEN** "Yes" is drawn struck through on the line and in the editor, and the short toolbar of the label holds no strikethrough button

### Requirement: A formatted text pasted into an open text is converted like a paste on the board

The system SHALL convert a text pasted with the paste shortcut (or the Paste item of the Edit menu of the desktop app) into a text open for editing — a Post-it, a free text, the label of a shape, the label of a connector, and the description of the document — by the same rules as a text pasted on the board: the source is the HTML of the clipboard or its plain text, chosen and converted as "Pasting what this application did not copy", "A pasted HTML keeps the formatting the text format can hold" and "A pasted Markdown text is read as formatting" in `clipboard` state, so that the same clipboard gives the same paragraphs, the same marks and the same links in an open text as in the free Text of a paste on the board. The pasted text SHALL replace the selection, or be inserted at the caret; its first paragraph SHALL continue the paragraph of the caret and its last paragraph SHALL be continued by the rest of that paragraph, its other paragraphs being paragraphs of their own; a pasted paragraph SHALL take the alignment that a new paragraph of that text takes (see `text-style` and the kind of the shape), and the pasted characters SHALL carry their own marks only, not the marks active at the caret. Two exceptions SHALL keep what the clipboard holds as it is: a part of a text copied inside an open text of this application, in this window or another, SHALL be pasted as the editor holds it, headings, bullets, alignment and marks included (see "A copy keeps the marks of a text" in `clipboard`), and a copy of shapes made by this application SHALL be pasted as its plain text, as typed. A paste into an open text SHALL NOT be cut at 10 000 characters and SHALL show no alert. A paste is part of the edit session: while the text is open, the undo shortcut SHALL take off the whole pasted text in one step and keep what was typed before it, the redo shortcut SHALL give it back, and once the session is closed the paste SHALL be undone and redone with the session as one step (see "Editing text and resizing are undo steps" in `undo-redo`). The name of an avatar, which is a plain text, SHALL keep its plain paste: no mark, and a line break becomes a space.

#### Scenario: A formatted HTML pasted into an open post-it keeps its marks
- **WHEN** a post-it holding "Avant " is open with the caret at the end, the clipboard holds the HTML `<b>gras</b> et <a href="https://unfix.com">lien</a>`, the user pastes and leaves the edit mode
- **THEN** the text of the post-it in the document is `Avant **gras** et [lien](https://unfix.com)`

#### Scenario: A Markdown text pasted into an open free text is converted
- **WHEN** an empty free text is open, the clipboard holds the lines `- **Un**` and `- Deux` as plain text only, the user pastes and leaves the edit mode
- **THEN** the text of the free text in the document is the two lines `- **Un**` and `- Deux`

#### Scenario: A paste on the board and a paste into an open text give the same text
- **WHEN** the clipboard holds the HTML `<h2>Plan</h2><ul><li><b>Un</b></li><li><a href="https://unfix.com">Deux</a></li></ul><table><tr><th>A</th><th>B</th></tr><tr><td>1</td><td>2</td></tr></table>`, the user pastes it on the board, then opens an empty post-it, pastes it into the post-it and leaves the edit mode
- **THEN** the text of the free Text and the text of the post-it in the document are the same string, the lines `**Plan**`, `- **Un**`, `- [Deux](https://unfix.com)`, `**A — B**` and `1 — 2`

#### Scenario: A code text pasted into an open text stays raw
- **WHEN** a post-it is open, the clipboard holds the lines "```", `**gras**` and "```" as plain text only, the user pastes and leaves the edit mode
- **THEN** the post-it draws the three lines as typed, with no bold

#### Scenario: Pasted paragraphs take the alignment of the text
- **WHEN** the label of a Turf, empty, is open for editing, the clipboard holds the HTML `<p>Un</p><p>Deux</p>`, the user pastes and leaves the edit mode
- **THEN** the text of the Turf in the document is the two lines `::center:: Un` and `::center:: Deux`

#### Scenario: The marks at the caret are not given to the pasted text
- **WHEN** an empty post-it is open, the user presses the bold shortcut with a collapsed caret, the clipboard holds the plain text "Plan", the user pastes and leaves the edit mode
- **THEN** the text of the post-it in the document is `Plan`

#### Scenario: A copy made inside a text keeps its headings and alignment
- **WHEN** a post-it holding the lines `::center:: # Titre` and `- ~~Point~~` is open for editing, the user selects all its text, presses the copy shortcut, leaves the edit mode, opens an empty post-it, presses the paste shortcut and leaves the edit mode
- **THEN** the second post-it holds the lines `::center:: # Titre` and `- ~~Point~~`, and the first one is unchanged

#### Scenario: A paste into an open text is one undo step
- **WHEN** a post-it is open, the user types "Avant ", waits, pastes the HTML `<b>gras</b><p>suite</p>`, presses the undo shortcut, then the redo shortcut
- **THEN** after the undo the post-it is still open and holds "Avant " alone, and after the redo it holds "Avant " followed by "gras" in bold and the paragraph "suite"

#### Scenario: A paste into an open text is undone with its session
- **WHEN** a post-it holding "Plan" is open, the user selects all its text, pastes the HTML `<i>Plan</i>`, leaves the edit mode, presses undo and then redo
- **THEN** after the undo the text of the post-it in the document is `Plan`, and after the redo it is `*Plan*`

#### Scenario: A formatted paste into the description is converted
- **WHEN** the user opens the Properties dialog, puts the caret in the empty Description, pastes the HTML `<b>Plan</b> <s>ancien</s>`, presses Apply and saves
- **THEN** the description of the document is `**Plan** ~~ancien~~`

#### Scenario: The name of an avatar keeps a plain paste
- **WHEN** the name of an avatar is open for editing and empty, the clipboard holds the HTML `<b>Ana</b>` and the plain text "Ana", and the user pastes and leaves the edit mode
- **THEN** the name of the avatar is "Ana", with no mark
