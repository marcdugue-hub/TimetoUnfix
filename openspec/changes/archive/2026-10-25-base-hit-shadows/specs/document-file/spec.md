# Spec Delta

## MODIFIED Requirements

### Requirement: The document settings are written in the file

The system SHALL write every setting of the document in `document.json`, with the shapes, so that opening the file gives them back exactly: the Base non-overlap rule, the member resize rule, the member scaling rule (`shape-resize`) and the shadows of the shapes (`shape-shadows`). A setting that is on by default and missing from a file SHALL read as on, so that a file written before a setting existed opens with that setting on. Saving and opening SHALL NOT change a setting, and a setting SHALL never be written anywhere else in the file.

#### Scenario: The member scaling setting survives a save and an open
- **WHEN** the user turns the member scaling switch off, resizes a Base so that its members stay still, saves, and a fresh page opens the file
- **THEN** the member scaling switch is off in the fresh page, and resizing the Base there leaves its members still

#### Scenario: A file without the setting opens with it on
- **WHEN** a `.ttufx` file whose `document.json` holds no member scaling setting is opened
- **THEN** the member scaling switch is on and resizing a Base scales its members

#### Scenario: The shadows setting survives a save and an open
- **WHEN** the user turns the shadows switch off, saves, and a fresh page opens the file
- **THEN** the shadows switch is off in the fresh page and no shape of the board draws a shadow

#### Scenario: A file without the shadows setting opens with shadows on
- **WHEN** a `.ttufx` file whose `document.json` holds no shadows setting is opened
- **THEN** the shadows switch is on, the setting is in the document of the new window, and the filled shapes draw their shadows

#### Scenario: The three settings travel together
- **WHEN** the user turns the Base non-overlap switch off, turns the member resize switch off, leaves the member scaling switch on, saves, and opens the file
- **THEN** the three switches are off, off and on in the new window

### Requirement: The fill of a Base travels in the file

The system SHALL write the fill of a shape in `document.json`, in a `fill` field that holds the color exactly as the document holds it, and SHALL write that field only when the shape has a fill. A shape with no fill, and a shape whose fill the user removed with the "No fill" button (see `base-toolbar`), SHALL be written with no `fill` field, so that a document with no fill is written exactly as before this change. A `fill` field SHALL be read back character for character, so that a color the application does not offer, written by another version or by hand, is kept as written and drawn as it is. A shape of a kind whose drawing has no fill today SHALL keep a `fill` field it was given, without drawing it, so that no data is lost; the field SHALL NOT change the kind, the size, the position, the parent or the place in the paint order of a shape. The format version SHALL stay 1, since the field is additive and optional, and saving SHALL stay repeatable: two saves of the same document at the same time SHALL give the same bytes, with or without a fill.

#### Scenario: A fill survives a save and an open
- **WHEN** the user gives a Base the fill `#d4d4d4`, saves, and a fresh page opens the file
- **THEN** the Base is drawn with that fill and still holds it

#### Scenario: A white fill survives a save and an open
- **WHEN** the user gives a Base the white fill, saves, and a fresh page opens the file
- **THEN** the Base is drawn white, still holds the fill `#ffffff`, and the "White" button of its toolbar is pressed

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
