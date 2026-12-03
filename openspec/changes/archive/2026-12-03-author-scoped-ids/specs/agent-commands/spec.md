## ADDED Requirements

### Requirement: Commands issue ids of the author seed

The system SHALL issue the ids of the elements, groups and pages that a command creates (`create`, `createMany`, a connector, an image, `group`, `createPage`, `duplicatePage`) in the form of the author seed of the session that applies it (see "New ids carry the author seed of the session" in `board-core`), and the result SHALL return those ids, so that a later command can reference them.

#### Scenario: A command in the open app carries the author seed
- **GIVEN** a page whose session has the author seed `ab`
- **WHEN** the test hook applies `{"op":"create","kind":"base","label":"Acme"}`
- **THEN** the result lists one created id that starts with `base-ab-`, and the board draws the Base under that id

#### Scenario: A connector command carries the author seed
- **GIVEN** a page whose session has the author seed `ab` and a board holding the Bases "A" and "B"
- **WHEN** the test hook applies a command that creates a connector from "A" to "B"
- **THEN** the result lists one created id that starts with `connector-ab-`
