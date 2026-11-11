## ADDED Requirements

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
