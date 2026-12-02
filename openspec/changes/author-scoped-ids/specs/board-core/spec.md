## ADDED Requirements

### Requirement: New ids carry the author seed of the session

The system SHALL let the host give the editor of a session an author seed, a string of 1 to 16 characters made of lowercase ASCII letters and digits that starts with a letter, unique per session: the server gives it to a participant of an online board (see `live-sync`), the page draws it when it starts a local session, in the web build and in the desktop shell alike, and the command line draws it for each run (see `agent-cli`). While a seed is set, every id the editor issues SHALL take the form `<kind>-<seed>-<n>` for a shape of any kind (connectors, images, frames, legends and cards included), `group-<seed>-<n>` for a group and `page-<seed>-<n>` for a page, where `n` comes from the counter of ids of the document, which only goes up, and where an id already held in the document is skipped as before (see "Shape ids are issued by the document" in `shape-lifecycle` and "Ids are unique across the pages" in `pages`). Two sessions with different seeds SHALL never issue the same id. Without a seed the editor SHALL issue ids of the form `<kind>-<n>`, `group-<n>` and `page-<n>`, as before this requirement, so that a recorded session with no seed replays unchanged. A seed that does not follow the rule above SHALL be ignored, the session keeping the seed it had. Giving the seed SHALL be an input of the session, recorded and replayed like the others; it SHALL NOT change the document, SHALL NOT be an undo step and SHALL NOT be written in the file. The core SHALL draw no seed itself: it holds no clock and no random source, and the same document, the same seed and the same inputs SHALL always give the same ids, in a browser or outside any browser.

#### Scenario: A created shape carries the author seed
- **GIVEN** a page whose session has the author seed `ab` and a document whose counter of ids is at 0
- **WHEN** the user creates a Base from the toolbar
- **THEN** the Base has the id `base-ab-0`

#### Scenario: A group and a page carry the author seed
- **GIVEN** a page whose session has the author seed `ab`
- **WHEN** the user creates two Post-its, groups them with Cmd/Ctrl+G and creates a page
- **THEN** the group id starts with `group-ab-` and the new page id starts with `page-ab-`

#### Scenario: A drawn connector carries the author seed
- **GIVEN** a page whose session has the author seed `ab` and a board holding two Bases
- **WHEN** the user draws a connector from the first Base to the second
- **THEN** the connector id starts with `connector-ab-`

#### Scenario: Two sessions never issue the same id
- **GIVEN** two pages that open the same file, one with the author seed `ab` and one with the author seed `cd`
- **WHEN** each creates a Base
- **THEN** the two Bases have different ids, `base-ab-<n>` and `base-cd-<n>`

#### Scenario: A local session draws its own seed
- **WHEN** the page starts a local session with no seed given to it and the user creates a Base
- **THEN** the id of the Base matches `base-<seed>-<n>`, where the seed is 4 lowercase letters or digits starting with a letter

#### Scenario: A page without a seed keeps the plain form
- **GIVEN** a test page opened with no author seed
- **WHEN** the user creates a Base in an empty document
- **THEN** the Base has the id `base-0`

#### Scenario: A seed that breaks the rule is ignored
- **GIVEN** a page whose session has the author seed `ab`
- **WHEN** the seed `A-1` is given to the session and the user creates a Base
- **THEN** the id of the Base starts with `base-ab-`

#### Scenario: Giving the seed is not an undo step
- **WHEN** a fresh page is given the author seed `ab`
- **THEN** undo and redo are not available and the document is unchanged

#### Scenario: A session with a seed replays identically
- **WHEN** a session given the author seed `ab` creates a Base, a group and a page, and its recorded inputs are replayed by the core test runner with no browser
- **THEN** the replayed document holds the same ids, the same counter of ids and the same undo and redo availability as the recorded one
