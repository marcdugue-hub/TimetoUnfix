## ADDED Requirements

### Requirement: The text sizes of the document travel in the file

The system SHALL write the text sizes of the document (see "The document gives a text size to each family of elements" in `text-style`) in `document.json`, with the other settings of the document, in an optional `textSizes` member of `settings`: an object holding one member per family to which the document gives a size, named `avatarName`, `markerName`, `baseTitle`, `crewTitle`, `forumTitle`, `postIt`, `freeText`, `shapeLabel`, `connectorLabel`, `frameName` or `legend`, whose value is the size as a whole number, the members always in that order. A document that gives no family a size SHALL be written with no `textSizes` member, so that it is written exactly as before this change and the format version stays 1. On reading, a number SHALL be rounded to a whole number and brought back within 6 and 200, a value that is not a number SHALL be read as no size, a member that names no family SHALL be ignored, and a `textSizes` that is not an object SHALL be read as no size, all without refusing the file; a file written before this change SHALL open with no text size, drawn as before. Saving SHALL stay repeatable: two saves of the same document at the same time SHALL give the same bytes.

#### Scenario: The text sizes survive a save and an open
- **WHEN** the user sets the avatar names size to 12, the Post-its size to 30 and the frame names size to 16, saves, and opens the file
- **THEN** the Properties dialog of the opened window shows 12, 30 and 16 in those rows and empty fields in the eight others, and an avatar name of the opened document is drawn at 12

#### Scenario: A document without text sizes writes no member
- **WHEN** the user saves a new document
- **THEN** the settings of `document.json` hold no `textSizes` member

#### Scenario: Only the families with a size are written
- **WHEN** the user sets the legend size to 10 and the avatar names size to 12, saves and reads `document.json`
- **THEN** `settings.textSizes` is `{"avatarName":12,"legend":10}`

#### Scenario: An older file opens with empty text sizes
- **WHEN** a `.ttufx` file written before this change, holding a Post-it, a Crew and an avatar, is opened, and the user presses the Properties button of the new window
- **THEN** every field of the Text sizes section is empty and every text is drawn at the size it had before

#### Scenario: Text sizes out of the bounds are brought back on open
- **WHEN** a `.ttufx` file whose `settings.textSizes` holds `"postIt": 500`, `"crewTitle": 2`, `"forumTitle": 12.6`, `"legend": "big"` and `"unknown": 20` is opened
- **THEN** the document gives the Post-its 200, the Crew titles 6 and the Forum titles 13, the legend no size, and the file opens with no error

#### Scenario: Saving text sizes is repeatable
- **WHEN** a document gives the avatar names 12 and the Post-its 30, and it is saved twice at the same fixed time
- **THEN** the two files are the same bytes
