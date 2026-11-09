## ADDED Requirements

### Requirement: Stacking commands replay identically

The system SHALL record the four commands of `stacking-order` and the right click that opens the context menu as inputs of the session like the other inputs, with the data they need (the command, the point of the press) and their timestamps, and SHALL reproduce exactly the same document when the same inputs are replayed on the same starting document, in a browser or outside any browser: the same paint order, the same selection, the same undo and redo availability. The outcome SHALL NOT depend on the wall clock, on a random source, on the speed of the replay or on the history of earlier replays, and the native build of the core and the WASM build SHALL give identical results, bit for bit. Opening the context menu with the keyboard and closing it SHALL leave no input, since they change neither the document nor the selection.

#### Scenario: Replay reproduces a session that reorders the free stack
- **WHEN** a real session that creates two Post-its and a free text that overlap, right clicks a Post-it, brings it to the front from the context menu, presses `[`, Alt+] and Alt+[ on a selection of two of them, and undoes and redoes once, is recorded and replayed in a fresh page and by the core test runner
- **THEN** the final documents, paint orders, histories and selections are equal to the recorded ones

#### Scenario: Replay of the stacking commands needs no browser
- **WHEN** the recorded stacking session is replayed by `cargo test` on a machine with no browser
- **THEN** the final document is the recorded one, bit for bit
