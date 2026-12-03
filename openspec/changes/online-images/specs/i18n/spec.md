## ADDED Requirements

### Requirement: The online image refusals are named in both languages

The system SHALL write the four messages of an image refused online (quota full, server disk full, not allowed, not sent) in the language of the interface, each preceded by the name of the file, which is content and SHALL NOT be translated; the texts are those of the scenarios below. They SHALL follow a change of language at once, and both dictionaries SHALL hold their keys.

#### Scenario: The quota message is written in both languages
- **GIVEN** an owner on an online board of a server whose admin quota is smaller than a PNG named `big.png`
- **WHEN** the owner imports `big.png` in English, then switches the document to French and imports it again
- **THEN** the alert reads "big.png: The storage space of this board is full." and then "big.png: L'espace de stockage de ce tableau est plein."

#### Scenario: The disk message is written in both languages
- **GIVEN** an owner on an online board of a server whose minimum free disk is larger than its free space
- **WHEN** the owner imports a PNG named `a.png` in English, then switches the document to French and imports it again
- **THEN** the alert reads "a.png: The server has no space left for images." and then "a.png: Le serveur n'a plus de place pour les images."

#### Scenario: The reader message is written in both languages
- **GIVEN** an owner and a reader on an online board
- **WHEN** the reader imports a PNG named `a.png` in English, then the owner switches the document to French and the reader imports it again
- **THEN** the reader's alert reads "a.png: You cannot add images to this board." and then "a.png: Vous ne pouvez pas ajouter d'images à ce tableau."

#### Scenario: The sending message is written in both languages
- **GIVEN** an owner on an online board whose upload address is unreachable
- **WHEN** the owner imports a PNG named `a.png` in English, then switches the document to French and imports it again
- **THEN** the alert reads "a.png: The image could not be sent to the server." and then "a.png: L'image n'a pas pu être envoyée au serveur."

#### Scenario: A shown online refusal follows a change of language
- **WHEN** the alert of an image refused for the quota is shown in English and the owner switches the document to French
- **THEN** the alert is written in French and still names the file
