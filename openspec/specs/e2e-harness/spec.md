# e2e-harness Specification

## Purpose

Keeps the developer's machine clean after end-to-end runs: the servers that the e2e helpers spawn for a test never outlive the test process that started them, and their temporary files are removed when they stop.

## Requirements

### Requirement: Spawned servers die with their worker
Every board-server and fake OpenID Connect provider that an e2e helper spawns SHALL be stopped when the process that started it ends, whether it exits normally, ends on an uncaught error, or receives `SIGINT` or `SIGTERM`, even when the test never called `stop()`. The `webServer` servers of the Playwright config are out of scope.

#### Scenario: A worker that exits leaves no server
- **GIVEN** a Node process that started a board-server and a fake provider through the helpers and never called `stop()`
- **WHEN** that process exits normally
- **THEN** neither spawned server process is alive shortly after

#### Scenario: A worker ended by an uncaught error leaves no server
- **GIVEN** a Node process that started a board-server and a fake provider through the helpers
- **WHEN** that process throws an uncaught error and ends
- **THEN** neither spawned server process is alive shortly after

#### Scenario: A worker ended by SIGINT leaves no server
- **GIVEN** a Node process that started a board-server and a fake provider through the helpers
- **WHEN** that process receives `SIGINT`
- **THEN** it ends and neither spawned server process is alive shortly after

#### Scenario: A worker ended by SIGTERM leaves no server
- **GIVEN** a Node process that started a board-server and a fake provider through the helpers
- **WHEN** that process receives `SIGTERM`
- **THEN** it ends and neither spawned server process is alive shortly after

### Requirement: Stopping a server removes its temporary directory
`stop()` of a board-server started by the e2e helper SHALL stop the process and remove the temporary directory that holds its configuration and data before it resolves.

#### Scenario: Stop removes the server directory
- **GIVEN** a board-server started through the helper, with its temporary directory on disk
- **WHEN** the test calls its `stop()` and the call resolves
- **THEN** the server process is gone and its temporary directory no longer exists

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
