## MODIFIED Requirements

### Requirement: Pasting what this application did not copy

The system SHALL paste, when the user presses Cmd+V on macOS or Ctrl+V elsewhere (or chooses Paste in the Edit menu of the desktop app) and the clipboard does not hold a copy made by this application, the picture or the text that it holds, in this order of priority: first the application's own marked copy, which keeps priority over both (see "Pasting shapes"), then a picture (see "A picture on the system clipboard is pasted as an image" in `image-import`), then a text. The text SHALL be taken from the `text/html` content of the clipboard when the clipboard carries HTML that is not a copy of code and that gives a text that is not blank, converted as "A pasted HTML keeps the formatting the text format can hold" states; otherwise it SHALL be taken from the `text/plain` content, read as "A pasted Markdown text is read as formatting" states. HTML is a **copy of code** when every character of its text lies inside a `pre` or a `code` element or inside an element whose style keeps the white space (`white-space: pre` or `pre-wrap`), as a code editor writes it: its plain text is then the text. A plain text that is not read as Markdown SHALL be pasted as paragraphs, every character as typed: line breaks (CRLF, CR and LF alike) separate paragraphs and are kept, empty paragraphs between two others are kept, line breaks at the end of the text are dropped. The system SHALL create from a text **one free Text** (see `free-text`, "A free text can be created by pasting a text"). A text of **at most 10 000 characters** SHALL be pasted whole, the characters counted being the Unicode characters that the free Text draws (the markers of the format not counted, each paragraph break counted as one, the line breaks of a plain text normalized to one each); a longer text SHALL be cut after its 10 000th character, keeping the formatting of what is kept, and the system SHALL say so in an alert in the window where the user pasted, in the interface language ("The text was cut to 10 000 characters."), which goes away when the user pastes a text or a picture with success, opens a file or imports an image with success. A text that gives nothing but spaces and line breaks, an empty text, and a clipboard whose HTML gives no text and whose plain text is blank or missing, SHALL be ignored: no shape, no alert, no undo step, the selection kept. The free Text SHALL be centered on the point under the pointer, on the last point where the pointer was over the board, or on the center of the visible board if it has not been over it, as a paste of shapes is; it SHALL replace the selection and be the only selected shape; it SHALL NOT be open for editing. A paste of a text, formatted or not, SHALL be one undo step (see `undo-redo`) and, as a creation, SHALL drop the memory of the cascade of "Pasting the same copy again cascades"; pasting the same text again at the same place SHALL cascade like any other paste of the same content. While a shape is open for editing a paste belongs to the text being edited, whatever the clipboard holds (see "A formatted text pasted into an open text is converted like a paste on the board" in `rich-text`); while a drag, a resize or a brush runs nothing is pasted; and in the laser mode nothing is pasted (see `laser-pointer`, "The board is inert while the mode is on"). The Paste item of the Edit menu of the desktop app SHALL give the page the HTML of the system clipboard as the paste shortcut does, so that the same conversion applies.

#### Scenario: A plain text becomes a free Text under the pointer
- **WHEN** the clipboard holds the text "Plan de la semaine" and the user moves the pointer over an empty place of the board and presses the paste shortcut
- **THEN** one free Text whose text is "Plan de la semaine" is added, its center is the document point under the pointer within one hundredth of a document unit, at any zoom level, and it is the only selected shape

#### Scenario: A pasted text without a pointer on the board uses the center
- **WHEN** the clipboard holds the text "Plan" and the user presses the paste shortcut in a window where the pointer has not been over the board
- **THEN** the center of the new free Text is the center of the visible board

#### Scenario: Line breaks make paragraphs
- **WHEN** the clipboard holds "Un", "Deux" and "Trois" on three lines, with a Windows line break (CRLF) between the first two and a Unix one between the last two, and the user pastes
- **THEN** the free Text holds three paragraphs "Un", "Deux" and "Trois"

