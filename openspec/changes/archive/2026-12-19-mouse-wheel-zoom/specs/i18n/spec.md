## ADDED Requirements

### Requirement: The navigation choice is named in both languages

The system SHALL write the names of the navigation choice of the zoom cluster (see "The cluster opens with the navigation choice" in `zoom-controls`) in the language of the interface, with the same rules as the rest of the interface (no visible word on the buttons, no name that falls back to a key, no empty label): the group SHALL be named "Navigation" in both languages; the Trackpad button SHALL be named "Trackpad navigation" in English and "Navigation au pavé tactile" in French, and the Mouse button "Mouse navigation" and "Navigation à la souris"; the tooltip of the pressed button SHALL be its name, and the tooltip of the button that is not pressed SHALL be "Switch to trackpad navigation" or "Switch to mouse navigation" in English and "Passer à la navigation au pavé tactile" or "Passer à la navigation à la souris" in French. The rows of the Camera group of the Help dialog (see "The Shortcuts tab lists the commands in groups" in `help-dialog`) SHALL be labelled "Pan (trackpad)", "Zoom (trackpad)", "Zoom (mouse)", "Choose trackpad or mouse navigation (buttons at the bottom right)", "Pan with the hand" and "Pan with the middle button" in English, and "Déplacer la vue (pavé tactile)", "Zoom (pavé tactile)", "Zoom (souris)", "Choisir la navigation au pavé tactile ou à la souris (boutons en bas à droite)", "Déplacer la vue avec la main" and "Déplacer la vue avec le bouton du milieu" in French; the names of their keys and gestures are not translated, as for the other rows. The names SHALL follow a change of language at once, without a reload, and the two dictionaries SHALL hold the same keys.

#### Scenario: The navigation buttons are named in both languages
- **WHEN** the interface is in French with Trackpad as the mode and the user switches to English
- **THEN** the Trackpad button is named "Navigation au pavé tactile" then "Trackpad navigation", the Mouse button "Navigation à la souris" then "Mouse navigation", and their group "Navigation" both times

#### Scenario: The navigation tooltips are written in both languages
- **WHEN** the interface is in French with Trackpad as the mode, the pointer rests on the Mouse button and then on the Trackpad button, and the same is done in English
- **THEN** the tooltips read "Passer à la navigation à la souris" and "Navigation au pavé tactile" in French, then "Switch to mouse navigation" and "Trackpad navigation" in English

#### Scenario: The Camera rows of the Help dialog follow the language
- **WHEN** the Help dialog is open on the Shortcuts tab in French and then in English
- **THEN** the six rows of the Camera group are labelled "Déplacer la vue (pavé tactile)", "Zoom (pavé tactile)", "Zoom (souris)", "Choisir la navigation au pavé tactile ou à la souris (boutons en bas à droite)", "Déplacer la vue avec la main" and "Déplacer la vue avec le bouton du milieu", then "Pan (trackpad)", "Zoom (trackpad)", "Zoom (mouse)", "Choose trackpad or mouse navigation (buttons at the bottom right)", "Pan with the hand" and "Pan with the middle button"

#### Scenario: The words of the navigation are in both dictionaries
- **WHEN** the English and French dictionaries are compared
- **THEN** both hold the keys of the navigation group, of its two buttons, of their two switch tooltips and of the six Camera rows, with no empty value
