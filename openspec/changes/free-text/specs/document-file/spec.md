# Spec Delta

## ADDED Requirements

### Requirement: The kind and the layout mode of a free text travel in the file

The system SHALL write the kind of a free text in `document.json` like the kind of every shape, and SHALL write its layout mode in an optional `textFit` field that is present and true only when the shape is in the fit mode (see `free-text`). A free text in the auto mode SHALL be written with no `textFit` field, so that a document with no fitted free text is written exactly as before this change. The field SHALL be read back so that a fitted free text opens in the fit mode, with the same box and the same drawn font size, and a file with no `textFit` field SHALL open with its free text in the auto mode. The text and the height of a free text SHALL travel as for any shape (see "The text of a shape travels in the file"), the font size SHALL NOT be written anywhere, the format version SHALL stay 1 since the field is additive and optional, and saving SHALL stay repeatable.

#### Scenario: A fitted free text opens in the fit mode
- **WHEN** the user fits a free text by dragging its bottom handle, types a text, saves, and a fresh page opens the file
- **THEN** the free text opens with the same text, the same width and height, the same drawn font size, and it is still in the fit mode

#### Scenario: An auto free text writes no fit field
- **WHEN** the user types a wrapped text in a free text in the auto mode, leaves the edit mode, saves, and reads `document.json`
- **THEN** the free text has its kind, its text and the height of the wrapped text, and no `textFit` field

#### Scenario: A file with no fit field opens in the auto mode
- **WHEN** a `.ttufx` file whose free text has no `textFit` field is opened and the user types a text that wraps in it
- **THEN** the height of the free text follows the text, and the file saved again holds no `textFit` field for it

#### Scenario: The mode of two free texts travels apart
- **WHEN** the user fits one free text by dragging its bottom handle and leaves another in the auto mode, saves, and opens the file
- **THEN** the first is in the fit mode with its dragged height and the second is in the auto mode with the height of its text

#### Scenario: The height of a wrapped free text survives a save and an open
- **WHEN** the user types a text that wraps in a free text in the auto mode, saves, and opens the file
- **THEN** the free text shows all its text at the same height as before the save

#### Scenario: Saving a fitted free text is repeatable
- **WHEN** the clock is fixed and the same document with a fitted free text is saved twice
- **THEN** the two files are byte for byte identical
