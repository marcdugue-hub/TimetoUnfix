# Spec Delta

## MODIFIED Requirements

### Requirement: The Help dialog is translated

The system SHALL show every word of the Help dialog and of its Help button in French or in English,
following the language of the interface and with the same rules as the rest of the interface: no
name that falls back to a key, no empty label, and a switch of language that needs no reload. The
Help button SHALL be named "Help" in English and "Aide" in French, in its accessible name and in its
tooltip; the dialog SHALL be named the same way. The two tabs SHALL be named "Shortcuts" and
"Licenses and credits" in English and "Raccourcis" and "Licences et crédits" in French; the close
button SHALL be named "Close" and "Fermer"; the seven groups of the Shortcuts tab SHALL be named
"Selection", "Camera", "History", "Clipboard", "Move", "Text" and "Files" in English and
"Sélection", "Caméra", "Historique", "Presse-papiers", "Déplacement", "Texte" and "Fichiers" in
French; the rows of the Shortcuts tab SHALL each have a label of their own in both languages; and
the words around the credits ("Source", "License", "Version") SHALL be translated. The unFIX terms
stay in English (`unfix/10-sources-et-limites.md`), and the names of the licenses, the authors, the
sources and the links are not translated. The dialog is modal, so the language is switched with the
dialog closed: the dialog SHALL then open in the new language, and the dialog of each window follows
the language of that window.

#### Scenario: The dialog follows the language

- **WHEN** the interface is in French, the user opens the Help dialog, closes it, switches to English and opens it again
- **THEN** the dialog is named "Aide" and then "Help", its tabs are named "Raccourcis" and "Licences et crédits" and then "Shortcuts" and "Licenses and credits", and its close button is named "Fermer" and then "Close"

#### Scenario: The group headings follow the language

- **WHEN** the Help dialog is open on the Shortcuts tab in French and then in English
- **THEN** the seven group headings are "Sélection", "Caméra", "Historique", "Presse-papiers", "Déplacement", "Texte" and "Fichiers", then "Selection", "Camera", "History", "Clipboard", "Move", "Text" and "Files", in that order

#### Scenario: The Help button is named in both languages

- **WHEN** the interface is in French and the user switches to English
- **THEN** the Help button of the File group is named "Aide" then "Help", and its tooltip carries the same name in the language of the interface

#### Scenario: Every shortcut has a label in both languages

- **WHEN** the Help dialog is open on the Shortcuts tab in French and then in English
- **THEN** no row of the tab has an empty label, and no two rows of the tab share a label in the same language

#### Scenario: The words around the credits follow the language

- **WHEN** the Help dialog is open on the Licenses and credits tab in French and then in English
- **THEN** the labels of the source, of the license and of the version are in French, then in English, and the eight credits are written the same way in both languages

## ADDED Requirements

### Requirement: The behavior settings button and its panel are named in both languages

The system SHALL write, in the language of the interface (see "The interface speaks French or English") and with the same rules as the rest of the interface (no visible word on the button, no name that falls back to a key, no empty label): the accessible name and the tooltip of the settings button of the Display group, "Behavior settings" in English and "Réglages du comportement" in French, and the accessible name of the settings panel, which SHALL be the same. The seven switches of the panel keep the names that the interface gives them. The names SHALL follow a change of language at once, without a reload, and the two dictionaries SHALL hold the same keys.

#### Scenario: The settings button is named in both languages
- **WHEN** the interface is in French and the user switches to English
- **THEN** the settings button of the Display group is named "Réglages du comportement" then "Behavior settings", and its tooltip carries the same name

#### Scenario: The panel is named in both languages
- **WHEN** the settings panel is unfolded in French, the user switches to English (the dialog of the language takes the focus, which folds the panel) and unfolds the panel again
- **THEN** the panel is named "Réglages du comportement" then "Behavior settings", and no switch of it has an empty name
