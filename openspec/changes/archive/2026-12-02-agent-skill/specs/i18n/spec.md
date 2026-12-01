# Spec Delta

## ADDED Requirements

### Requirement: The agent skill is named in both languages

The system SHALL write every word of the Agent skill button, of its dialog and of the folder chooser and the question of its install in the language of the interface, from keys of their own, with no key shown and no empty label: "Agent skill" and "Skill pour agent" for the button and the dialog. The paths shown and the name `timetounfix` are content and SHALL NOT be translated; "Claude Code" and `ttufx` are names and stay as they are.

#### Scenario: The button is named in both languages
- **WHEN** the board is opened in French and the user switches to English
- **THEN** the Agent skill button is named "Skill pour agent" then "Agent skill", and its tooltip carries the same name

#### Scenario: The disabled button says why in both languages
- **WHEN** the board of the web build is opened in French and then in English, and the pointer rests on the Agent skill button
- **THEN** its tooltip says "Le skill pour agent nécessite l'application de bureau." then "The agent skill needs the desktop app."

#### Scenario: Desktop: the dialog follows the language
- **WHEN** in the desktop app the interface is in French, the user opens the Agent skill dialog, closes it, switches to English and opens it again
- **THEN** the dialog is named "Skill pour agent" with the buttons "Installer pour Claude Code", "Copier dans un dossier…" and "Fermer", then "Agent skill" with "Install for Claude Code", "Copy to a folder…" and "Close", and its two sentences are in French, then in English

#### Scenario: Desktop: the messages of the install follow the language
- **WHEN** in the desktop app the interface is in French and the user copies the skill to a folder, then to a folder that cannot be written (Linux and macOS)
- **THEN** the dialog says "Le skill est installé dans" followed by the path, then "Le skill n'a pas pu être installé."

#### Scenario: Desktop: the replacement question follows the language
- **WHEN** in the desktop app the document of the window records French and the user installs the skill where a folder `timetounfix` already exists
- **THEN** the question says "Remplacer le skill pour agent ?" and offers "Remplacer" and "Annuler"
