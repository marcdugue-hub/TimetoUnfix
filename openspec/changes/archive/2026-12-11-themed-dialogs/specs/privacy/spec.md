## ADDED Requirements

### Requirement: The Privacy link shows the focus ring

The link Privacy of the online screens SHALL show, when focused from the keyboard, an outline of the width and colour of the focus ring tokens. Its text, its colour and its target SHALL stay as they are.

#### Scenario: The Privacy link of the documents page focused from the keyboard shows the focus ring
- **GIVEN** a signed-in owner A on the documents page, with the default theme
- **WHEN** A presses Tab until the link Privacy has the focus
- **THEN** the link Privacy has an outline of 2px, solid, in the colour `#0b57d0`
