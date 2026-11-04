# Spec Delta

## ADDED Requirements

### Requirement: The export choices travel in the file

The document SHALL record the choices of the Export dialog (see `export`) in an optional `export` field of `document.json`, an object with four members: `format`, one of the two strings `svg` and `png`; `scale`, one of the three numbers 1, 2 and 4; `background`, a boolean; and `grid`, a boolean. The field SHALL be written only when the document records a choice, which happens only when the user has confirmed the dialog with a value that differs from the one it started with, so that a document that never recorded a choice is written exactly as before this change and the format version stays 1. The field SHALL be written with its four members, whatever the format (the scale of an SVG is kept), and read back as it was written, so that opening a file gives the dialog of its window the same initial values. A file without the field SHALL open with no recorded choice, so that the dialog starts from its defaults. A field that is not an object, a member that is missing, a `format` that is neither `svg` nor `png`, a `scale` that is not 1, 2 or 4, or a member that is not a boolean when a boolean is expected SHALL read as no recorded choice: the file SHALL NOT be refused, no alert SHALL be shown, and the next save SHALL write no `export` field. The field SHALL NOT change the shapes, the settings, the assets, the groups or the history of the document, SHALL NOT be written anywhere else in the file, and saving SHALL stay repeatable: two saves of the same document at the same time SHALL give the same bytes, with or without the field.

#### Scenario: The export choices survive a save and an open
- **WHEN** the user chooses PNG, the scale x4, the Background off and the Grid on, confirms the Export dialog, saves, and a fresh page opens the file and the user presses its Export button
- **THEN** the dialog of the new window starts with the format PNG, the scale x4, the Background off and the Grid on

#### Scenario: The choices are written with their four members
- **WHEN** the user chooses SVG with the Background off, confirms, saves, and reads `document.json` of the file
- **THEN** the document holds `"export"` with `"format": "svg"`, a `"scale"` of 2, `"background": false` and a `"grid"` member, and no shape holds a word of it

#### Scenario: A document without a choice writes no field
- **WHEN** the user creates a shape, opens the Export dialog, confirms it without touching a control, saves, and reads `document.json` of the file
- **THEN** the document has no `export` field, and the manifest has the format version 1

#### Scenario: An older file opens with the defaults
- **WHEN** a `.ttufx` file whose `document.json` holds no `export` field is opened, the user presses its Export button, and the file is saved again
- **THEN** the dialog starts with the defaults of `export`, and the new `document.json` has no `export` field

#### Scenario: A value the application does not know reads as no choice
- **WHEN** a `.ttufx` file whose `document.json` holds `"export": { "format": "pdf", "scale": 3, "background": true, "grid": false }` is opened and saved again
- **THEN** no alert is shown, the dialog starts with the defaults, and the new `document.json` has no `export` field

#### Scenario: A field that is not an object reads as no choice
- **WHEN** a `.ttufx` file whose `document.json` holds `"export": 5` is opened and saved again
- **THEN** no alert is shown and the new `document.json` has no `export` field

#### Scenario: Saving the export choices is repeatable
- **WHEN** the clock is fixed and a document that records export choices is saved twice
- **THEN** the two files are byte for byte identical
