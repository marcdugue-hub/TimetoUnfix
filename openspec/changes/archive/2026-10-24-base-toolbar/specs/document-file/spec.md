# Spec Delta

## ADDED Requirements

### Requirement: The fill of a Base travels in the file

The system SHALL write the fill of a shape in `document.json`, in a `fill` field that holds the color exactly as the document holds it, and SHALL write that field only when the shape has a fill. A shape with no fill, and a shape whose fill the user removed with the "No fill" button (see `base-toolbar`), SHALL be written with no `fill` field, so that a document with no fill is written exactly as before this change. A `fill` field SHALL be read back character for character, so that a color the application does not offer, written by another version or by hand, is kept as written and drawn as it is. A shape of a kind whose drawing has no fill today SHALL keep a `fill` field it was given, without drawing it, so that no data is lost; the field SHALL NOT change the kind, the size, the position, the parent or the place in the paint order of a shape. The format version SHALL stay 1, since the field is additive and optional, and saving SHALL stay repeatable: two saves of the same document at the same time SHALL give the same bytes, with or without a fill.

#### Scenario: A fill survives a save and an open
- **WHEN** the user gives a Base the fill `#d4d4d4`, saves, and a fresh page opens the file
- **THEN** the Base is drawn with that fill and still holds it

#### Scenario: A Base with no fill writes no fill field
- **WHEN** the user creates a Base, saves, and reads `document.json` of the file
- **THEN** the shape of the Base has no `fill` field

#### Scenario: No fill removes the fill field
- **WHEN** the user gives a Base a fill, presses "No fill", saves, and reads `document.json`
- **THEN** the shape of the Base has no `fill` field

#### Scenario: A document with no fill is written as before
- **WHEN** the clock is fixed and a document with a Base, a Crew and a Post-it, none of them filled, is saved twice
- **THEN** no shape of `document.json` has a `fill` field, and the two files are byte for byte identical

#### Scenario: A color read from a file is kept and drawn
- **WHEN** a `.ttufx` file whose Base holds the fill `#123456` is opened and saved again
- **THEN** the Base is drawn with `#123456` and the saved file still holds that value
