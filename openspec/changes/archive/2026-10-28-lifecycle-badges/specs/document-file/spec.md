# Spec Delta

## ADDED Requirements

### Requirement: The number of a lifecycle badge travels in the file

The system SHALL write a lifecycle badge in `document.json` like any other shape, with the key of its kind (`lifecycleBadge`), its position, its size, its parent, its place in the paint order and one new optional field, **`number`**: an integer of 1 or more, written for a badge and for no other kind, and SHALL read it back so that the badge is the same, with the same number and so the same colour, icon and name. The field SHALL be optional, so that a document written before this change, which holds no badge, SHALL be written and read exactly as before, with no field it did not hold, and the format version SHALL stay 1. A badge whose `number` is absent in a file written by hand SHALL be read as the number 1. A `number` that is not an integer of 1 or more, or that is written on a shape that is not a badge, SHALL be ignored on reading and SHALL NOT make the file refused. Nothing else SHALL be written for a badge: no text, no colour, no icon and no counter (the next number is computed from the shapes of the document and is not stored), and a badge SHALL be written with no `text` field and no avatar field. Saving SHALL stay repeatable (two saves of the same document at the same time give the same bytes). The parent of a badge is recomputed when the file is opened like that of any contained shape (see "The parents of an opened document are recomputed").

#### Scenario: Badges survive a save and an open
- **WHEN** the user creates a Turf, a badge and a second badge on it, sets the second to 12, enlarges the first to 40 by 40, saves and opens the file
- **THEN** the new window shows a Turf, a badge 1 of 40 by 40 and a badge 12 of 28 by 28, at the same places, with the same colours, and the badge 12 has no icon

#### Scenario: A badge keeps its parent through a save
- **WHEN** a badge lies on a Turf, the document is saved and opened, and the user drags the Turf
- **THEN** the badge has the Turf as its parent and moves with it

#### Scenario: A badge writes its number and nothing else
- **WHEN** the user saves a document with a badge set to 7 and reads `document.json`
- **THEN** the badge holds the kind key `lifecycleBadge`, its position, its size and `number` 7, and no `text`, colour, icon, avatar or counter field, and the manifest has the format version 1

#### Scenario: A document without badges is unchanged
- **WHEN** a document with a Base and a Crew bar and no badge is saved
- **THEN** no shape of `document.json` has the kind `lifecycleBadge` or a `number` field, and the file holds no field it did not hold before this change

#### Scenario: Saving a badge is repeatable
- **WHEN** the clock is fixed and a document with badges is saved twice
- **THEN** the two files are byte for byte identical

#### Scenario: The next number is computed after an open
- **WHEN** the user saves a document with the badges 1, 2 and 3, deletes the badge 2, saves, opens the file, and creates a badge
- **THEN** the new badge is 4

#### Scenario: A file written by hand with a badge opens
- **WHEN** the user opens a file whose document holds a shape of the kind `lifecycleBadge` with `number` 5
- **THEN** the file opens in a new window and the shape is drawn as the badge 5, with no alert

#### Scenario: A badge without a number opens as the first stage
- **WHEN** the user opens a file whose document holds a shape of the kind `lifecycleBadge` with no `number` field
- **THEN** the file opens with no alert and the shape is drawn as the badge 1

#### Scenario: A number that is not valid is ignored
- **WHEN** the user opens a file whose document holds a `lifecycleBadge` with `number` 0, and a Crew bar with a `number` field
- **THEN** the file opens with no alert, the badge is drawn as the badge 1, and the Crew bar is drawn as before
