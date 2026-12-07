## ADDED Requirements

### Requirement: Versions are named in both languages

The Versions button and dialog of the documents page (spec `document-versions`) SHALL speak the language of the browser, like the rest of the page: their words, their messages, their confirmation, and the date and time of each version, written in the format of that language. Both dictionaries SHALL hold their keys.

#### Scenario: The versions are written in English
- **GIVEN** a browser whose language is `en-US`, a signed-in owner with a board "Plan" holding one version made by a restore
- **WHEN** it opens the documents page and presses Versions on "Plan"
- **THEN** the page reads the button "Versions", the dialog title "Versions of Plan", the mark "Before restore" and the button "Restore", and the date of the version is written in English

#### Scenario: The versions are written in French
- **GIVEN** a browser whose language is `fr-FR`, a signed-in owner with a board "Plan" holding one version made by a restore
- **WHEN** it opens the documents page and presses Versions on "Plan"
- **THEN** the page reads the button "Versions", the dialog title "Versions de Plan", the mark "Avant restauration" and the button "Restaurer", and the date of the version is written in French

#### Scenario: The version words are in both dictionaries
- **WHEN** the English and French dictionaries are compared
- **THEN** every key of the Versions button and dialog ("No version yet.", "Version restored.", the confirmation and the refusals included) is in both
