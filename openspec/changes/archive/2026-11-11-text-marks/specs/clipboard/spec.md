## ADDED Requirements

### Requirement: A copy keeps the marks of a text

The system SHALL keep the strikethrough and the links of the text of a shape (see "Strikethrough" and "Links" in `rich-text`) in every duplicate, copy and paste of shapes, like the rest of its text: the text of a copy SHALL be the text of its original, character for character, the text of the clipboard SHALL hold it so, and a pasted shape SHALL draw the line through and the links as its original does. A copy SHALL NOT change the text of its original. While a text is open for editing, a part of it copied with the copy shortcut and pasted with the paste shortcut into a text open for editing, the same or another, in the same window, SHALL keep its strikethrough and its links with their addresses, and the pasted text SHALL be written in the format of `rich-text` when the edit session ends; a link of a scheme that `rich-text` does not accept SHALL keep its text and lose its address.

#### Scenario: A duplicate keeps the marks
- **WHEN** a Post-it holds `~~Plan~~ [unFIX](https://unfix.com)` and the user selects it and presses the duplicate shortcut
- **THEN** the copy holds the text `~~Plan~~ [unFIX](https://unfix.com)`, and draws "Plan" struck through and "unFIX" underlined and `#0470a5`

#### Scenario: The copy holds the marks
- **WHEN** a Post-it holds `~~Plan~~ [unFIX](https://unfix.com)` and the user selects it and presses the copy shortcut
- **THEN** the text on the clipboard holds the text `~~Plan~~ [unFIX](https://unfix.com)` for the Post-it

#### Scenario: A pasted shape keeps the marks
- **WHEN** the user copies a Post-it holding `~~Plan~~ [unFIX](https://unfix.com)` and presses the paste shortcut on the board
- **THEN** the pasted Post-it holds the text `~~Plan~~ [unFIX](https://unfix.com)`, draws "Plan" struck through and "unFIX" underlined and `#0470a5`, and the original is unchanged

#### Scenario: Formatted text copied inside a text keeps its marks
- **WHEN** a Post-it holding `~~Plan~~ [unFIX](https://unfix.com)` is open for editing, the user selects all its text, presses the copy shortcut, leaves the edit mode, opens an empty Post-it, presses the paste shortcut and leaves the edit mode
- **THEN** the second Post-it holds the text `~~Plan~~ [unFIX](https://unfix.com)`, and the first one is unchanged
