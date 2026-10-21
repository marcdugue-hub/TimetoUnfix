# Spec Delta

## MODIFIED Requirements

### Requirement: Text edits and resizes replay identically

The system SHALL replay a recorded session that creates a post-it, edits its text, resizes it and undoes and redoes those steps, with the same final document on the native build of the core and in Chromium, bit for bit. The text measurements that the page makes (the height a text needs at a width) SHALL be part of the recorded session as data, so that a replay needs no layout engine. The replay SHALL NOT depend on the font of the machine.

#### Scenario: Replay reproduces a session with text and resize
- **WHEN** a real session that creates a post-it, types a text, resizes it by a handle, undoes and redoes is recorded and replayed natively and in Chromium
- **THEN** the final documents and histories are equal to the recorded ones

#### Scenario: Replay with text needs no browser
- **WHEN** the recorded session with text is replayed by `cargo test` on a machine with no browser and no fonts
- **THEN** the final document is the recorded one
