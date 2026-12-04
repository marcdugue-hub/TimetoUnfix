# Spec Delta

## ADDED Requirements

### Requirement: A participant who joined by a link never exports

A page joined to an online board with a guest link or a reader link SHALL NOT export: the Export button SHALL be disabled and the Export shortcut SHALL open no dialog, as for any guest or reader (spec `online-client`, "Guests and readers cannot export"). The page holds only the shared pages (spec `sharing`), so no other page could be exported anyway.

#### Scenario: A guest of a link cannot export
- **GIVEN** a signed-in owner on its board holding a Post-it, and a visitor who joined with its guest link
- **WHEN** the guest page shows the Post-it and its user presses the Export shortcut
- **THEN** the Export button of the guest page is disabled and no Export dialog opens

#### Scenario: A reader of a link cannot export
- **GIVEN** a signed-in owner on its board holding a Post-it, and a visitor who opened its reader link
- **WHEN** the reader page shows the Post-it and its user presses the Export shortcut
- **THEN** the Export button of the reader page is disabled and no Export dialog opens
