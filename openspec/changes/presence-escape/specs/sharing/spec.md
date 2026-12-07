## MODIFIED Requirements

### Requirement: A guest or a reader has no access to the document settings

A page joined as a guest or a reader SHALL NOT show the Properties button (title, document colours, text sizes), the button of the settings panel, nor the button of the presentation panel. No command SHALL open the Properties dialog on such a page: the Properties command has no other way in (no shortcut, no entry of the context menu), and the page of an owner, a co-owner included, keeps it. The server refuses their changes anyway (spec `sync-server`).

#### Scenario: A guest sees no document settings
- **GIVEN** a signed-in owner on its board, and a guest who joined with its link
- **WHEN** the guest page shows the board
- **THEN** it has no Properties button, no settings panel button and no presentation panel button, and the owner page has all three

#### Scenario: A reader sees no document settings
- **GIVEN** a signed-in owner on its board, and a reader who opened its reader link
- **WHEN** the reader page shows the board
- **THEN** it has no Properties button, no settings panel button and no presentation panel button, and the owner page has all three
