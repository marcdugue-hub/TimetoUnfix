# Spec Delta

## ADDED Requirements

### Requirement: The Share dialog is named in both languages

The Share button and the Share dialog (spec `sharing`) SHALL follow the language of the interface like the other controls of the top bar. Page names are content and SHALL NOT be translated. Both dictionaries SHALL hold their keys.

#### Scenario: The Share dialog is written in English
- **GIVEN** a signed-in owner on its online board in English
- **WHEN** it presses the Share button
- **THEN** the button is named "Share", the dialog "Share", the choices "Guest (can edit)" and "Reader (view only)", the group of checkboxes "Pages shared", and the buttons "Copy link" and "New link"; after Copy link it shows "Link copied"

#### Scenario: The Share dialog is written in French
- **GIVEN** a signed-in owner on its online board in French
- **WHEN** it presses the Share button
- **THEN** the button is named "Partager", the dialog "Partager", the choices "Invité (peut modifier)" and "Lecteur (lecture seule)", the group of checkboxes "Pages partagées", and the buttons "Copier le lien" and "Nouveau lien"; after Copier le lien it shows "Lien copié"

#### Scenario: The confirmation of a new link is written in both languages
- **WHEN** a signed-in owner presses New link, once on a board in English and once on a board in French
- **THEN** the confirmation reads "The current link will stop working. Make a new link?" and then "Le lien actuel cessera de fonctionner. Créer un nouveau lien ?"

### Requirement: The screens of a link are named in both languages

The name screen of a guest link and the screen of a link that no longer works (spec `sharing`) come before any document, so they SHALL speak the language of the browser: French when its first language starts with `fr`, English otherwise. Both dictionaries SHALL hold their keys.

#### Scenario: The name screen is written in both languages
- **WHEN** a visitor opens a guest link, once in an `en-US` browser and once in a `fr-FR` browser
- **THEN** the screen reads "Join the board" with the field "Your name" and the button "Join", and then "Rejoindre le tableau" with the field "Votre nom" and the button "Rejoindre"

#### Scenario: The screen of a link that no longer works is written in both languages
- **WHEN** a visitor opens a link with an invented token, once in an `en-US` browser and once in a `fr-FR` browser
- **THEN** the screen reads "This link no longer works. Ask the owner of the board for a new one." and then "Ce lien ne fonctionne plus. Demandez-en un nouveau au propriétaire du tableau."

#### Scenario: The sharing words are in both dictionaries
- **WHEN** the English and French dictionaries are compared
- **THEN** every key of the Share dialog, the name screen and the link screen is in both
