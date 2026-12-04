# Spec Delta

## ADDED Requirements

### Requirement: The owners section of the Share dialog is named in both languages

The owners section of the Share dialog (spec `sharing`) SHALL follow the language of the interface like the rest of the dialog. Display names are content and SHALL NOT be translated. Both dictionaries SHALL hold its keys.

#### Scenario: The owners section is written in English
- **GIVEN** a signed-in owner on its online board in English
- **WHEN** it opens the Share dialog and adds an address that is not on the whitelist
- **THEN** the section is named "Owners", its field "Owner's e-mail address", its buttons "Add" and "Remove", the owner is followed by "(you)", and the refusal reads "This address is not on the list of owners of this server."

#### Scenario: The owners section is written in French
- **GIVEN** a signed-in owner on its online board in French
- **WHEN** it opens the Share dialog and adds an address that is not on the whitelist
- **THEN** the section is named "Propriétaires", its field "Adresse e-mail du propriétaire", its buttons "Ajouter" and "Retirer", the owner is followed by "(vous)", and the refusal reads "Cette adresse ne figure pas dans la liste des propriétaires de ce serveur."

#### Scenario: The confirmation of a removal and an owner not signed in yet are written in both languages
- **WHEN** a signed-in owner adds a whitelisted address that never signed in and presses Remove on it, once on a board in English and once on a board in French
- **THEN** the list shows "Not signed in yet" and the confirmation reads "Remove this owner from the board?", and then "Pas encore connecté" and "Retirer ce propriétaire du tableau ?"

#### Scenario: The owner words are in both dictionaries
- **WHEN** the English and French dictionaries are compared
- **THEN** every key of the owners section is in both
