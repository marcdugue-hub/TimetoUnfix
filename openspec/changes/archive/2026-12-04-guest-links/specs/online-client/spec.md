# Spec Delta

## ADDED Requirements

### Requirement: A reader's board is read-only

A page joined to an online board as a reader SHALL turn the board read-only for as long as it is joined, without the banner of a lost connection: a gesture SHALL change nothing in the document, send nothing and leave no undo step, while the camera, the selection and the page list keep working.

#### Scenario: A reader's gesture changes nothing
- **GIVEN** a signed-in owner on its board holding one Post-it, and a visitor who opened its reader link
- **WHEN** the reader page creates a Post-it from the toolbar and drags the existing Post-it 200 pixels to the right
- **THEN** the reader page still holds only the existing Post-it at its former position, it shows no "Reconnecting…" banner, and the owner page receives nothing

#### Scenario: A reader still follows the changes of the owner
- **GIVEN** a signed-in owner on its board, and a visitor who opened its reader link
- **WHEN** the owner creates a Post-it from the toolbar
- **THEN** the reader page shows the Post-it at the same position
