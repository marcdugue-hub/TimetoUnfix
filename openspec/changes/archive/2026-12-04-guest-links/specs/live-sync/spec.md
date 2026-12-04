# Spec Delta

## MODIFIED Requirements

### Requirement: A refused patch gives its sender the board back

A page whose patch the server refused SHALL receive the board as the server holds it and show it in place of its own state, so that it never keeps a change nobody else sees; its history SHALL then be empty. A reader's page sends no patch at all (spec `online-client`, "A reader's board is read-only"), so the refusal is shown with a guest's change of a page that is not shared with it.

#### Scenario: A reader's post-it disappears
- **GIVEN** an owner page and a reader page on the same online board
- **WHEN** the reader creates a post-it from the toolbar
- **THEN** the reader page never shows the post-it and sends no patch, and the owner page never shows it

#### Scenario: A guest's post-it on a page not shared disappears
- **GIVEN** a server that trusts the join address, an owner page and a guest page on the same online board, the guest's address sharing no page of the board
- **WHEN** the guest creates a post-it from the toolbar
- **THEN** the guest page no longer shows the post-it once the server answered, and the owner page never shows it
