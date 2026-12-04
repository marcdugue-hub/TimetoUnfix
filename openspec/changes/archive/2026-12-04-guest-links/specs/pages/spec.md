# Spec Delta

## ADDED Requirements

### Requirement: The page list of a guest or a reader offers no page operation

A page joined to an online board as a guest or a reader SHALL show in its page list the shared pages only, in their order, with no "..." button and no "Create a new page" row; choosing a row SHALL still switch to that page. Page Up and Page Down SHALL move among the shared pages only.

#### Scenario: A guest's page list holds the shared pages only
- **GIVEN** a signed-in owner on its board of the pages "Today", "Target" and "Detail", and a guest who joined with the guest link sharing "Today" and "Detail"
- **WHEN** the guest opens the page list
- **THEN** the list holds two rows, "Today" and "Detail", with no "..." button and no row "Create a new page"

#### Scenario: A guest switches between its shared pages
- **GIVEN** a guest who joined with a guest link sharing "Today" and "Detail", showing "Today"
- **WHEN** it presses Page Down
- **THEN** the page control shows "Detail"