#### Scenario: A blank line between paragraphs is kept
- **WHEN** the clipboard holds "Un", an empty line and "Deux", followed by a line break, and the user pastes
- **THEN** the free Text holds three paragraphs "Un", "" and "Deux", and no empty paragraph at the end

#### Scenario: Format characters are pasted as typed
- **WHEN** the clipboard holds, as plain text only, the lines `a # b`, `2 * 3 = 6`, `-tiret`, `++plus++` and `::center:: x`, none of which is a construct of Markdown, and the user pastes
- **THEN** the free Text draws the five lines as typed, with no heading, no bullet, no mark and no alignment, and the text in the document reads back as the same five lines

#### Scenario: A text of 10 000 characters is pasted whole
- **WHEN** the clipboard holds a text of exactly 10 000 characters and the user pastes
- **THEN** the free Text holds all 10 000 characters and no alert is shown

#### Scenario: A longer text is cut with a message
- **WHEN** the clipboard holds a text of 12 000 characters and the user pastes
- **THEN** the free Text holds the first 10 000 characters and an alert says that the text was cut to 10 000 characters

#### Scenario: The cut message is written in the interface language
- **WHEN** the interface is in French and the user pastes a text of 12 000 characters
- **THEN** the alert is written in French

#### Scenario: The cut message goes away
- **WHEN** the alert of a cut text is shown and the user pastes a short text
- **THEN** the alert is no longer shown

#### Scenario: The markers of the format are not counted
- **WHEN** the clipboard holds, as plain text only, `**` followed by 10 000 letters "a" and `**`, and the user pastes
- **THEN** the free Text holds the 10 000 letters in bold and no alert is shown

#### Scenario: A long formatted HTML is cut with a message
- **WHEN** the clipboard holds the HTML `<b>` followed by 12 000 letters "a" and `</b>`, with the same letters as plain text, and the user pastes
- **THEN** the free Text holds the first 10 000 letters in bold, and an alert says that the text was cut to 10 000 characters

#### Scenario: HTML is read for its formatting
- **WHEN** the clipboard holds the HTML `<b>Bonjour</b> <a href="https://example.com">le lien</a>` and the plain text "Bonjour le lien", and the user pastes
- **THEN** the free Text draws "Bonjour" in bold and "le lien" as a link, and its text in the document is `**Bonjour** [le lien](https://example.com)`

#### Scenario: HTML is read as its plain text
- **WHEN** the clipboard holds HTML written by a code editor for the line `const a = 2 * 3;` (a `div` whose style holds `white-space: pre`, with colored spans) and the plain text `const a = 2 * 3;`, and the user pastes
- **THEN** the free Text draws `const a = 2 * 3;` as typed, with no mark, and has no text color and no font of its own

#### Scenario: HTML without plain text pastes its text
- **WHEN** the clipboard holds the HTML `<b>Bonjour</b>` and no plain text, and the user pastes
- **THEN** one free Text is added whose text in the document is `**Bonjour**`

#### Scenario: HTML that gives no text falls back on the plain text
- **WHEN** the clipboard holds the HTML `<img src="https://unfix.com/a.png">` and the plain text "Plan", and the user pastes
- **THEN** one free Text whose text is "Plan" is added and no image is added

#### Scenario: HTML without plain text pastes nothing
- **WHEN** the clipboard holds the HTML `<img src="https://unfix.com/a.png">` and no plain text, a Crew bar is selected and the user pastes
- **THEN** the document is unchanged, the Crew bar is still selected and the history holds no new step

#### Scenario: A blank text pastes nothing
- **WHEN** the clipboard holds three spaces and two line breaks, a Crew bar is selected and the user pastes
- **THEN** the document is unchanged, the Crew bar is still selected, no alert is shown and the history holds no new step

#### Scenario: The application's own copy keeps priority over a picture and a text
- **WHEN** the clipboard holds a copy of a Crew bar made by this application as its plain text, and also a PNG file and the HTML `<b>Plan</b>`, and the user pastes
- **THEN** a Crew bar is added, no image and no free Text is added

