## ADDED Requirements

### Requirement: The vertical alignment of a label travels in the file

The system SHALL write the vertical alignment of a shape (see `text-style`) in `document.json`, in an optional `verticalAlign` field that holds `top`, `middle` or `bottom` exactly as it was chosen. The field SHALL be written only when the shape holds a choice that differs from the default of its kind, so that a shape with the default alignment SHALL be written with no `verticalAlign` field, a document with no choice SHALL be written exactly as before this change, and the format version SHALL stay 1. A file that holds no `verticalAlign` SHALL open with every label at the default of its kind, drawn exactly as before. The field SHALL be read back word for word, so that the label is drawn at the same place after an open as before the save. A value that is not one of the three words SHALL be ignored when read, without an error and without refusing the file, the default of the kind applying, and SHALL NOT be written back. A field on a shape of a kind that offers no choice (a Post-it, a free text, an avatar) SHALL have no effect. The field SHALL NOT change the kind, the position, the size, the text, the font, the text color, the text box, the fill, the disc color, the parent, the members or the place in the paint order of a shape, and no offset SHALL be written anywhere. Saving SHALL stay repeatable: two saves of the same document at the same time SHALL give the same bytes, with or without a vertical alignment.

#### Scenario: A vertical alignment survives a save and an open
- **WHEN** the user gives a Turf holding "Field" the bottom alignment, saves, and a fresh page opens the file
- **THEN** the label is drawn at the bottom of its area, the document holds `bottom` for the Turf, and the bottom button is pressed when its label is opened

#### Scenario: Every value is read back
- **WHEN** the user gives a Crew the middle alignment and a Forum the bottom alignment, saves, and a fresh page opens the file
- **THEN** the Crew and the Forum draw their labels in the middle and at the bottom of their areas, and the saved `document.json` holds `middle` and `bottom` for them

#### Scenario: A shape with the default writes no field
- **WHEN** the user creates a Base, a Crew bar, a Turf and a Post-it, gives the Turf the bottom alignment then the top alignment, saves, and reads `document.json` of the file
- **THEN** none of the four shapes has a `verticalAlign` field

#### Scenario: An older file opens unchanged
- **WHEN** a `.ttufx` file written before this change, with labels in a Base, a Crew and a Forum, is opened
- **THEN** each label is drawn at the top of its frame as before, the file is read with no error, and the toolbar of each shows the top button pressed

#### Scenario: A document with no alignment is written as before
- **WHEN** the clock is fixed and a document with a Base, a Crew and a Post-it, none of them with a vertical alignment, is saved twice
- **THEN** no shape of `document.json` has a `verticalAlign` field and the two files are byte for byte identical

#### Scenario: A value the page does not know is ignored
- **WHEN** a `.ttufx` file whose Turf holds the vertical alignment `sideways` is opened and saved again
- **THEN** the file opens with no error, the Turf draws its label at the top, and the saved `document.json` has no `verticalAlign` for the Turf

#### Scenario: Saving an alignment is repeatable
- **WHEN** the clock is fixed and the same document with a bottom-aligned Turf is saved twice
- **THEN** the two files are byte for byte identical

#### Scenario: An alignment survives together with a text box
- **WHEN** the user gives a Turf a moved text box and the middle alignment, saves, and a fresh page opens the file
- **THEN** the Turf holds the same box and the middle alignment, and its label is drawn centered in that box

#### Scenario: A vertical alignment on a Post-it has no effect
- **WHEN** a `.ttufx` file whose Post-it holds the vertical alignment `bottom` is opened and saved again
- **THEN** the Post-it draws its text as before
