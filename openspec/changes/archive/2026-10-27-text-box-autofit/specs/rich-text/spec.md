# Spec Delta

## MODIFIED Requirements

### Requirement: Text is stored as one string in a Markdown-inspired format

The system SHALL store the text of a shape as one string in `document.json`, written in this format, where a paragraph is a line and lines are separated by a line feed:

| Meaning | Written |
|---|---|
| bold | `**text**` |
| italic | `*text*` |
| underline | `++text++` |
| heading 1, 2, 3 | `# `, `## `, `### ` at the start of the line |
| bullet item | `- ` at the start of the line |
| link | `[text](url)` |
| alignment | `::left::`, `::center::` or `::right::` at the very start of the line, then a space |

The alignment marker comes first on a line, then the heading or bullet marker, then the text. A line with no alignment marker is aligned left, and the system SHALL NOT write `::left::`. Marks SHALL be written in a fixed order, from the outside to the inside: link, underline, bold, italic. A character that would otherwise be read as format SHALL be written after a backslash. Every string SHALL be a valid text: a delimiter that has no match, an unknown marker or a stray backslash is read as the characters it is, and reading a text SHALL never fail. A text SHALL be read and written back without loss: what the editor shows after the text is written and read again SHALL be what it showed before. The text stored when the edit session ends SHALL be the text the shape draws and the text the box of `text-box` is fitted to, so that a box that hugs its text is refreshed at the end of the session at the latest (see "A shape without a text box hugs its text" in `text-box`). The canonical form changes the markers and never the letters of the text.

#### Scenario: Bold, italic and underline are written
- **WHEN** the user types "un deux trois", selects "deux", presses the bold shortcut, selects "trois", presses the italic shortcut and the underline shortcut, and leaves the edit mode
- **THEN** the text in the document is `un **deux** ++*trois*++`

#### Scenario: Marks are written in a fixed order
- **WHEN** the user types "mot", selects it, and presses the italic, the bold and the underline shortcuts in any order
- **THEN** the text in the document is `++***mot***++`

#### Scenario: Headings and bullets are written
- **WHEN** the user writes a heading 1 "Titre", a heading 3 "Sous-titre" and a bullet item "Point", each in its own paragraph, and leaves the edit mode
- **THEN** the text in the document is the three lines `# Titre`, `### Sous-titre` and `- Point`

#### Scenario: Alignment is written at the start of the paragraph
- **WHEN** the user writes a centered paragraph "Au centre", a right-aligned heading 2 "À droite" and a paragraph "À gauche" aligned left, and leaves the edit mode
- **THEN** the text in the document is the three lines `::center:: Au centre`, `::right:: ## À droite` and `À gauche`

#### Scenario: Characters of the format typed as text are kept as text
- **WHEN** the user types the text `2 * 3 ++ 4 [x] \ # - ::fin::` and leaves the edit mode
- **THEN** the editor shows exactly that text with no formatting, and the same after the document is saved and opened again

#### Scenario: An empty paragraph is kept
- **WHEN** the user types "a", presses Enter twice, types "b" and leaves the edit mode
- **THEN** the text in the document has three lines, the second one empty, and the editor shows three paragraphs

#### Scenario: A document may hold any string
- **WHEN** a document is opened whose post-it text is `**ouvert, [mal](formé, ++ ::centre:: \`
- **THEN** the document opens, and the post-it shows the characters of that text, with no error

#### Scenario: A line with the left marker is read as left
- **WHEN** a document is opened whose post-it text is `::left:: Texte`
- **THEN** the post-it shows "Texte" aligned left, and after the user edits and leaves the post-it the written text has no `::left::`

#### Scenario: Markup other than the format is shown as text
- **WHEN** a document is opened whose post-it text is `<b>gras</b> <script>x</script> ![i](a.png)`
- **THEN** the post-it shows those characters as they are, with no bold, no image and nothing run

#### Scenario: Leaving the edit mode fits the box to the stored text
- **WHEN** the user types "Management Team" in the label of a Governance Crew and leaves the edit mode
- **THEN** the document holds that text, the label is drawn with the font size and at the place it had in the editor, and the box of the label hugs the letters of the stored text