#### Scenario: A picture keeps priority over a formatted text
- **WHEN** the clipboard holds a PNG file, the HTML `<b>Plan</b>` and the plain text "Plan", and the user pastes
- **THEN** one image is added and no free Text is added

#### Scenario: A pasted text replaces the selection
- **WHEN** a Base is selected, the clipboard holds the text "Plan" and the user pastes
- **THEN** only the new free Text is selected

#### Scenario: Pasting the same text twice cascades
- **WHEN** the clipboard holds the text "Plan" and the user presses the paste shortcut twice with the pointer resting on the same point of the board
- **THEN** the second free Text is 24 document units right and 24 down from the first one

#### Scenario: A paste of a text resets the cascade of shapes
- **WHEN** the user pastes a copy of a Crew bar twice at the same point, pastes a text at that point, and pastes the Crew bar at that point again
- **THEN** the last Crew bar is at the point with no offset

#### Scenario: A pasted text belongs to the container under its center
- **WHEN** the clipboard holds the text "Plan" and the user pastes with the pointer inside the ellipse of a Base, away from its outline
- **THEN** the new free Text has that Base as its parent

#### Scenario: A formatted paste is one undo step
- **WHEN** the clipboard holds the HTML `<h2>Plan</h2><ul><li><i>Un</i></li></ul>`, the user pastes, presses undo, then presses redo
- **THEN** after the undo the document holds no free Text, and after the redo it holds one free Text whose text is the two lines `**Plan**` and `- *Un*`, and nothing is selected (undo and redo select nothing, see `undo-redo`)

#### Scenario: A paste of a text while a text is open belongs to the open text
- **WHEN** a post-it is open for editing, the clipboard holds the text "Plan" and the user pastes
- **THEN** no free Text is added to the document and the word "Plan" is in the text being edited

#### Scenario: Nothing is pasted in the laser mode
- **WHEN** the laser mode is on, the clipboard holds a text, and the user presses the paste shortcut, then the clipboard holds a PNG file and the user presses it again
- **THEN** no free Text and no image is added, the history holds no new step and no alert is shown

#### Scenario: A formatted text is pasted from the Edit menu of the desktop app
- **WHEN** in the desktop app the system clipboard holds, written by the shell, the HTML `<b>Plan</b>` and the plain text "Plan", and the user chooses Paste in the Edit menu
- **THEN** one free Text is added to the document of the focused window, and its text in the document is `**Plan**`

## ADDED Requirements

### Requirement: A pasted HTML keeps the formatting the text format can hold

The system SHALL convert the HTML of a pasted text into the text format of `rich-text`, keeping what that format can express and nothing else, whatever application wrote the HTML (a web page, Word, Google Docs, Notion, Slack, a Markdown application):

