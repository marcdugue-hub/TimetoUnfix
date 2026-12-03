## ADDED Requirements

### Requirement: A patch applies to a document without the editor

The system SHALL apply a patch to a document held as data alone (every page holding its own shapes and groups, no current page, no selection, no history), with the same meaning as a remote patch applied by the editor (see "A remote patch applies without history"): each operation on the page it names, as written, with no rule; a `put` of a shape the page does not hold adds it at its place in the paint order, or on top without one; an operation on a page or a shape the document does not hold, other than a `put`, changes nothing. This is the copy of the document the server keeps. Applying, in order, the patches of a session to its starting document this way SHALL give the same content as the session's own document (as defined in "The patches of a session rebuild its document"), for every parity fixture.

#### Scenario: Each parity session rebuilds its document without the editor
- **WHEN** the inputs of each parity fixture are replayed by the core test runner and the patches they gave are applied, without an editor, to the same starting document
- **THEN** its content is the content of the replayed session, for every fixture

#### Scenario: An operation on a missing page changes nothing
- **GIVEN** a document of one page
- **WHEN** a patch that deletes a shape of a page the document does not hold is applied without the editor
- **THEN** the document is unchanged
