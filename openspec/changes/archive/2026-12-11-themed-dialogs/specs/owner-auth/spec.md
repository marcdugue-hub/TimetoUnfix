## ADDED Requirements

### Requirement: The account menu wears the tokens

In the account menu of a signed-in owner, the name field SHALL wear the field tokens (`--ttufx-field-background`, `--ttufx-field-text`, `--ttufx-field-border`, `--ttufx-field-radius`), the link My boards SHALL be in the link colour (`--ttufx-color-link`), and My boards and Sign out SHALL show, when focused from the keyboard, an outline of the width and colour of the focus ring tokens. The texts, the place of the menu, the order of its controls, their accessible names and their behaviour SHALL stay as they are.

#### Scenario: The name field and My boards of the account menu use the tokens
- **GIVEN** a signed-in owner A on an online board, with the default theme
- **WHEN** A opens the account menu
- **THEN** the name field has the background `#ffffff`, the text `#1a1a1a`, a 1px solid border `#8a8a8a` and a radius of 6 pixels, and My boards has the colour `#0b57d0`

#### Scenario: Sign out focused from the keyboard shows the focus ring
- **GIVEN** a signed-in owner A on an online board, with the default theme
- **WHEN** A opens the account menu and presses Tab from the name field until Sign out has the focus
- **THEN** My boards, then Sign out, has an outline of 2px, solid, in the colour `#0b57d0`
