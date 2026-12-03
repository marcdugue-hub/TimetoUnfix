## ADDED Requirements

### Requirement: A duplicated page takes ids of the author seed

The system SHALL issue the id of a page made by `duplicatePage`, and the ids of the shapes and groups of its copy, in the form of the author seed of the session (see "New ids carry the author seed of the session" in `board-core`), whatever the form of the ids of the original page.

#### Scenario: A duplicated page carries the author seed
- **GIVEN** a page whose session has the author seed `ab` and a document whose page `page-0` holds a Base `base-1` and a group `group-2`
- **WHEN** the user duplicates the page from the page control
- **THEN** the new page id starts with `page-ab-`, and its Base and its group have ids that start with `base-ab-` and `group-ab-`
