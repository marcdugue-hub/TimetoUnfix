# Spec Delta

## ADDED Requirements

### Requirement: Online, only an owner starts the presentation

On a page joined to an online board as a guest or a reader, the Presentation button SHALL stay hidden (archived spec `sharing`), so the Presentation panel and its Present button are out of reach, and the shortcut Cmd/Ctrl+Enter SHALL NOT start a presentation. A page joined as an owner, and a page that is not online, SHALL start it as before; an owner's presentation is followed by the others (spec `facilitation`).

#### Scenario: A guest cannot present
- **GIVEN** a signed-in owner and a guest on an online board holding one frame
- **WHEN** the guest, with the focus on the board, presses Cmd+Enter on macOS or Ctrl+Enter elsewhere
- **THEN** the guest's page shows no Presentation button and no Present button, and neither the guest's page nor the owner's shows a presentation

#### Scenario: A reader's shortcut starts nothing
- **GIVEN** a signed-in owner and a reader on an online board holding one frame
- **WHEN** the reader, with the focus on the board, presses Cmd+Enter on macOS or Ctrl+Enter elsewhere
- **THEN** the reader's page shows no presentation, and neither does the owner's

#### Scenario: An owner presents online
- **GIVEN** a signed-in owner on an online board holding one frame
- **WHEN** the owner presses Cmd+Enter on macOS or Ctrl+Enter elsewhere
- **THEN** the owner's page shows the presentation of the frame
