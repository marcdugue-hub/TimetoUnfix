# board-core Specification

## Purpose

Defines the observable properties that the headless-core architecture (decision 0010) must deliver: a recorded gesture replays to the same document outside any browser, what is drawn is what the document holds, and interaction stays fluid at the size of the first spike's baseline. These are the properties the spike must prove for the architecture to be adopted.

## Requirements

### Requirement: Deterministic gesture replay

The system SHALL record the raw input events of a session (pointer, wheel, keyboard, tool and setting commands, with their timestamps), and SHALL reproduce exactly the same document when the same events are replayed on the same starting document, in a browser or outside any browser. That includes the shapes the session created and deleted, with their ids. The outcome of a replay SHALL NOT depend on the wall clock, on the speed of the replay, or on the history of earlier replays.

#### Scenario: Replay reproduces a real drag
- **WHEN** the user drags a Base against another one with real mouse events, then a fresh page with the same starting document replays the recorded events
- **THEN** the replayed document has the same shape positions and the same undo history length as the document after the real drag

#### Scenario: Replay is repeatable
- **WHEN** the same recorded events are replayed twice from the same starting document
- **THEN** both resulting documents are identical

#### Scenario: Replay runs without a browser
- **WHEN** the events recorded from a real drag in the browser are replayed by the core test runner, with no browser and no page
- **THEN** the resulting document is identical to the one read from the page after the real drag

#### Scenario: Replay covers undo and cancel
- **WHEN** the recorded events include a drag, a canceled drag, an undo and a redo
- **THEN** replaying them reproduces the document and the undo and redo availability seen in the browser

#### Scenario: Replay covers creation and deletion
- **WHEN** the recorded events include arming a tool, creating shapes of several kinds (one of them placed beside a Base), deleting a Base with its members, an undo and a redo
- **THEN** replaying them, in a fresh page and by the core test runner with no browser, reproduces the document, the ids of its shapes, the counter of ids, and the undo and redo availability seen in the first session

### Requirement: The page draws what the document holds

The system SHALL draw each shape of the document as vector graphics at the position, size and order the document gives, updating the drawing during a drag and not only at release. A Base SHALL be drawn as an ellipse outline with no fill that does not clip its members.

#### Scenario: Shapes are drawn where the document says
- **WHEN** a document with two Bases and three members is shown at 100 % zoom
- **THEN** every shape appears at the screen position given by its document position and the camera

#### Scenario: The drawing follows the pointer during a drag
- **WHEN** the user presses on a Base outline, moves the pointer 60 pixels and has not yet released
- **THEN** the Base and its members are already drawn at their moved positions

#### Scenario: Overhanging member is fully visible
- **WHEN** a Crew bar member is wider than its Base so that both ends lie beyond the outline
- **THEN** the whole bar is visible, including the parts outside the outline

#### Scenario: Drawing and document stay equal after any gesture
- **WHEN** the user performs a drag, an undo and a redo
- **THEN** after each of them the drawn position of every shape equals its position in the document

### Requirement: Interaction stays fluid at baseline size

The system SHALL handle a pointer move event, from the browser event to the updated drawing, in at most 8 ms at the 95th percentile, and SHALL keep the median frame interval within 10 % of the display refresh interval measured on an idle page. This holds on a document of 10 Bases and 200 shapes when one Base is dragged with its 19 members, both when the drag is free and when the non-overlap rule stops it against another Base. The figures are those of the first spike's baseline (decision 0008), the reference for comparison.

#### Scenario: Free drag at baseline size
- **WHEN** the user drags a Base with 19 members through free area on a document of 10 Bases and 200 shapes, with 120 pointer moves
- **THEN** the 95th percentile of the move handling time is at most 8 ms and the median frame interval is within 10 % of the idle refresh interval

#### Scenario: Drag against an obstacle at baseline size
- **WHEN** the user drags the same Base into another Base and keeps moving, with 120 pointer moves of which most are stopped at contact
- **THEN** the same two limits hold

#### Scenario: Camera zoom at baseline size
- **WHEN** the user zooms with Ctrl and the wheel in 20 steps on the same document
- **THEN** the median frame interval stays within 10 % of the idle refresh interval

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
