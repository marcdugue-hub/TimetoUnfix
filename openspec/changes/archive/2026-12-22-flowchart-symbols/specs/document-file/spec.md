# Spec Delta

## MODIFIED Requirements

### Requirement: The style of a free shape travels in the file

The system SHALL write the style of a free shape of `shapes` in `document.json` in six optional fields of the shape, each written only when the shape holds a value: the fill color in the `fill` field that already holds the fill of a Base and of a Post-it, the stroke color in a `stroke` field, the stroke width in a `strokeWidth` field, a number in document units (1.5, 3 and 5 are the three thicknesses of the shape style bar, 3 the default), the dash style in a `dash` field that holds `solid`, `dashed` or `dotted`, the corner radius in document units in a `radius` field, and the absence of a fill in a `noFill` field that holds `true`. A choice of the shape style bar that gives a field the default of its kind SHALL remove the field (see "The style bar applies to every free shape of the selection" in `shapes`), and `noFill` SHALL be written only when it is true, so that a shape drawn with the defaults holds none of the six fields. A free shape that holds none of them SHALL be written with none of them and SHALL be read with the defaults of its kind (see "A free shape is drawn black on white by default" in `shapes`): black stroke, white fill or black inner fill for Start, stroke width 3, solid dash, radius 4 for a rectangle or Subprocess, and fill on. A file whose free shapes hold no style is therefore read unchanged in its fields, and the format version SHALL NOT change, the fields being additive and optional. Each field SHALL be read back as it was written: a color character for character, a number number for number. A `dash` word that is not one of the three, a `strokeWidth` or a `radius` that is not a number of 0 or more, and a `noFill` that is not `true` or `false` SHALL be ignored on reading, the shape keeping the default of its kind, as for the other optional fields. A field read for a shape of a kind that does not take it (a `stroke` on a Crew, a `radius` on an oval) SHALL be kept as written and SHALL NOT be drawn. A shape with no fill SHALL keep the `fill` it holds, so that turning the fill back on gives that color back. The fields SHALL NOT change the kind, the position, the size, the angle, the text, the parent or the place in the paint order of the shape. Saving SHALL stay repeatable: two saves of the same document at the same time SHALL give the same bytes, with or without a style.

#### Scenario: A free shape with no style writes no style field
- **WHEN** the user draws an oval, a rectangle, a diamond and a triangle, saves, and reads `document.json` of the file
- **THEN** none of the four shapes has a `fill`, `stroke`, `strokeWidth`, `dash`, `radius` or `noFill` field, and two saves of that document at the same time are byte for byte identical

#### Scenario: A style read from a file survives a save
- **WHEN** a `.ttufx` file whose rectangle holds the fill `#d6edfe`, the stroke `#bf3a39`, the stroke width 5, the dash `dotted` and the radius 12 is opened and saved again
- **THEN** the rectangle is drawn with that style, and the saved `document.json` holds the same five values for it

#### Scenario: An unknown dash word is ignored
- **WHEN** a `.ttufx` file whose triangle holds the dash `wavy` and the stroke width -3 is opened
- **THEN** the file opens with no error, the triangle is drawn solid with the stroke width 3, and the saved `document.json` holds no `dash` and no `strokeWidth` for it

#### Scenario: No fill travels in the file with the fill it hides
- **WHEN** an oval filled Light blue `#d6edfe` is given no fill in the shape style bar, the document is saved, and the file is opened in a new window
- **THEN** the saved `document.json` holds `"noFill": true` and the fill `#d6edfe` for the oval, the new window draws the oval with no fill, and turning the fill back on there draws it `#d6edfe`

#### Scenario: A rectangle with no radius field takes the default radius
- **WHEN** a `.ttufx` file whose rectangle holds no `radius` field is opened
- **THEN** the rectangle is drawn with corners of radius 4, and the saved `document.json` still holds no `radius` for it

#### Scenario: Flowchart kinds and styles survive a save and reopen
- **WHEN** the user places both flowchart symbols, moves and resizes them, labels them, gives one Start a custom disc color and No fill and another Start its default style, changes the outline and corner radius of Subprocess, saves as `.ttufx` and opens it in a new window
- **THEN** the file has the same format version and stores the stable kinds with their boxes and text, stores the explicit style fields only, and the reopened shapes draw with the original geometry, labels and styles, including the default black disc and the custom disc color when No fill is turned off
