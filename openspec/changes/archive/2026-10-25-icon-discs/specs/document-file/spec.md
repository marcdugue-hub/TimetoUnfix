# Spec Delta

## ADDED Requirements

### Requirement: The disc color of a shape travels in the file

The system SHALL write the disc color of a shape in `document.json`, in an optional `iconFill` field that holds the color exactly as the document holds it (chosen with a toolbar, see `shape-toolbar` and `base-toolbar`), and SHALL write that field only when the color is not the default white: a shape with no disc color, and a shape whose color the user removed by choosing White, SHALL be written with no `iconFill` field, so that a document with no disc color is written exactly as before this change. The format version SHALL stay 1, since the field is additive and optional. The field SHALL be read back character for character, so that a color the palette does not offer, written by another version or by hand, is kept as written and drawn with it; a value equal to white (`#ffffff`) SHALL read as the default white, so that the shape draws a white disc, marks the White swatch, and is written with no `iconFill` field again. A shape of a kind without a pictogram SHALL keep an `iconFill` field it was given, without drawing it, so that no data is lost. The field SHALL NOT change the kind, the fill, the size, the position, the parent, the members or the place in the paint order of a shape. Saving SHALL stay repeatable: two saves of the same document at the same time SHALL give the same bytes, with or without a disc color.

#### Scenario: A disc color survives a save and an open
- **WHEN** the user gives a Turf the disc color Plum, saves, and a fresh page opens the file
- **THEN** the Turf is drawn with a plum disc, still holds the color `#7a487c`, and the Plum swatch is pressed when its toolbar is shown

#### Scenario: A shape with no disc color writes no iconFill field
- **WHEN** the user creates a Base, a Crew bar and a Turf, saves, and reads `document.json` of the file
- **THEN** none of the three shapes has an `iconFill` field

#### Scenario: Choosing White removes the iconFill field
- **WHEN** the user gives a Crew bar the disc color Plum, presses the White swatch, saves, and reads `document.json`
- **THEN** the shape of the Crew bar has no `iconFill` field

#### Scenario: A document with no disc color is written as before
- **WHEN** the clock is fixed and a document with a Base, a Crew and a Post-it, none of them with a disc color, is saved twice
- **THEN** no shape of `document.json` has an `iconFill` field, and the two files are byte for byte identical

#### Scenario: A color read from a file is kept and drawn
- **WHEN** a `.ttufx` file whose Turf holds the disc color `#123456` is opened and saved again
- **THEN** the Turf is drawn with a `#123456` disc and the saved file still holds that value

#### Scenario: A white read from a file is the default
- **WHEN** a `.ttufx` file whose Crew bar holds the disc color `#ffffff` is opened, and the file is saved again
- **THEN** the Crew bar shows a white disc, on selection the White swatch is the one pressed, and the saved `document.json` has no `iconFill` field for it

#### Scenario: Saving a disc color is repeatable
- **WHEN** the clock is fixed and the same document with a plum disc is saved twice
- **THEN** the two files are byte for byte identical
