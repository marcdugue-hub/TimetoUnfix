## MODIFIED Requirements

### Requirement: A participant who joins receives the board

The server SHALL send a participant who joins a board, before any operation, a participant id unique on that board, an author seed unique among the seeds given on that board (4 characters, lowercase ASCII letters and digits, starting with a letter; see "New ids carry the author seed of the session" in `board-core`), the current shapes of the board and the sequence number of the last operation applied; the page SHALL then show exactly those shapes.

#### Scenario: The server sends the board to a participant who joins
- **GIVEN** a board holding two shapes after 5 operations
- **WHEN** a participant joins
- **THEN** it first receives a participant id, an author seed, the two shapes and the number 5

#### Scenario: A participant who joins sees the shapes already there
- **GIVEN** a first participant who created a Base and a post-it on an online board
- **WHEN** a second participant opens the same board
- **THEN** the second page shows the Base and the post-it at the same positions as the first

#### Scenario: Two participants receive different seeds
- **GIVEN** a board with one participant
- **WHEN** a second participant joins
- **THEN** the two welcomes hold different author seeds

### Requirement: Participants never issue the same shape id

A page joined to an online board SHALL give the editor the author seed of its welcome, so that the ids of the shapes, groups and pages it creates carry that seed and two participants creating them at the same time never give two different elements the same id.

#### Scenario: Two participants create a shape at the same time
- **GIVEN** two participants on the same empty online board
- **WHEN** both create a post-it before either has received the other's
- **THEN** both pages show two post-its, with two different ids

#### Scenario: A participant's shape carries its seed
- **GIVEN** a participant on an online board
- **WHEN** it creates a Base from the toolbar
- **THEN** the id of the Base is `base-<seed>-<n>` with the author seed of its welcome, and the other participants show it under that id
