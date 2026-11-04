# Spec Delta

## MODIFIED Requirements

### Requirement: The image import is named in both languages

The system SHALL write the accessible name and the tooltip of the Import image button of the File group (see `icon-toolbar`) in the language of the interface: "Import image" in English and "Importer une image" in French. It SHALL name the kind `image` with a text of its own, "Image" in English and "Image" in French, from a key of its own, so that no two kinds share a key (the table holds 44 kinds, with 44 different keys, the card included, see "The cards are named in both languages"). It SHALL write the three messages of the alert of a refused image in both languages, each preceded by the name of the file, which is content and SHALL NOT be translated: the file is larger than 20 MiB ("The file is too large (over 20 MB)." and "Le fichier est trop volumineux (plus de 20 Mo)."), the file is not a JPEG, PNG or SVG image that can be read ("This file is not a supported image." and "Ce fichier n'est pas une image prise en charge."), and the SVG cannot be made safe ("This SVG cannot be made safe." and "Ce SVG ne peut pas être rendu sûr."). The names and the messages SHALL follow a change of language at once, without a reload, and the two dictionaries SHALL hold the same keys, so that no key is left without a French or an English text. The dialog of the shell takes its title from the language of the window (see `desktop-shell`): "Import image" and "Importer une image".

#### Scenario: The button is named in French
- **WHEN** the board is opened on a new document with a French locale
- **THEN** the accessible name of the Import image button is "Importer une image"

#### Scenario: The button is named in English
- **WHEN** the board is opened on a new document with an English locale
- **THEN** the accessible name of the Import image button is "Import image"

#### Scenario: Switching changes the name of the button at once
- **WHEN** the interface is in English and the user switches to French
- **THEN** the accessible name and the tooltip of the Import image button change to "Importer une image" without a reload

#### Scenario: The too large message is written in both languages
- **WHEN** the user chooses a PNG of 20 MiB plus one byte named `big.png`, in English and then in French
- **THEN** the alert reads "big.png: The file is too large (over 20 MB)." and then "big.png: Le fichier est trop volumineux (plus de 20 Mo)."

#### Scenario: The unsupported message is written in both languages
- **WHEN** the user chooses a text file named `notes.png`, in English and then in French
- **THEN** the alert reads "notes.png: This file is not a supported image." and then "notes.png: Ce fichier n'est pas une image prise en charge."

#### Scenario: The unsafe message is written in both languages
- **WHEN** the user chooses an SVG whose style imports an outside resource, named `bad.svg`, in English and then in French
- **THEN** the alert reads "bad.svg: This SVG cannot be made safe." and then "bad.svg: Ce SVG ne peut pas être rendu sûr."

#### Scenario: Switching the language rewrites a shown alert
- **WHEN** the alert of a refused image is shown in English and the user switches to French
- **THEN** the alert is written in French and still names the file

#### Scenario: Every kind still has a different name
- **WHEN** the names of the 44 kinds are read in English and in French
- **THEN** no two kinds share a name within a language, the image is named "Image" and the card is named "Card" and "Carte"

#### Scenario: The two dictionaries hold the same keys
- **WHEN** the keys of the English and the French dictionaries are compared
- **THEN** they are the same, and each new key has a text in both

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
- **THEN** the Help button of the Display group is named "Aide" then "Help", and its tooltip carries the same name in the language of the interface

#### Scenario: Every shortcut has a label in both languages

- **WHEN** the Help dialog is open on the Shortcuts tab in French and then in English
- **THEN** no row of the tab has an empty label, and no two rows of the tab share a label in the same language

#### Scenario: The words around the credits follow the language

- **WHEN** the Help dialog is open on the Licenses and credits tab in French and then in English
- **THEN** the labels of the source, of the license and of the version are in French, then in English, and the eight credits are written the same way in both languages

## ADDED Requirements

### Requirement: The cards are named in both languages

The system SHALL write in French or in English, following the language of the interface, which is the language of the document, and with the same rules as the rest of the interface (no visible word on a button, a name that never falls back to a key, a switch of language that needs no reload): the accessible name and the tooltip of the Cards button ("Cards" in English and "Cartes" in French), the name of the cards dialog ("unFIX cards" and "Cartes unFIX"), its close button ("Close" and "Fermer"), the "Add the whole deck" button ("Add the whole deck" and "Ajouter tout le jeu"), the accessible name of its list of tabs, the message of a card that could not be loaded ("This card could not be loaded." and "Cette carte n'a pas pu être chargée."), the name of the kind `card` ("Card" and "Carte") and the banner text of every card ("Official unFIX card · © M3K · CC BY-NC-SA" and "Carte officielle unFIX · © M3K · CC BY-NC-SA"). The name of each of the eight decks and the title of each card SHALL be the ones the cards print in that language, taken from the catalog (see "The catalog lists the decks and the cards" in `unfix-cards`), and the unFIX terms of those names stay as the cards write them (see "unFIX terms are not translated"). The dialog is modal, so the language is switched with the dialog closed and the dialog then opens in the new language; a card already on the board has its banner rewritten at once. The two dictionaries SHALL hold the same keys. The name of the card kind, the banner and the interface texts are interface text: the document and the file SHALL hold none of them (see "The document holds no interface text").

#### Scenario: The Cards button is named in both languages
- **WHEN** the board is opened in English and then in French
- **THEN** the Cards button is named "Cards" then "Cartes", with a tooltip of the same name, and its name differs from the name of every other button of the palette

#### Scenario: The dialog is named in both languages
- **WHEN** the user opens the cards dialog in English, closes it, switches to French and opens it again
- **THEN** the dialog is named "unFIX cards" and then "Cartes unFIX", its close button is named "Close" and then "Fermer", and its deck button is named "Add the whole deck" and then "Ajouter tout le jeu"

#### Scenario: The deck names follow the language
- **WHEN** the cards dialog is open in French
- **THEN** the eight tabs are named "Types d'équipes", "Types de Forums", "Types de Base", "Brises-dépendances", "Attributs de rôle", "Niveaux de participation", "Compositions d'équipe" and "Engagements temporels", in that order

#### Scenario: A card title follows the language
- **WHEN** the cards dialog is open on the Crew Types tab in English and then in French
- **THEN** the second thumbnail is named "Value Stream Crew" and then "Chaîne de valeur"

#### Scenario: The unavailable message is written in both languages
- **WHEN** the request for a card fails in English and then in French
- **THEN** the dialog says "This card could not be loaded." and then "Cette carte n'a pas pu être chargée."

#### Scenario: The card kind is named on the board
- **WHEN** the board holds a card and the interface is in English and then in French
- **THEN** the tooltip and the accessible name of the card shape are "Card" and then "Carte"

#### Scenario: The document holds no card text
- **WHEN** the user adds a card in English, saves, and reads `document.json`
- **THEN** the document holds no banner text, no deck name and no card title

#### Scenario: The two dictionaries hold the same keys
- **WHEN** the keys of the English and the French dictionaries are compared
- **THEN** they are the same, and each new key has a text in both