- **Marks.** Bold from `b` and `strong` and from a `font-weight` style of 600 or more, or `bold`; italic from `i` and `em` and from a `font-style: italic` (or `oblique`) style; underline from `u` and from a `text-decoration` style that holds `underline`; strikethrough from `s`, `del` and `strike` and from a `text-decoration` style that holds `line-through`. A style on an element SHALL decide over the tag it is on and over what the element inherits: a `font-weight` under 600 (or `normal`, `lighter`) takes the bold away, a `font-style: normal` takes the italic away, as Google Docs writes a whole copy inside `<b style="font-weight:normal">`. The underline of a text that is also a link SHALL NOT be kept, a link being drawn underlined.
- **Links.** An `a` element whose `href` has the scheme `http`, `https` or `mailto` (in any case) SHALL make its text a link to that address; any other address (another scheme, `javascript:` among them, a relative address, none) SHALL keep the text and drop the link.
- **Paragraphs.** Every block (a paragraph, a `div`, a heading, a list item, a table row, a quote, a `pre`) SHALL start a paragraph, and a `br` SHALL end one. Spaces, tabs and line breaks of the HTML SHALL collapse to one space and be dropped at the start and at the end of a paragraph, as a browser draws them, except inside a `pre` or an element whose style keeps the white space, where every line break makes a paragraph. A non-breaking space SHALL be a space. A block that holds no text SHALL give no paragraph, except an explicitly empty paragraph (a `p` or `div` that holds nothing but a `br`), which SHALL give an empty paragraph between two others; no empty paragraph is kept at the start or at the end.
- **Bulleted lists.** Each `li` of a `ul` SHALL be a bullet item; an item of a list nested in an item SHALL be a bullet item too, at the same level, after the item that holds it. A paragraph that Word writes as an item of a list (its style holds `mso-list`) and whose text starts with a bullet glyph (`·`, `•`, `o`, `§`, `▪`, `-`, `–`) followed by spaces SHALL be a bullet item without the glyph.
- **Numbered lists.** Each `li` of an `ol` SHALL be a plain paragraph that starts with its number, a period and a space (`1. `, `2. `), the numbers counting from the `start` attribute of the list when it is a whole number, else from 1. A Word item whose text starts with a number SHALL keep its text as it is.
- **Headings.** An `h1` to `h6` SHALL be a plain paragraph whose whole text is bold; no heading of `rich-text` is created from a paste.
- **Tables.** A `table` SHALL be flattened: one paragraph per row, the text of its cells joined by an em dash between two spaces (` — `), an empty cell left out and a row with no text giving no paragraph; the rows of the `thead`, and a first row made only of `th` cells, SHALL be header rows, whose whole paragraph is bold. The blocks inside a cell are joined by a space. No table and no shape other than the free Text is created.
- **Dropped.** Colors, fonts, sizes, backgrounds, alignment, classes, ids and every other attribute SHALL be dropped. The content of `script`, `style`, `template`, `noscript`, `head`, `title`, `iframe`, `object`, `embed`, `svg`, `math`, `canvas`, `audio`, `video`, `img`, `picture`, `input`, `select` and `textarea` SHALL be dropped whole; any other element SHALL give its text with the marks above.
- **Characters.** The text of the HTML SHALL be kept as its characters: a character that the format of `rich-text` reads as format (`*`, `#`, `[`, `~`) SHALL be written after a backslash so that it is drawn as typed; the HTML is never read as Markdown.
- **Safety.** The HTML SHALL be read into a document that is never shown, never attached to the page and runs nothing: no script runs, no event handler is called, no image or other resource is requested, and no markup of the source is kept in the document. The conversion SHALL never fail: any HTML gives a text, possibly empty.

#### Scenario: Bold from tags is kept
- **WHEN** the clipboard holds the HTML `<b>Plan</b> de la <strong>semaine</strong>` and the user pastes
- **THEN** the free Text draws "Plan" and "semaine" in bold, and its text in the document is `**Plan** de la **semaine**`

#### Scenario: Italic and underline from tags are kept
- **WHEN** the clipboard holds the HTML `<i>un</i> <em>deux</em> <u>trois</u>` and the user pastes
- **THEN** the text of the free Text in the document is `*un* *deux* ++trois++`

#### Scenario: Strikethrough from tags is kept
- **WHEN** the clipboard holds the HTML `<s>un</s> <del>deux</del> <strike>trois</strike>` and the user pastes
- **THEN** the free Text draws the three words struck through, and its text in the document is `~~un~~ ~~deux~~ ~~trois~~`

#### Scenario: The styles of Google Docs are read
- **WHEN** the clipboard holds the HTML `<b style="font-weight:normal;" id="docs-internal-guid-1"><span style="font-weight:700">Gras</span> <span style="font-style:italic">penché</span> <span style="text-decoration:underline">souligné</span> <span style="text-decoration:line-through">barré</span> normal</b>` and the user pastes
- **THEN** the text of the free Text in the document is `**Gras** *penché* ++souligné++ ~~barré~~ normal`

