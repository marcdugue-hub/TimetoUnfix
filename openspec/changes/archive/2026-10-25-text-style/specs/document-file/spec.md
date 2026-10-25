# Spec Delta

## ADDED Requirements

### Requirement: The font and the text color of a shape travel in the file

The system SHALL write the font of a shape in `document.json`, in an optional `font` field that holds the key exactly as it was chosen (see `text-style`: `inter`, `lora`, `caveat` or `jetbrains-mono`), and the text color in an optional `textColor` field that holds the color exactly as the document holds it. Each field SHALL be written only when it is set: a shape with the system font SHALL be written with no `font` field, and a shape with the Automatic text color SHALL be written with no `textColor` field, so that a document with no style is written exactly as before this change and the format version stays 1. Both fields SHALL be read back character for character, so that a font key or a color written by another version or by hand is kept as written; a font key the page does not know SHALL be drawn in the system font without an error (see `text-style`). The fields SHALL NOT change the kind, the position, the size, the text, the fill, the disc color, the parent, the members or the place in the paint order of a shape, and no font size SHALL be written anywhere. Saving SHALL stay repeatable: two saves of the same document at the same time SHALL give the same bytes, with or without a font and a text color.

#### Scenario: A font survives a save and an open
- **WHEN** the user gives a Post-it the font Caveat, saves, and a fresh page opens the file
- **THEN** the Post-it is drawn in Caveat, still holds the font `caveat`, and the Caveat entry is pressed when its font menu is shown

#### Scenario: A text color survives a save and an open
- **WHEN** the user gives a Turf the text color Plum, saves, and a fresh page opens the file
- **THEN** the Turf's label is drawn `#7a487c`, still holds the color, and the Plum swatch is pressed when its text color menu is shown

#### Scenario: A shape with no style writes no field
- **WHEN** the user creates a Base, a Crew bar, a Post-it and an avatar, saves, and reads `document.json` of the file
- **THEN** none of the four shapes has a `font` field and none has a `textColor` field

#### Scenario: Choosing System removes the font field
- **WHEN** the user gives a Crew bar the font Lora, then chooses System, saves, and reads `document.json`
- **THEN** the shape of the Crew bar has no `font` field

#### Scenario: Choosing Automatic removes the text color field
- **WHEN** the user gives a Crew bar the text color Plum, presses the Automatic swatch, saves, and reads `document.json`
- **THEN** the shape of the Crew bar has no `textColor` field

#### Scenario: A font the page does not know is kept
- **WHEN** a `.ttufx` file whose Post-it holds the font `no-such-font` is opened and saved again
- **THEN** the saved `document.json` still holds `no-such-font` for the Post-it

#### Scenario: A text color read from a file is kept and drawn
- **WHEN** a `.ttufx` file whose Turf holds the text color `#123456` is opened and saved again
- **THEN** the Turf's label is drawn `#123456` and the saved file still holds that value

#### Scenario: A document with no style is written as before
- **WHEN** the clock is fixed and a document with a Base, a Crew and a Post-it, none of them with a font or a text color, is saved twice
- **THEN** no shape of `document.json` has a `font` or a `textColor` field, and the two files are byte for byte identical

#### Scenario: Saving a style is repeatable
- **WHEN** the clock is fixed and the same document with a Post-it in Caveat and Plum is saved twice
- **THEN** the two files are byte for byte identical
