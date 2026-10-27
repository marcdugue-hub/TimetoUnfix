# Spec Delta

## ADDED Requirements

### Requirement: The angle of a shape travels in the file

The system SHALL write the angle of a shape (see `rotation`) in `document.json`, in an optional `angle` field that holds the number of degrees, clockwise on the screen, kept in `[0, 360)`, and SHALL write that field only when the shape carries one: a shape that is upright SHALL be written with no `angle` field, so that a document with no turned shape writes no such field anywhere and the format version stays 1, since the field is additive and optional. The field SHALL be read back number for number, so that the shape opens turned by the same angle and is drawn, hit, resized and guided as it was before the save; a value read outside `[0, 360)` SHALL be brought into that range once, in memory, and written back in it at the next save; a value read for a shape of a kind that does not rotate SHALL be kept as written without being drawn (see "Only a Post-it and a free text rotate" in `rotation`). The `rotation` field that every file written before this change holds in every shape SHALL be read as upright and SHALL NOT be written again: no version of the editor ever set it to anything but 0 and no gesture turned a shape before this change, so a file of the previous version opens with every shape upright, and its first save drops the field — two saves after that SHALL be byte for byte identical. The field SHALL NOT change the kind, the position, the size, the text, the fill, the style, the disc color, the text box, the parent, the members or the place in the paint order of a shape. Saving SHALL stay repeatable: two saves of the same document at the same time SHALL give the same bytes, with or without an angle.

#### Scenario: An angle survives a save and an open
- **WHEN** the user turns a Post-it to 30 degrees, saves, and a fresh page opens the file
- **THEN** the Post-it of the new window carries the angle 30, is drawn turned by 30 degrees, and its centre is where it was

#### Scenario: A shape with no angle writes no field
- **WHEN** the user creates a Post-it and a free text, turns neither of them, saves, and reads `document.json` of the file
- **THEN** neither shape has an `angle` field, and two saves of that document at the same time are byte for byte identical

#### Scenario: A file of the previous version opens upright
- **WHEN** a `.ttufx` file whose shapes hold `rotation` 0 and no `angle` is opened, and the new window saves it
- **THEN** every shape opens upright with no alert, and the saved `document.json` holds no `rotation` and no `angle` field, two saves of it being byte for byte identical