#### Scenario: A weight under 600 is not bold
- **WHEN** the clipboard holds the HTML `<span style="font-weight:600">a</span> <span style="font-weight:500">b</span> <b><span style="font-weight:400">c</span></b>` and the user pastes
- **THEN** the text of the free Text in the document is `**a** b c`

#### Scenario: Links of the accepted schemes are kept
- **WHEN** the clipboard holds the HTML `<a href="https://unfix.com">unFIX</a> <a href="MAILTO:team@unfix.com">écrire</a> <a href="ftp://unfix.com">ftp</a> <a href="/relatif">rel</a>` and the user pastes
- **THEN** "unFIX" and "écrire" are drawn as links and "ftp" and "rel" as plain text, and the text of the free Text in the document is `[unFIX](https://unfix.com) [écrire](MAILTO:team@unfix.com) ftp rel`

#### Scenario: A link is not underlined twice
- **WHEN** the clipboard holds the HTML `<a href="https://unfix.com"><span style="text-decoration:underline">unFIX</span></a>` and the user pastes
- **THEN** the text of the free Text in the document is `[unFIX](https://unfix.com)`

#### Scenario: A bulleted list gives flat bullets
- **WHEN** the clipboard holds the HTML `<ul><li>Un</li><li>Deux<ul><li>Sous</li></ul></li><li>Trois</li></ul>` and the user pastes
- **THEN** the text of the free Text in the document is the four lines `- Un`, `- Deux`, `- Sous` and `- Trois`, drawn as four bullets at the same indentation

#### Scenario: A numbered list gives numbered lines
- **WHEN** the clipboard holds the HTML `<ol><li>Un</li><li>Deux</li></ol><ol start="7"><li>Sept</li></ol>` and the user pastes
- **THEN** the free Text draws the plain lines "1. Un", "2. Deux" and "7. Sept", with no bullet

#### Scenario: A Word list gives bullets
- **WHEN** the clipboard holds HTML written by Word for a bulleted list of the two items "Un" and "Deux" (paragraphs whose style holds `mso-list` and whose text starts with the glyph `·` and non-breaking spaces) and the user pastes
- **THEN** the text of the free Text in the document is the two lines `- Un` and `- Deux`

#### Scenario: Headings become bold lines
- **WHEN** the clipboard holds the HTML `<h1>Titre</h1><h4>Sous-titre</h4><p>Texte</p>` and the user pastes
- **THEN** the text of the free Text in the document is the three lines `**Titre**`, `**Sous-titre**` and `Texte`, and no line is a heading

#### Scenario: A table is flattened with its header in bold
- **WHEN** the clipboard holds the HTML `<table><thead><tr><th>Équipe</th><th>Rôle</th></tr></thead><tbody><tr><td>Ops</td><td>Run</td></tr><tr><td>Dev</td><td></td></tr></tbody></table>` and the user pastes
- **THEN** the text of the free Text in the document is the three lines `**Équipe — Rôle**`, `Ops — Run` and `Dev`, and no shape other than the free Text is added

#### Scenario: Paragraphs and line breaks of the HTML are kept
- **WHEN** the clipboard holds the HTML `<p>Un</p>`, a line break and two spaces, then `<p>Deux   trois</p><div>quatre<br>cinq</div><p><br></p><p>six</p>`, and the user pastes
- **THEN** the free Text holds the paragraphs "Un", "Deux trois", "quatre", "cinq", "" and "six"

#### Scenario: Colors, fonts, sizes and images are dropped
- **WHEN** the clipboard holds the HTML `<p class="x" style="color:red;font-family:Comic Sans MS;font-size:30px;background:yellow;text-align:center">Plan <img src="https://unfix.com/a.png"> <span style="color:blue">bleu</span> <mark>m</mark></p>` and the user pastes
- **THEN** the text of the free Text in the document is `Plan bleu m`, the free Text has no text color and no font of its own, its paragraph is aligned left, and the document holds no image

