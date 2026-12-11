## ADDED Requirements

### Requirement: The Share dialog wears the tokens

The e-mail field of the owners in the Share dialog SHALL wear the field tokens (`--ttufx-field-background`, `--ttufx-field-text`, `--ttufx-field-border`, `--ttufx-field-radius`), and every button of the dialog SHALL show, when focused from the keyboard, an outline of the width and colour of the focus ring tokens. The texts, the order of the controls, their accessible names and the behaviour of the dialog SHALL stay as they are.

#### Scenario: The e-mail field of the Share dialog uses the field tokens
- **GIVEN** a signed-in owner A on an online board, with the default theme
- **WHEN** A opens the Share dialog
- **THEN** the e-mail field of the owners has the background `#ffffff`, the text `#1a1a1a`, a 1px solid border `#8a8a8a` and a radius of 6 pixels

#### Scenario: A button of the Share dialog focused from the keyboard shows the focus ring
- **GIVEN** a signed-in owner A on an online board, with the default theme
- **WHEN** A opens the Share dialog and presses Tab until Copy link of the guest link has the focus
- **THEN** Copy link has an outline of 2px, solid, in the colour `#0b57d0`
