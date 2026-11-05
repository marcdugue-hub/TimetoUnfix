# Spec Delta

## MODIFIED Requirements

### Requirement: The four avatar tiles show their faces and roles

The system SHALL draw one tile per avatar kind, in the Avatar group, as a small version of the avatar that the tile creates. The first three tiles SHALL show a white Member disc, with no ring, and the face of their kind: "grinning-face" and "slightly-smiling-face" (see `assets/avatars/smyley/flat/`), and, for the third, the robot "robot-01" (see `assets/avatars/robots/` and `assets/README.md`). The fourth tile SHALL show a Lead avatar: the light grey disc `#d8d8d8` with the double black ring, and the face "smiling-face-with-smiling-eyes" (P2 in `unfix/02-lire-le-schema.md`). The tiles SHALL hold no text, and the four SHALL be drawn differently from one another. Each tile SHALL have an accessible name and a tooltip in the language of the interface, and no two tiles SHALL share a name (see `i18n`).

#### Scenario: The first avatar tile shows the default face
- **WHEN** the board is opened
- **THEN** the first avatar tile shows a white disc with no ring and the "grinning-face" smiley

#### Scenario: The other Member avatar tiles show their faces
- **WHEN** the board is opened
- **THEN** the second avatar tile shows a white disc with no ring and the "slightly-smiling-face" smiley, and the third shows a white disc with no ring and the "robot-01" robot

#### Scenario: The Lead avatar tile shows the grey disc
- **WHEN** the board is opened
- **THEN** the fourth avatar tile shows a light grey disc with a double black ring and the "smiling-face-with-smiling-eyes" smiley

#### Scenario: The avatar tiles are named in both languages
- **WHEN** the board is opened in English and then in French
- **THEN** the four avatar tiles are named "Avatar", "Slightly smiling avatar", "Robot avatar" and "Lead avatar", then "Avatar", "Avatar légèrement souriant", "Avatar robot" and "Avatar Lead", and each has a tooltip with its name
