## ADDED Requirements

### Requirement: The text size of an element travels in the file

The system SHALL write the imposed text size of an element (see `text-style`) in `document.json`, in an optional `fontSize` field of its shape that holds the size as a whole number of document units, and SHALL write it only when the element holds one: an element with no size SHALL be written with no `fontSize` field, so that a document with no size is written exactly as before this change and the format version stays 1. On reading, a number SHALL be rounded to a whole number and brought back within 6 and 200, and a value that is not a number SHALL be read as no size, without refusing the file; a file written before this change SHALL open with no size on any element, drawn as before. The field SHALL NOT change the kind, the position, the size, the text, the font, the text color or any other field of the shape. Saving SHALL stay repeatable: two saves of the same document at the same time SHALL give the same bytes, with or without a size.

#### Scenario: A text size survives a save and an open
- **WHEN** a Post-it has the size 24, a Governance Crew the size 30 and an avatar the size 12, and the user saves the document and opens the file
- **THEN** the opened Post-it, Crew and avatar hold the sizes 24, 30 and 12 and are drawn at them

#### Scenario: An element with no size writes no field
- **WHEN** the user saves a document whose Post-it holds no size
- **THEN** the shape of the Post-it in `document.json` has no `fontSize` field

#### Scenario: Auto removes the size field
- **WHEN** a Post-it has the size 24, the user presses Auto, saves and reads `document.json`
- **THEN** the shape of the Post-it has no `fontSize` field

#### Scenario: A size out of the bounds is brought back on open
- **WHEN** a `.ttufx` file whose Post-it holds `"fontSize": 500`, whose Turf holds `"fontSize": 2` and whose Crew holds `"fontSize": 12.4` is opened
- **THEN** the Post-it holds the size 200, the Turf the size 6 and the Crew the size 12

#### Scenario: A size that is not a number is read as none
- **WHEN** a `.ttufx` file whose Post-it holds `"fontSize": "big"` is opened
- **THEN** the document opens, and the Post-it holds no size and is fitted as before

#### Scenario: An older file opens with no size
- **WHEN** a `.ttufx` file written before this change, holding a Post-it, a Crew and a free text, is opened
- **THEN** no element holds a size and every text is drawn at the size it had before

#### Scenario: Saving a text size is repeatable
- **WHEN** a document whose Post-it has the size 24 is saved twice at the same time
- **THEN** the two files are byte for byte the same

## MODIFIED Requirements

### Requirement: The font and the text color of a shape travel in the file

The system SHALL write the font of a shape in `document.json`, in an optional `font` field that holds the key exactly as it was chosen (see `text-style`: `inter`, `lora`, `caveat` or `jetbrains-mono`), and the text color in an optional `textColor` field that holds the color exactly as the document holds it. Each field SHALL be written only when it is set: a shape with the system font SHALL be written with no `font` field, and a shape with the Automatic text color SHALL be written with no `textColor` field, so that a document with no style is written exactly as before this change and the format version does not change. Both fields SHALL be read back character for character, so that a font key or a color written by another version or by hand is kept as written; a font key the page does not know SHALL be drawn in the system font without an error (see `text-style`). The fields SHALL NOT change the kind, the position, the size, the text, the fill, the disc color, the parent, the members or the place in the paint order of a shape, and no fitted font size SHALL be written anywhere: the only size written is the one the user imposes (see "The text size of an element travels in the file"). Saving SHALL stay repeatable: two saves of the same document at the same time SHALL give the same bytes, with or without a font and a text color.

#### Scenario: A font survives a save and an open
- **WHEN** the user gives a Post-it the font Caveat, saves, and a fresh page opens the file
- **THEN** the Post-it is drawn in Caveat, still holds the font `caveat`, and the Caveat entry is pressed when its font menu is shown

#### Scenario: A text color survives a save and an open
- **WHEN** the user gives a Turf the text color Violet, saves, and a fresh page opens the file
- **THEN** the Turf's label is drawn `#6c3faf`, still holds the color, and the Violet swatch is pressed when its text color menu is shown

#### Scenario: A shape with no style writes no field
- **WHEN** the user creates a Base, a Crew bar, a Post-it and an avatar, saves, and reads `document.json` of the file
- **THEN** none of the four shapes has a `font` field and none has a `textColor` field

#### Scenario: Choosing System removes the font field
- **WHEN** the user gives a Crew bar the font Lora, then chooses System, saves, and reads `document.json`
- **THEN** the shape of the Crew bar has no `font` field

#### Scenario: Choosing Automatic removes the text color field
- **WHEN** the user gives a Crew bar the text color Violet, presses the Automatic swatch, saves, and reads `document.json`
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
- **WHEN** the clock is fixed and the same document with a Post-it in Caveat and Violet is saved twice
- **THEN** the two files are byte for byte identical
