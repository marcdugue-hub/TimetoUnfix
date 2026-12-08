## ADDED Requirements

### Requirement: Creating a version is named in both languages

The "Create a version" button of the Versions dialog (spec `document-versions`), its message, its refusal and the "Created by hand" mark SHALL speak the language of the browser, like the rest of the dialog. Both dictionaries SHALL hold their keys.

#### Scenario: Creating a version is written in English
- **GIVEN** a browser whose language is `en-US`, and a signed-in owner with a board "Plan"
- **WHEN** it opens the documents page, presses Versions on "Plan", then the button "Create a version"
- **THEN** the dialog reads "Version created." and the version listed first is marked "Created by hand"

#### Scenario: Creating a version is written in French
- **GIVEN** a browser whose language is `fr-FR`, and a signed-in owner with a board "Plan"
- **WHEN** it opens the documents page, presses Versions on "Plan", then the button "Créer une version"
- **THEN** the dialog reads "Version créée." and the version listed first is marked "Créée à la main"

#### Scenario: The words of creating a version are in both dictionaries
- **WHEN** the English and French dictionaries are compared
- **THEN** the button "Create a version", the message "Version created.", the refusal "The version could not be created." and the mark "Created by hand" are in both, the French ones reading "Créer une version", "Version créée.", "La version n'a pas pu être créée." and "Créée à la main"