#### Scenario: Format characters of the HTML stay characters
- **WHEN** the clipboard holds the HTML `<p>2 * 3 = 6, **pas gras**, # pas un titre, [x](https://unfix.com)</p>` and the user pastes
- **THEN** the free Text draws `2 * 3 = 6, **pas gras**, # pas un titre, [x](https://unfix.com)` as typed, with no mark and no link, and the text in the document reads back as those characters

#### Scenario: A hostile HTML yields a safe text
- **WHEN** the clipboard holds the HTML `<script>window.pwned = 1</script><img src="https://unfix.com/x.png" onerror="window.pwned = 2"><b onclick="window.pwned = 3" onmouseover="window.pwned = 4">gras</b> <a href="javascript:window.pwned = 5">clic</a><style>body { display: none }</style>` and the user pastes, then moves the pointer over the free Text and clicks "clic" with the accelerator key held
- **THEN** the text of the free Text in the document is `**gras** clic` with no link, `window.pwned` is never set, no request for `x.png` is made, the page is still shown, no address is opened, and no element of the board carries an `onclick`, `onerror` or `onmouseover` attribute

#### Scenario: A copy of code is read from its plain text
- **WHEN** the clipboard holds HTML written by VS Code for a Markdown file (a `div` whose style holds `white-space: pre`, with colored spans around `**gras**`) and the plain text `**gras**`, and the user pastes
- **THEN** the free Text draws "gras" in bold, and its text in the document is `**gras**`

### Requirement: A pasted Markdown text is read as formatting

The system SHALL read a pasted plain text (one that is not taken from HTML, see "Pasting what this application did not copy") as Markdown when it holds at least one of these constructs, and SHALL paste it as typed otherwise:

- **Marks.** `**x**` and `__x__` give bold, `*x*` and `_x_` give italic, `~~x~~` gives strikethrough; marks may nest (`***x***` is bold and italic). A delimiter SHALL open only when it is followed by a character that is not a space, SHALL close only when it is preceded by a character that is not a space, and SHALL be at a word boundary: the opening delimiter is not preceded by a letter or a digit and the closing delimiter is not followed by a letter or a digit. A `*` or a `_` that has no match under these rules, such as in `2*3*4`, `a * b` or `snake_case_name`, SHALL stay a character.
- **Links.** `[text](address)` gives a link when the address has the scheme `http`, `https` or `mailto`; with any other address it gives the text alone. An image `![text](address)` SHALL be dropped whole.
- **Bullets.** A line that starts, after any indentation, with `- `, `* ` or `+ ` SHALL be a bullet item; an indented (nested) item SHALL be a flat bullet item, like the others.
- **Numbered lines.** A line that starts, after any indentation, with a whole number, a period and a space SHALL be a plain paragraph that keeps its number as typed, without its indentation.
- **Headings.** A line that starts with one to six `#` and a space SHALL be a plain paragraph whose whole text is bold.
- **Tables.** A line with at least one `|`, followed by a separator line made of `|`, `-`, `:` and spaces with at least one `|` and one `-` in each cell, and the lines with a `|` that follow, SHALL be a table, flattened as the tables of HTML are (see "A pasted HTML keeps the formatting the text format can hold"): the first line is the header row, in bold, the separator line gives no paragraph, the outer `|` of a line are dropped, and a `\|` is a `|` inside a cell.
- **Escapes.** A backslash before a punctuation character of Markdown SHALL give that character as typed.
- **Paragraphs.** Every line SHALL be a paragraph, as for a plain text; the line breaks, the empty lines and the cut follow "Pasting what this application did not copy".

A text that holds a **fenced code block** (a line that starts, after at most three spaces, with three backticks or three tildes), and a text that is **mostly code** (at least half of its lines that are not blank end with `;`, `{` or `}`, or start with a tab or four spaces and are not a bullet or a numbered line), SHALL be pasted as typed, whatever constructs it holds. Underline, alignment and the other markers of the format of `rich-text` are not constructs of Markdown: `++x++` and `::center::` SHALL stay characters.

