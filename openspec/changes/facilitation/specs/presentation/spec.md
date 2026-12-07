# Spec Delta

## ADDED Requirements

### Requirement: Online, only an owner starts the presentation

On a page joined to an online board as a guest or a reader, the Present button of the panel SHALL be disabled (`aria-disabled="true"`, still in the keyboard path) with a tooltip saying that only an owner presents, and neither the button nor the shortcut Cmd/Ctrl+Enter SHALL start a presentation. A page joined as an owner, and a page that is not online, SHALL start it as before; an owner's presentation is followed by the others (spec `facilitation`).

#### Scenario: A guest's Present button is disabled
- **GIVEN** a signed-in owner and a guest on an online board holding one frame
- **WHEN** the guest opens the Presentation panel and presses Present
- **THEN** the Present button is disabled with the tooltip "Only an owner can present", and the guest's page shows no presentation

#### Scenario: A reader's shortcut starts nothing
- **GIVEN** a signed-in owner and a reader on an online board holding one frame
- **WHEN** the reader, with the focus on the board, presses Cmd+Enter on macOS or Ctrl+Enter elsewhere
- **THEN** the reader's page shows no presentation, and neither does the owner's

#### Scenario: An owner presents online
- **GIVEN** a signed-in owner on an online board holding one frame
- **WHEN** the owner presses Cmd+Enter on macOS or Ctrl+Enter elsewhere
- **THEN** the owner's page shows the presentation of the frame
