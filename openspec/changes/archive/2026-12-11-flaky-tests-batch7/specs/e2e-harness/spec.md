# Spec Delta

## ADDED Requirements

### Requirement: Every test server gets its own data directory
Every in-process board-server that a Rust test of the workspace starts SHALL get a data directory that no other server of the same test run uses and that is empty when the server starts, however close in time two tests start their servers, including two tests of one process that start within the same tick of the system clock. Two servers SHALL never share a database, so that no server ever runs the schema migration on a database that another server created.

#### Scenario: Servers started in the same clock tick get two data directories
- **GIVEN** the configuration helper of the in-process servers of the relay tests
- **WHEN** a test asks it for a thousand configurations in a row, as fast as it can, in one process
- **THEN** the thousand data directories are all different, and each is empty

#### Scenario: Concurrent relay tests all start their server
- **GIVEN** the relay tests of `board-server`, run with the default number of test threads
- **WHEN** the suite runs twenty times in a row
- **THEN** every server starts in every run, and no run reports "duplicate column name"
