## ADDED Requirements

### Requirement: The fit and the zoom shortcuts are named in both languages

The system SHALL name the fit entry of the zoom menu (see "The number opens a menu of four levels" in `zoom-controls`) "Fit to content" in English and "Ajuster au contenu" in French, as its accessible name and its visible text, and SHALL write its key "Shift+1" the same way in both languages, with no translation of the key. The five rows that the Camera group of the Help dialog gains (see "The Shortcuts tab lists the commands in groups" in `help-dialog`) SHALL be labelled "Zoom in", "Zoom out", "Zoom to 100 %", "Fit to content" and "Fit to the selection" in English, and "Zoom avant", "Zoom arrière", "Zoom à 100 %", "Ajuster au contenu" and "Ajuster à la sélection" in French; the names of their keys are not translated. The names SHALL follow a change of language at once, without a reload, and the two dictionaries SHALL hold the same keys, with no empty value.

#### Scenario: The fit entry is named in both languages
- **WHEN** the interface is in French, the user opens the zoom menu, closes it, switches to English and opens it again
- **THEN** the last entry of the menu is "Ajuster au contenu" and then "Fit to content", and it shows "Shift+1" both times

#### Scenario: The zoom and fit rows of the Help dialog follow the language
- **WHEN** the Help dialog is open on the Shortcuts tab in French and then in English
- **THEN** the five rows between the middle-button row and the Hand row are labelled "Zoom avant", "Zoom arrière", "Zoom à 100 %", "Ajuster au contenu" and "Ajuster à la sélection", then "Zoom in", "Zoom out", "Zoom to 100 %", "Fit to content" and "Fit to the selection", and their keys are the same both times

#### Scenario: The words of the fit are in both dictionaries
- **WHEN** the English and French dictionaries are compared
- **THEN** both hold the keys of the fit entry and of the five Help rows, with no empty value
