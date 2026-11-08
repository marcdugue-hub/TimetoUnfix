# Spec Delta

## Purpose

Defines the observable properties that the headless-core architecture (decision 0010) must deliver: a recorded gesture replays to the same document outside any browser, what is drawn is what the document holds, and interaction stays fluid. With this change the properties hold for a document of several pages.

## ADDED Requirements

### Requirement: Pages replay identically

The system SHALL record the six page operations (`createPage`, `renamePage`, `deletePage`, `duplicatePage`, `reorderPage`, `switchPage`; see `pages`) as inputs of the session like the other inputs, with the data they need (the id of the page, the name the page sent, the position) and their timestamps, and SHALL reproduce exactly the same document when the same inputs are replayed on the same starting document, in a browser or outside any browser: the same pages with their ids, names, order and shapes, the same shape and group ids, the same counter of ids, the same current page, the same camera and selection of each page, and the same undo and redo availability. A starting document that has no page list, as every document recorded before the pages, SHALL read as a document of one page named "Page 1" holding its shapes, so that a recorded session of such a document replays unchanged and its recorded final document, read the same way, is equal. The outcome SHALL NOT depend on the wall clock, on a random source, on the speed of the replay or on the history of earlier replays. The native build of the core and the WASM build SHALL give identical results, bit for bit.

#### Scenario: Replay reproduces a session with pages
- **WHEN** a real session that creates a page, draws a Base on it, renames the page, switches back to the first page, moves a shape, undoes twice (the second undo making the other page current), redoes, duplicates a page and deletes a page is recorded and replayed in a fresh page and by the core test runner
- **THEN** the final documents, the page lists, the current page, the ids, the counter, the histories and the selection are equal to the recorded ones

#### Scenario: Replay with pages needs no browser
- **WHEN** the recorded session with pages is replayed by `cargo test` on a machine with no browser
- **THEN** the final document is the recorded one, bit for bit

#### Scenario: A session recorded before the pages replays unchanged
- **WHEN** each parity fixture recorded before the pages, whose starting document and recorded final document have no page list, is replayed natively and in Chromium
- **THEN** the final documents, histories, selections and cameras are equal to the recorded ones, with no fixture regenerated

#### Scenario: Replay is repeatable with pages
- **WHEN** the same recorded session with pages is replayed twice from the same starting document
- **THEN** both resulting documents are identical

### Requirement: The page draws the current page only

The system SHALL draw the shapes of the current page, at the position, size and order the page gives, and nothing of any other page. When the current page changes — a switch, a deletion of the current page, or an undo or a redo that makes another page current — the drawing SHALL be rebuilt from the new current page, and the camera and the selection SHALL be those that page remembered (see "Each page remembers its camera and its selection" in `pages`). The page SHALL be given the list of pages (id and name, in order) and the current page by the core with every change, so that a later change can show them; this change adds no control for them.

#### Scenario: Only the shapes of the current page are drawn
- **WHEN** the first page holds three shapes, the second page holds two, and the second page is made current
- **THEN** the board draws two shapes, each at the screen position given by its document position and the camera

#### Scenario: The drawing and the document stay equal across a switch
- **WHEN** the user drags a shape, switches page, switches back, undoes and redoes
- **THEN** after each of these the drawn position of every shape equals its position in the document of the current page

#### Scenario: A file is drawn on its first page
- **WHEN** the user opens a file of two pages
- **THEN** the board draws the shapes of the first page and the page list holds both pages, in order
