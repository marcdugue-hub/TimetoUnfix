## ADDED Requirements

### Requirement: A participant who joined by a link never saves the board as a file

A page joined to an online board with a guest link or a reader link SHALL NOT give the board as a `.ttufx` file either (spec `document-file`, "Saving an online board is reserved to its owners"), and the server SHALL give the document of a board to no link token (spec `documents-page`, "An owner downloads a board as a .ttufx file from the documents page"): the rule of the image export covers the board file too.

#### Scenario: A guest of a link gets neither an export nor a file
- **GIVEN** a signed-in owner on its board holding a Post-it, and a visitor who joined with its guest link
- **WHEN** the guest page shows the Post-it and its user presses the Export shortcut, then the Save shortcut
- **THEN** no Export dialog opens and no file is downloaded
