# Spec Delta

## ADDED Requirements

### Requirement: The Investment Horizon stars travel in the file

The system SHALL write a star in `document.json` like any other shape, with the key of its kind (`starMaintenance`, `starImprovement`, `starExtension` or `starDisruption`), its position, its size, its parent and its place in the paint order, and SHALL read it back so that the star is the same. The four keys are defined kinds: a file that holds a star SHALL open, with no alert, and a document written before this change, which holds none, SHALL be written and read exactly as before. No field SHALL be added to the document or to the file for the stars, no text, colour, letter or image SHALL be written for them (the fill and the letter are properties of the kind, which the application owns), and the format version SHALL stay 1. A star SHALL be written with no `text` field and no avatar field. Saving SHALL stay repeatable (two saves of the same document at the same time give the same bytes). The parent of a star is recomputed when the file is opened like that of any contained shape (see "The parents of an opened document are recomputed"), so that a star whose centre lies on a Crew follows that Crew after the file is opened.

#### Scenario: Stars survive a save and an open
- **WHEN** the user creates a Crew bar, a Maintenance star and an Extension star on it, enlarges the Extension star to 40 by 40, saves and opens the file
- **THEN** the new window shows a Crew bar, a Maintenance star of 28 by 28 and an Extension star of 40 by 40, at the same places, with the same kinds

#### Scenario: A star keeps its parent through a save
- **WHEN** a star lies on a Crew bar, the document is saved and opened, and the user drags the Crew bar
- **THEN** the star has the Crew bar as its parent and moves with it

#### Scenario: A star writes only its kind
- **WHEN** the user saves a document with a Disruption star and reads `document.json`
- **THEN** the star holds the kind key `starDisruption`, its position and its size, and no `text`, colour, letter or avatar field, and the manifest has the format version 1

#### Scenario: A document without stars is unchanged
- **WHEN** a document with a Base and a Crew bar and no star is saved
- **THEN** no shape of `document.json` has a star kind, and the file holds no field it did not hold before this change

#### Scenario: Saving a star is repeatable
- **WHEN** the clock is fixed and a document with stars is saved twice
- **THEN** the two files are byte for byte identical

#### Scenario: A file written by hand with a star opens
- **WHEN** the user opens a file whose document holds a shape of the kind `starImprovement`
- **THEN** the file opens in a new window and the shape is drawn as an Improvement star, with no alert
