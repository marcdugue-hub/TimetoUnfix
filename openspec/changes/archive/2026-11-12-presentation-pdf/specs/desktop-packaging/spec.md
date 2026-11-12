## ADDED Requirements

### Requirement: The packaged app writes a PDF

The system SHALL write a PDF from the packaged app as it does from the unpackaged one (see "A PDF is printed by the shell from the pages the page built" in `desktop-shell`): the Export dialog of the package SHALL offer the PDF format enabled, and a PDF of the presentation SHALL be a file that begins with `%PDF-`, ends with `%%EOF` and holds one page per slide, printed with nothing loaded from the network, the requests of the page all being for the application protocol.

#### Scenario: The packaged app writes a PDF of the presentation
- **WHEN** in the packaged app the user creates two frames with the Frame tile, places a shape, chooses PDF and the Scope Presentation in the Export dialog and exports, the native save dialog answering a path
- **THEN** the file at that path begins with `%PDF-`, ends with `%%EOF` and holds exactly two pages, and every request of the page is for the application protocol
