# Spec Delta

## ADDED Requirements

### Requirement: The teaming options travel in the file

The system SHALL write a team stamp in `document.json` like any other shape, with the key of its kind (`teamSteady`, `teamDynamic`, `teamMission` or `teamLiquid`), its position, its size, its parent and its place in the paint order, and SHALL read it back so that the stamp is the same, with the same boundary and the same arrows. The four keys are defined kinds: a file that holds a stamp SHALL open, with no alert, and a document written before this change, which holds none, SHALL be written and read exactly as before. No field SHALL be added to the document or to the file for the stamps, no text, colour, dash, arrow or image SHALL be written for them (the boundary and the arrows are properties of the kind, which the application owns), and the format version SHALL stay 1. A stamp SHALL be written with no `text` field, no avatar field and no `number` field. Saving SHALL stay repeatable (two saves of the same document at the same time give the same bytes). The parent of a stamp is recomputed when the file is opened like that of any contained shape (see "The parents of an opened document are recomputed"), so that a stamp whose centre lies on a Crew follows that Crew after the file is opened.

#### Scenario: Team stamps survive a save and an open
- **WHEN** the user creates a Crew bar, a Steady Team and a Liquid Team on it, enlarges the Liquid Team to 84 by 42, saves and opens the file
- **THEN** the new window shows a Crew bar, a Steady Team of 56 by 28 and a Liquid Team of 84 by 42, at the same places, with the same kinds and the same drawings

#### Scenario: A team stamp keeps its parent through a save
- **WHEN** a stamp lies on a Crew bar, the document is saved and opened, and the user drags the Crew bar
- **THEN** the stamp has the Crew bar as its parent and moves with it

#### Scenario: A team stamp writes only its kind
- **WHEN** the user saves a document with a Mission Team and reads `document.json`
- **THEN** the stamp holds the kind key `teamMission`, its position and its size, and no `text`, colour, dash, arrow, avatar or `number` field, and the manifest has the format version 1

#### Scenario: A document without team stamps is unchanged
- **WHEN** a document with a Base and a Crew bar and no stamp is saved
- **THEN** no shape of `document.json` has a team kind, and the file holds no field it did not hold before this change

#### Scenario: Saving a team stamp is repeatable
- **WHEN** the clock is fixed and a document with team stamps is saved twice
- **THEN** the two files are byte for byte identical

#### Scenario: A file written by hand with a team stamp opens
- **WHEN** the user opens a file whose document holds a shape of the kind `teamDynamic`
- **THEN** the file opens in a new window and the shape is drawn as a Dynamic Team, with no alert