#### Scenario: Markdown marks are converted
- **WHEN** the clipboard holds the plain text `**gras** __fort__ *penché* _incliné_ ~~barré~~ ***les deux***` and the user pastes
- **THEN** the free Text draws each word with its mark, and its text in the document is `**gras** **fort** *penché* *incliné* ~~barré~~ ***les deux***`

#### Scenario: A Markdown link is converted
- **WHEN** the clipboard holds the plain text `Voir [unFIX](https://unfix.com) et [écrire](mailto:team@unfix.com)` and the user pastes
- **THEN** "unFIX" and "écrire" are drawn as links, and the text in the document is `Voir [unFIX](https://unfix.com) et [écrire](mailto:team@unfix.com)`

#### Scenario: A Markdown link of another scheme keeps its text only
- **WHEN** the clipboard holds the plain text `**Note** [clic](javascript:alert(1))` and the user pastes
- **THEN** the text of the free Text in the document is `**Note** clic`, and "clic" is not a link

#### Scenario: A Markdown image is dropped
- **WHEN** the clipboard holds the plain text `**Plan** ![logo](https://unfix.com/logo.png) fin` and the user pastes
- **THEN** the text of the free Text in the document is `**Plan**  fin` and the document holds no image

#### Scenario: Markdown bullets become flat bullets
- **WHEN** the clipboard holds the lines `- Un`, `* Deux`, `+ Trois` and `    - Sous` and the user pastes
- **THEN** the text of the free Text in the document is the four lines `- Un`, `- Deux`, `- Trois` and `- Sous`, drawn as four bullets at the same indentation

#### Scenario: Markdown numbered lines stay numbered lines
- **WHEN** the clipboard holds the lines `1. Un`, `2. **Deux**` and `   3. Trois` and the user pastes
- **THEN** the free Text draws the plain lines "1. Un", "2. Deux" with "Deux" in bold, and "3. Trois", with no bullet

#### Scenario: Markdown headings become bold lines
- **WHEN** the clipboard holds the lines `# Titre`, `###### Petit` and `#pas-un-titre` and the user pastes
- **THEN** the text of the free Text in the document is the lines `**Titre**`, `**Petit**` and the characters `#pas-un-titre` as typed, and no line is a heading

#### Scenario: A Markdown table is flattened with its header in bold
- **WHEN** the clipboard holds the lines `| Équipe | Rôle |`, `|---|:--:|`, `| Ops | **Run** |` and `| Dev | a \| b |` and the user pastes
- **THEN** the text of the free Text in the document is the three lines `**Équipe — Rôle**`, `Ops — **Run**` and `Dev — a | b`

#### Scenario: An isolated star or underscore is never converted
- **WHEN** the clipboard holds the plain text `**Prix** : 2*3*4 = 24, a * b, snake_case_name et _x` and the user pastes
- **THEN** "Prix" is drawn in bold, and the rest is drawn as typed: `: 2*3*4 = 24, a * b, snake_case_name et _x`

#### Scenario: A backslash escapes a Markdown character
- **WHEN** the clipboard holds the plain text `**gras** et \*étoiles\*` and the user pastes
- **THEN** "gras" is drawn in bold, and "*étoiles*" is drawn with its two stars and in no italic

#### Scenario: A fenced code block is pasted raw
- **WHEN** the clipboard holds the lines "```", `**gras**`, `- point` and "```" and the user pastes
- **THEN** the free Text draws the four lines as typed, with no bold and no bullet

#### Scenario: A text that is mostly code is pasted raw
- **WHEN** the clipboard holds the lines `const a = 2 * 3;`, `if (a) {`, `  **b** = a;` and `}` and the user pastes
- **THEN** the free Text draws the four lines as typed, with no bold

#### Scenario: A text with no Markdown construct is pasted as typed
- **WHEN** the clipboard holds the plain text `Prix: 2*3 et snake_case` and the user pastes
- **THEN** the free Text draws `Prix: 2*3 et snake_case` as typed
