## MODIFIED Requirements

### Requirement: A free text can be created by pasting a text

The system SHALL create a free Text when the user pastes a text that this application did not copy (see "Pasting what this application did not copy" in `clipboard`, which states the source, the paragraphs, the limit of 10 000 characters, the place and the priorities). The free Text SHALL be a free text like the one the Text tile creates (see "A free text is a contained shape with no fill and no outline"): **200 document units wide** in the auto mode, paragraphs aligned left, drawn in `#1f1f1f`, with no fill, no outline, no text color and no font of its own. Its **height SHALL be the height of the wrapped text** at that width, as it is drawn with its formatting, one line (20.8 units) at least, as the auto mode states (see "In the auto mode the text wraps and the height follows it"), so that no line of the pasted text is cut and no empty band is left. Its text SHALL be the pasted text converted as `clipboard` states ("A pasted HTML keeps the formatting the text format can hold" and "A pasted Markdown text is read as formatting"): it SHALL hold the bold, italic, underline, strikethrough, links and bullet items that the conversion gives, and no heading and no alignment; every other character SHALL be kept as typed, a character that the text format reads as format (`#`, `-` at the start of a line, `*`, `+`, `~`, `[`, `` ` ``, `\`, `:`) being written after a backslash in the document so that it is drawn and read back as the character it is (see `rich-text`). A plain text that is not read as Markdown SHALL give lines with no heading, no bullet, no mark, no link and no alignment. The free Text SHALL be contained by the topmost container whose outline holds its center, or by none, and drawn in front of every other kind, as a free text created by a click is (see `shape-lifecycle`). It SHALL be selected, the tool SHALL be left as it was, and it SHALL NOT be open for editing: a double click, or Enter, opens it as for any free text. A free Text left by the paste SHALL be kept, and one undo step SHALL remove it (see `undo-redo`).

#### Scenario: A pasted free Text is 200 wide and as high as its text
- **WHEN** the user pastes a text of three short lines
- **THEN** the free Text is 200 wide and 62.4 units high, three lines of 20.8, and every line lies inside the box

#### Scenario: A pasted long paragraph wraps at 200
- **WHEN** the user pastes one paragraph of forty words
- **THEN** the free Text is 200 wide, no word is cut in the middle, the text is drawn on several lines and the height of the free Text holds them all

#### Scenario: A pasted text is left aligned and dark grey
- **WHEN** the user pastes the text "Plan"
- **THEN** the drawn line starts at the left edge of the box, its color is `#1f1f1f`, and the free Text has no fill, no outline, no text color and no font of its own

#### Scenario: A pasted formatted text is drawn with its formatting
- **WHEN** the user pastes the plain text made of the lines `# Plan`, `- **Un**` and `- [Deux](https://unfix.com)`
- **THEN** the free Text draws "Plan" in bold on a plain line, then two bullets, "Un" in bold and "Deux" as a link, every line lies inside the box, and the height of the free Text holds the three lines with no empty band

#### Scenario: A pasted free Text is not open for editing
- **WHEN** the user pastes the text "Plan"
- **THEN** the free Text is selected, no text edit session is open, and the keyboard focus is not in a text

#### Scenario: A pasted free Text opens for editing on a double click
- **WHEN** the user pastes the text "Plan" and double clicks the free Text
- **THEN** a text edit session opens on it with the text "Plan"

#### Scenario: A pasted free Text is in front of the other kinds
- **WHEN** a document holds a Post-it and the user pastes a text with the pointer over it
- **THEN** the free Text is after the Post-it in the paint order, and a click on the overlapping part selects the free Text

#### Scenario: A pasted free Text follows the Turf under its center
- **WHEN** the user pastes a text with the pointer over a Turf, then drags the Turf 100 pixels to the right
- **THEN** the free Text has the Turf as its parent and has moved 100 document units with it

#### Scenario: A pasted free Text outside every container has no parent
- **WHEN** the user pastes a text on an empty board
- **THEN** the free Text has no parent
