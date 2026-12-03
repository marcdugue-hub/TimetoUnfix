# Spec Delta

## ADDED Requirements

### Requirement: A read-only board records no step

While a board is read-only (an online page whose connection is lost, spec `online-client`), a gesture SHALL change nothing in the document and SHALL NOT be recorded as a step, and Undo and Redo SHALL do nothing and keep both stacks as they were.

#### Scenario: Undo while reconnecting does nothing
- **GIVEN** two participants on the same online board, the first has created a post-it, then its connection is lost
- **WHEN** the first presses Cmd/Ctrl+Z
- **THEN** the first page still shows the post-it, and once its connection is back both pages show the post-it

### Requirement: The history is empty after a resynchronisation

An online page that joins its board again after a lost connection SHALL start with empty undo and redo stacks, as after its first join: the steps recorded before the loss SHALL NOT be undone or redone on the board the server gave back.

#### Scenario: Undo after a reconnection does nothing
- **GIVEN** two participants on the same online board, the first has created a post-it, lost its connection and joined again
- **WHEN** the first presses Cmd/Ctrl+Z
- **THEN** both pages still show the post-it
