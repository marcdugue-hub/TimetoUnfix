# Spec Delta

## ADDED Requirements

### Requirement: The fill of a Post-it travels in the file

The system SHALL write the color of a Post-it (see "A Post-it takes one of six colors" in
`post-it`) in `document.json`, in the `fill` field that already holds the fill of a Base (see "The
fill of a Base travels in the file"), and SHALL write that field only when the Post-it holds a
color: a Post-it left in the default yellow of its kind SHALL be written with no `fill` field, so
that a document without a colored Post-it is written exactly as before this change and the format
version stays 1. The field SHALL be read back character for character, so that a color the palette
does not offer, written by another version or by hand, is kept as written and drawn with its
darker border. A file written before this change SHALL open with every Post-it in the default
yellow of its kind, drawn as it is today. The field SHALL NOT change the kind, the position, the
size, the angle, the text, the font, the text color, the parent or the place in the paint order of
the Post-it. Saving SHALL stay repeatable: two saves of the same document at the same time SHALL
give the same bytes, with or without a color.

#### Scenario: A Post-it color survives a save and an open
- **WHEN** the user gives a Post-it holding a text the Blue color, saves, and a fresh page opens the file
- **THEN** the Post-it of the new window is drawn `#bfdcf5` with a border darker than it, still holds the color, and the Blue swatch is pressed when its color palette is shown

#### Scenario: A Post-it with no color writes no fill field
- **WHEN** the user creates a Post-it, writes a text, saves, and reads `document.json` of the file
- **THEN** the shape of the Post-it has no `fill` field, and the clock being fixed, two saves of that document at the same time are byte for byte identical

#### Scenario: A file without a Post-it color opens in the default yellow
- **WHEN** a `.ttufx` file whose Post-it holds no `fill` field is opened and saved again
- **THEN** the Post-it is drawn `#fff3a0` with the border `#d9c24a` of its kind, and the saved file holds no `fill` field for it

#### Scenario: A color read from a file is kept and drawn
- **WHEN** a `.ttufx` file whose Post-it holds the fill `#123456` is opened and saved again
- **THEN** the Post-it is drawn `#123456` with a border darker than it, and the saved `document.json` still holds that value

#### Scenario: Saving a colored Post-it is repeatable
- **WHEN** the clock is fixed and the same document with a blue Post-it is saved twice
- **THEN** the two files are byte for byte identical
