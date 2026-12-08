## ADDED Requirements

### Requirement: The touch input is named in both languages

The buttons of the touch toolbar, the name of that toolbar and the notice of a phone (spec `touch-input`) SHALL speak the language of the browser, like the rest of the page. Both dictionaries SHALL hold their keys.

#### Scenario: The touch toolbar is written in English
- **GIVEN** a browser emulating a tablet whose language is `en-US`
- **WHEN** it opens the board page
- **THEN** the toolbar "Touch tools" holds the buttons "Post-it", "Edit text", "Undo" and "Redo"

#### Scenario: The touch toolbar is written in French
- **GIVEN** a browser emulating a tablet whose language is `fr-FR`
- **WHEN** it opens the board page
- **THEN** the toolbar "Outils tactiles" holds the buttons "Post-it", "Modifier le texte", "Annuler" and "Rétablir"

#### Scenario: The phone notice is written in French
- **GIVEN** a browser emulating a phone whose language is `fr-FR`
- **WHEN** it opens the board page
- **THEN** the page shows the notice "Lecture seule sur un téléphone"

#### Scenario: The words of the touch input are in both dictionaries
- **WHEN** the English and French dictionaries are compared
- **THEN** "Touch tools", "Post-it", "Edit text", "Undo", "Redo" and "View only on a phone" are in both, the French ones reading "Outils tactiles", "Post-it", "Modifier le texte", "Annuler", "Rétablir" and "Lecture seule sur un téléphone"
