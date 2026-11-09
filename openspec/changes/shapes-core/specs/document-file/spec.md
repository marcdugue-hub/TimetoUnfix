## ADDED Requirements

### Requirement: The style of a free shape travels in the file

The system SHALL write the style of a free shape of `shapes` in `document.json` in five optional fields of the shape, each written only when the shape holds a value: the fill color in the `fill` field that already holds the fill of a Base and of a Post-it, the stroke color in a `stroke` field, the stroke width in a `strokeWidth` field, a number in the unit in which the board draws every outline (2 is the outline of a Crew), the dash style in a `dash` field that holds `solid`, `dashed` or `dotted`, and the corner radius in document units in a `radius` field. A free shape that holds none of them SHALL be written with none of them and SHALL be read with the defaults of its kind (see "A free shape is drawn black on white by default" in `shapes`), so that a file written before this change, which holds no free shape, and a file whose free shapes hold no style are read unchanged, and the format version SHALL NOT change, the fields being additive and optional. Each field SHALL be read back as it was written: a color character for character, a number number for number. A `dash` word that is not one of the three, a `strokeWidth` or a `radius` that is not a number of 0 or more SHALL be ignored on reading, the shape keeping the default of its kind, as for the other optional fields. A field read for a shape of a kind that does not take it (a `stroke` on a Crew, a `radius` on an oval) SHALL be kept as written and SHALL NOT be drawn. The fields SHALL NOT change the kind, the position, the size, the angle, the text, the parent or the place in the paint order of the shape. Saving SHALL stay repeatable: two saves of the same document at the same time SHALL give the same bytes, with or without a style.

#### Scenario: A free shape with no style writes no style field
- **WHEN** the user draws an oval, a rectangle, a diamond and a triangle, saves, and reads `document.json` of the file
- **THEN** none of the four shapes has a `fill`, `stroke`, `strokeWidth`, `dash` or `radius` field, and two saves of that document at the same time are byte for byte identical

#### Scenario: A style read from a file survives a save
- **WHEN** a `.ttufx` file whose rectangle holds the fill `#d6edfe`, the stroke `#bf3a39`, the stroke width 4, the dash `dotted` and the radius 12 is opened and saved again
- **THEN** the rectangle is drawn with that style, and the saved `document.json` holds the same five values for it

#### Scenario: An unknown dash word is ignored
- **WHEN** a `.ttufx` file whose triangle holds the dash `wavy` and the stroke width -3 is opened
- **THEN** the file opens with no error, the triangle is drawn solid with the stroke width 2, and the saved `document.json` holds no `dash` and no `strokeWidth` for it
