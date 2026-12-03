## ADDED Requirements

### Requirement: Page operations travel as patch operations

The system SHALL give, in the patch of a step (see "A recorded step gives a patch" in `board-core`), one operation per page operation: a created or duplicated page SHALL be one operation holding the whole page, its shapes in paint order and its groups, and its place in the list; a rename, a move in the list, a background and a deletion SHALL each be one operation naming the page. A remote page operation SHALL change the list of pages as written and SHALL NOT change the current page, except that a remote deletion of the current page makes current the page that a deletion from the list would (see "Deleting a page"); a remote deletion of the only page SHALL change nothing.

#### Scenario: A duplicated page is one operation with its content
- **GIVEN** a page holding a Base with a Crew bar inside it and a group of two Post-its
- **WHEN** the user duplicates the page from its menu
- **THEN** the patch holds one operation, which creates the copy right after the original with its four shapes, under their new ids, and its group

#### Scenario: A remote created page does not become current
- **GIVEN** a document of one page holding a Base
- **WHEN** a remote patch creates the page "Ideas" holding a Post-it
- **THEN** the page list shows "Ideas" second, the first page is still current, and switching to "Ideas" draws the Post-it

#### Scenario: A remote rename, move and background change the page list
- **GIVEN** a document of the pages "One" and "Two", "One" current
- **WHEN** a remote patch renames "Two" to "Board", moves it first and gives it a background
- **THEN** the page list shows "Board" then "One", "One" is still current, and switching to "Board" shows its background

#### Scenario: A remote deletion of the current page shows the previous one
- **GIVEN** a document of three pages, the second current
- **WHEN** a remote patch deletes the second page
- **THEN** the document holds the first and the third pages, and the first page is current
