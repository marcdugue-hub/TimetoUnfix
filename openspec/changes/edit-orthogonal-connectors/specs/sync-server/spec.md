## MODIFIED Requirements

### Requirement: The server validates every patch

The server SHALL refuse, whole, a patch message that does not parse, a patch of another version than 1, a patch that puts a shape whose kind is not in the shape table, a patch that puts a connector whose readable `waypoints` hold two consecutive points that lie on neither one horizontal nor one vertical line (within one millionth of a document unit), with the error `bad-route`, and a patch after which the document would hold more shapes than the limit of the configuration. `waypoints` that cannot be read SHALL be dropped and the rest of the patch applied, as the file reads them (see "The edited right-angle route of a connector travels in the file" in `document-file`); their size is bounded by the largest message of the configuration. A refused patch SHALL NOT be numbered, applied, stored nor sent to anyone; its sender SHALL receive an `error` message naming the reason, then the board as the server holds it (see "A refused patch gives its sender the board back" in `live-sync`).

#### Scenario: A patch of another version is refused
- **GIVEN** two participants on "a"
- **WHEN** the first sends a patch of version 2 that puts a Post-it
- **THEN** the first receives the error `bad-version` then the board, the second receives nothing, and the next accepted patch is numbered 1

#### Scenario: A shape of an unknown kind is refused
- **GIVEN** two participants on "a"
- **WHEN** the first sends a patch that puts a shape of the kind "unknown-kind"
- **THEN** the first receives the error `bad-shape` then the board, and the second receives nothing

#### Scenario: A patch beyond the shape limit is refused
- **GIVEN** a server configured with 2 shapes per document, and a document "a" holding 2 shapes
- **WHEN** a participant sends a patch that puts a third shape
- **THEN** it receives the error `too-many-shapes` then the board, and the document still holds 2 shapes

#### Scenario: A message that is not a patch is refused
- **GIVEN** one participant on "a"
- **WHEN** it sends the text `{"t":"ops","ops":[]}`
- **THEN** it receives the error `bad-message` then the board, and it stays connected

#### Scenario: Waypoints that are not orthogonal are refused
- **GIVEN** two participants on "a"
- **WHEN** the first sends a patch that puts a right-angle connector holding the `waypoints` `[[330, 150], [360, 350]]`
- **THEN** the first receives the error `bad-route` then the board, the second receives nothing, and the document holds no such connector
