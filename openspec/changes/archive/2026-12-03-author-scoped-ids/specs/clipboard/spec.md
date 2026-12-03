## ADDED Requirements

### Requirement: Copies take ids of the author seed

The system SHALL issue the ids of the shapes and groups made by a duplicate (by the shortcut or by the drag with Alt held) and by a paste in the form of the author seed of the session where the gesture is made (see "New ids carry the author seed of the session" in `board-core`), whatever the form of the ids of the originals and whatever session made the copy.

#### Scenario: A duplicate carries the author seed
- **GIVEN** a page whose session has the author seed `ab` and a board holding a Post-it `postIt-0`
- **WHEN** the user selects the Post-it and presses Cmd/Ctrl+D
- **THEN** the copy has an id that starts with `postIt-ab-`

#### Scenario: A paste from another session takes this session's seed
- **GIVEN** a Post-it copied from a page whose session has the author seed `cd`
- **WHEN** the user pastes it with Cmd/Ctrl+V in a page whose session has the author seed `ab`
- **THEN** the pasted Post-it has an id that starts with `postIt-ab-`
