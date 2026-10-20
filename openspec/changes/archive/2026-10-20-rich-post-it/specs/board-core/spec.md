# Spec Delta

## ADDED Requirements

### Requirement: Text edits and resizes replay identically

The system SHALL replay a recorded session that creates a post-it, edits its text, resizes it and undoes and redoes those steps, with the same final document on the native build of the core and in every browser, bit for bit. The text measurements that the page makes (the height a text needs at a width) SHALL be part of the recorded session as data, so that a replay needs no layout engine. The replay SHALL NOT depend on the font of the machine.

#### Scenario: Replay reproduces a session with text and resize
- **WHEN** a real session that creates a post-it, types a text, resizes it by a handle, undoes and redoes is recorded and replayed natively and in each browser
- **THEN** the final documents and histories are equal to the recorded ones

#### Scenario: Replay with text needs no browser
- **WHEN** the recorded session with text is replayed by `cargo test` on a machine with no browser and no fonts
- **THEN** the final document is the recorded one

### Requirement: The page draws the text of the document

The system SHALL draw the text of every shape that holds one, from the document and its definition, in the same place and with the same size as the box of the shape, after every gesture, undo, redo, open and edit session. The text drawn SHALL be what the document holds, and what the editor shows SHALL be what the document will hold once the session is closed.

#### Scenario: The text is drawn where the document says
- **WHEN** a document with two post-its holding text is seeded
- **THEN** each text is drawn inside the box of its post-it

#### Scenario: The drawing and the document stay equal after any gesture
- **WHEN** the user creates a post-it, types, resizes, moves, undoes and redoes
- **THEN** after each of these the drawn text, position and size of the post-it are those of the document

#### Scenario: Text is drawn after an open
- **WHEN** the user opens a file holding a post-it with text
- **THEN** the text is drawn in the post-it with its formatting
