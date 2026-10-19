# Spec Delta

## MODIFIED Requirements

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
