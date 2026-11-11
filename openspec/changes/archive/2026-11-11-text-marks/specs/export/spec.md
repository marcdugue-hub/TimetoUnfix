## ADDED Requirements

### Requirement: The marks of a text are exported as drawn

The system SHALL draw the strikethrough and the links of every text (see "Strikethrough" and "Links" in `rich-text`) in an SVG file and in a PNG file as the board draws them, through the one drawing path of the board (see "The file holds the whole drawing and nothing else"): a struck text with a line through its letters in the color of the text, and the text of a link underlined and in `#0470a5`, each with the other marks of the text, the same font size and the same line breaks as on the board. The letters SHALL stay text and the lines SHALL be drawn by the file itself (see "The SVG file is self-contained"). The file SHALL hold no address of a link: the text of a link is kept and its address is not, so that the file holds no reference to the outside. A mark held by a text of any kind SHALL be exported, the label of a connector included.

#### Scenario: The SVG draws the line through
- **WHEN** a Post-it holds `~~Alpha~~ beta` and the user exports an SVG
- **THEN** the file holds the characters "Alpha" and "beta" as text of the Post-it, "Alpha" in an element that the file itself draws with a line through it, and "beta" with no line through it

#### Scenario: The SVG draws a link as underlined blue text without its address
- **WHEN** a Post-it holds `[unFIX](https://unfix.com)` and the user exports an SVG
- **THEN** the file holds the characters "unFIX" in an element that the file itself draws underlined and `#0470a5`, and the file holds no `https:` address and no `unfix.com`

#### Scenario: The PNG draws the line through
- **WHEN** with the shadows switch off a free text holds `~~Alpha     Beta~~` and the user exports a PNG at x2 with the Background on, and then does the same with the free text holding `Alpha     Beta`
- **THEN** in the first image the columns of the gap between "Alpha" and "Beta" hold dark pixels on one row at the height of the letters, and in the second image they hold none

#### Scenario: The PNG draws a link underlined and blue
- **WHEN** with the shadows switch off a free text holds `[unFIX](https://unfix.com)` and the user exports a PNG at x2 with the Background on
- **THEN** the box of the text in the decoded image holds pixels of `#0470a5` within 8 of each channel, among them a row of such pixels under the letters as wide as the word
