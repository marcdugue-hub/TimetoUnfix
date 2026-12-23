# Spec Delta

## MODIFIED Requirements

### Requirement: The documents page shows the versions of a board

Each board under "My boards" and "Shared with me" SHALL have a Versions item in its More menu (spec `documents-page`, "Each board row groups its secondary actions in a More menu") that opens a dialog listing the board's versions, newest first, each with its date and time in the language of the browser, a version made by a restore marked "Before restore", and "No version yet." when there is none. Each version SHALL have a Restore button that asks for confirmation, restores it, says "Version restored." and lists the versions again.

#### Scenario: The dialog lists the versions of a board
- **GIVEN** a signed-in owner A on the documents page, and a board "Plan" of A holding one daily version
- **WHEN** A presses Versions on "Plan"
- **THEN** a dialog lists one version showing a date and a time, with a Restore button

#### Scenario: A board without versions says so
- **GIVEN** a signed-in owner A on the documents page, and a new board "Plan" of A
- **WHEN** A presses Versions on "Plan"
- **THEN** the dialog reads "No version yet."

#### Scenario: Restore from the dialog changes the board for everyone
- **GIVEN** a signed-in owner A on the documents page, a guest G on the board "Plan" of A, "Plan" holding a daily version with one Post-it and a current document with two
- **WHEN** A presses Versions on "Plan", then Restore on the version, and confirms
- **THEN** G's board shows one Post-it, and A's dialog reads "Version restored." and lists a version marked "Before restore" first

#### Scenario: A board joined by a link offers no versions
- **GIVEN** a guest G and a reader R on the board "Plan" through its links
- **WHEN** they look at their board pages
- **THEN** neither page holds a Versions control
