## ADDED Requirements

### Requirement: The Hand tool is named in both languages

The system SHALL name the Hand toggle of the zoom cluster (see "The cluster holds the Hand toggle" in `zoom-controls`) "Hand (H)" in English and "Main (H)" in French, as its accessible name and its tooltip, and SHALL label the two rows it adds to the Camera group of the Help dialog "Hand tool" and "Back to the selection tool" in English, "Outil main" and "Revenir à l'outil de sélection" in French; the names of their keys are not translated. The names SHALL follow a change of language at once, and both dictionaries SHALL hold the same keys, with no empty value.

#### Scenario: The Hand toggle is named in both languages
- **WHEN** the interface is in French, the pointer rests on the Hand toggle, and the user switches to English and rests the pointer on it again
- **THEN** the toggle is named "Main (H)" with the tooltip "Main (H)" in French, then "Hand (H)" with the tooltip "Hand (H)" in English

#### Scenario: The Hand rows of the Help dialog follow the language
- **WHEN** the Help dialog is open on the Shortcuts tab in French and then in English
- **THEN** the last two rows of the Camera group are labelled "Outil main" and "Revenir à l'outil de sélection", then "Hand tool" and "Back to the selection tool"

#### Scenario: The words of the Hand tool are in both dictionaries
- **WHEN** the English and French dictionaries are compared
- **THEN** both hold the keys of the Hand toggle and of the two Help rows, with no empty value
