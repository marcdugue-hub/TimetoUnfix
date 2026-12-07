## ADDED Requirements

### Requirement: An owner runs one import at a time

The server SHALL let each owner account run at most `max_running_imports_per_owner` imports at once (a field of its configuration, default 1; a value of 0 SHALL stop the server at start with an error naming the field). An import runs from the moment its request has passed the session, `X-CSRF-Token` and `Origin` checks until its answer is decided or its client is gone. A `POST /documents/import` of an owner that already runs that many imports SHALL be answered 429 `import-running` after those checks and before its body is read, and SHALL store nothing; the imports of other owners SHALL NOT be held back. The slot of an import SHALL be freed when it ends, whatever the outcome: accepted, refused with any code, failed on the server, or abandoned by a client that goes away before its body is sent. The documents page SHALL show this refusal with the name of the file and the reason "an import is already running; wait for it to finish.".

#### Scenario: A second import of the same owner is refused while the first runs
- **GIVEN** a server with the default configuration, signed-in owners A and B, and an import of A whose body is only half sent
- **WHEN** A sends a second valid `.ttufx` to the import route, declaring a body larger than `max_import_bytes`, then B sends a valid `.ttufx`
- **THEN** A's second answer is 429 `import-running` (not 413) without A owning a new board, and B's answer is 200 with a new board of B

#### Scenario: The number of running imports follows the configuration
- **GIVEN** a server configured with `max_running_imports_per_owner = 2`, a signed-in owner A, and two imports of A whose bodies are only half sent
- **WHEN** A sends a third valid `.ttufx` to the import route
- **THEN** the answer is 429 `import-running` and A owns no new board

#### Scenario: A limit of zero running imports is refused
- **WHEN** the server reads a configuration file with `max_running_imports_per_owner = 0`
- **THEN** it refuses the file with an error naming `max_running_imports_per_owner`

#### Scenario: The import slot is freed when the import succeeds
- **GIVEN** a signed-in owner A, an import of A of a valid `.ttufx` whose body is only half sent, and a second import of A answered 429 `import-running`
- **WHEN** the rest of the first body is sent, then A sends another valid `.ttufx`
- **THEN** the first answer is 200, and the next one is 200 with a second new board of A

#### Scenario: The import slot is freed when the import is refused
- **GIVEN** a signed-in owner A, an import of A of a file that is not an archive whose body is only half sent, and a second import of A answered 429 `import-running`
- **WHEN** the rest of the first body is sent, then A sends a valid `.ttufx`
- **THEN** the first answer is 400 `invalid-file`, and the next one is 200 with a new board of A

#### Scenario: The import slot is freed when the client goes away
- **GIVEN** a signed-in owner A, an import of A whose body is only half sent, and a second import of A answered 429 `import-running`
- **WHEN** the client of the first import closes its connection, then A sends a valid `.ttufx`
- **THEN** within five seconds an import of A is answered 200 with a new board of A

#### Scenario: A refused import while another runs is explained
- **GIVEN** a signed-in owner A on the documents page in English, and an import of A whose body is only half sent
- **WHEN** A presses Import a board and chooses a valid `plan.ttufx`
- **THEN** the page shows "plan.ttufx could not be imported: an import is already running; wait for it to finish." and "My boards" is unchanged
