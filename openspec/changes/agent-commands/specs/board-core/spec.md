# Spec Delta

## ADDED Requirements

### Requirement: Commands replay identically

The system SHALL record each command of `agent-commands` applied to the board as an input of the session, with the whole command and its timestamp, and SHALL reproduce the same document when the inputs are replayed on the same starting document, in a browser or outside any browser: the same shapes, ids, counter, parents, paint order and undo and redo availability, a failed command failing the same way, bit for bit between the native and the WASM builds.

#### Scenario: Replay reproduces a session with commands
- **WHEN** a session that applies, through the test hook, a command creating a Base with two Crews and five members, a `set`, a `move`, a failed command, an undo and a redo is recorded and replayed in a fresh page and by the core test runner
- **THEN** the final documents, ids, counters and histories are equal to the recorded ones

#### Scenario: Replay with commands needs no browser
- **WHEN** the recorded session with commands is replayed by `cargo test` on a machine with no browser
- **THEN** the final document is the recorded one, bit for bit

#### Scenario: Replay of commands is repeatable
- **WHEN** the same recorded session with commands is replayed twice from the same starting document
- **THEN** both resulting documents are identical
