## MODIFIED Requirements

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

### Requirement: A formatting toolbar while editing

The system SHALL show a formatting toolbar for as long as a post-it is open for editing, whether the caret is collapsed or some text is selected. The toolbar SHALL be anchored to the open post-it, centered above its top edge, or below its bottom edge when there is no room above, SHALL stay inside the visible board, SHALL follow the post-it when the camera moves, and SHALL keep a constant size on the screen whatever the zoom. It SHALL offer the Font and the Text color sub-menus of `text-style`, in this order and before the marks, then bold, italic, underline, strikethrough, heading 1, 2 and 3, bullet list, link, and align left, center and right; each mark, heading, bullet, link and alignment button that has a shortcut SHALL have the same effect as its shortcut, the strikethrough button, which has none, SHALL have the effect that "Strikethrough" gives it, and every button SHALL have a tooltip in the language of the interface. The two sub-menus SHALL open in the secondary palette of "Every sub-menu of a toolbar opens in a secondary palette" in `shape-toolbar`, above the toolbar and below it when there is no room above, so that opening one SHALL NOT change the size or the place of the toolbar. With a selection a button SHALL act on the selection; with a collapsed caret a mark button SHALL apply to the next characters typed, and a heading, bullet or alignment button SHALL apply to the paragraph of the caret. The link button SHALL be disabled while no text is selected. A button SHALL show that it is pressed when the whole selection, or the caret, has that format. Pressing a button SHALL NOT close the edit mode and SHALL NOT change the text or the selection. Choosing a font or a text color SHALL give it to the shape at once and SHALL show it in the open editor without closing the edit mode, without changing the text, the selection or the caret. The toolbar SHALL disappear when the edit mode closes.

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

## ADDED Requirements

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
