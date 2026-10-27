# Spec Delta

## MODIFIED Requirements

### Requirement: The text box of a shape travels in the file

The system SHALL write the text box of a shape (see `text-box`) in `document.json`, in an optional `textBox` field holding the four numbers of the shape: `x`, `y`, `w` and `h`, as the document holds them and with no normalization. The field SHALL be written only when the shape carries a text box, so that a document whose shapes have none is written exactly as before this change and the format version stays 1. A shape in the auto mode of `text-box` carries no text box: it SHALL be written with no `textBox` field, and opening the file SHALL give it the box that hugs its text again (see "A shape without a text box hugs its text" in `text-box`). The field SHALL be read back number for number, so that the drawn text, the outline and the handles of the box are at the same place after an open as before the save, including a box written by another version or by hand outside the bounds of its shape, which is kept as written and brought back inside by the next gesture on it. The four numbers SHALL be interpreted as the placement of the text of the kind says: fractions of the shape for a Base, a Turf, a Crew and a Forum, document units from the disc for an avatar. The field SHALL NOT change the kind, the position, the size, the text, the font, the text color, the disc color, the fill, the parent, the members or the place in the paint order of a shape, and the saving SHALL stay repeatable: two saves of the same document at the same time SHALL give the same bytes, with or without a text box.

#### Scenario: A text box survives a save and an open
- **WHEN** the user moves and resizes the label box of a Base, saves, and a fresh page opens the file
- **THEN** the label box is drawn at the same place and with the same size on the Base of the new window

#### Scenario: An avatar name box survives a save and an open
- **WHEN** the user moves the name box of an avatar named "Alice", saves, and a fresh page opens the file
- **THEN** the name is drawn in the same box under the disc and the avatar is still 20 by 20

#### Scenario: A shape with no text box writes no field
- **WHEN** the user creates a Base, a Crew bar, a Turf and an avatar, saves, and reads `document.json` of the file
- **THEN** none of the four shapes has a `textBox` field

#### Scenario: Resetting removes the text box field
- **WHEN** a Crew has a text box, the user presses the reset button, saves, and reads `document.json`
- **THEN** the shape of the Crew has no `textBox` field

#### Scenario: A document with no text box is written as before
- **WHEN** the clock is fixed and a document with a Base, a Crew and a Post-it, none of them with a text box, is saved twice
- **THEN** no shape of `document.json` has a `textBox` field, and the two files are byte for byte identical

#### Scenario: Saving a text box is repeatable
- **WHEN** the clock is fixed and the same document with a moved and resized label box is saved twice
- **THEN** the two files are byte for byte identical

#### Scenario: An auto label opens hugging its text
- **WHEN** the user types "Ops" in a Governance Crew without touching its label box, saves, and a fresh page opens the file
- **THEN** the `document.json` of the file holds no `textBox` field for the Crew, and the Crew of the new window draws its label in a box that hugs the text
