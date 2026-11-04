# Spec Delta

## MODIFIED Requirements

### Requirement: The free text is named in both languages

The system SHALL name the free text "Text" in English and "Texte" in French, in the accessible name and the tooltip of its tile, and SHALL name the family that holds the Post-it, the free text, the Legend button, the Cards button and the Import image button "Facilitation tools" in English and "Outils de facilitation" in French. The free text is not an unFIX symbol, so its name carries no unFIX term and is translated like any other word of the interface. The document SHALL hold no name: a kind is the key `text`. Switching the language SHALL change the name of the tile and of the family at once, SHALL keep a free text open for editing, and SHALL NOT change its text.

#### Scenario: The Text tile follows the language
- **WHEN** the board is opened in French and then in English
- **THEN** the tile is named "Texte" and its tooltip is "Texte" in French, and both are "Text" in English

#### Scenario: The family of the free text is named Notes
- **WHEN** the board is opened in French and then in English
- **THEN** the group that holds the Post-it and the Text tiles is named "Outils de facilitation" and then "Facilitation tools"

#### Scenario: Switching the language keeps a free text open
- **WHEN** a free text holds "Plan", is open for editing, and the user switches the language
- **THEN** the free text is still open, its text is still "Plan", and the tooltip of its tile is in the new language

#### Scenario: The text of a free text is not translated
- **WHEN** a free text holds "Bonjour" and the user switches the language to English
- **THEN** the free text still holds "Bonjour"

### Requirement: The Turf types, the palette groups and the Turf toolbar are named in both languages

The system SHALL show, in French or in English following the language of the interface and with the same rules as the rest of the interface (no visible word on a button, a name that never falls back to a key): the names of the four Turf kinds, the name of the palette group that holds the Base and the Turf tiles, the name of the Turf tile and the names of the four type buttons of the Turf toolbar. The four Turf kinds SHALL be named "Team of Teams Turf", "House Turf", "Product Area Turf" and "Business Unit Turf" in English, and "Turf Team of Teams", "Turf House", "Turf Product Area" and "Turf Business Unit" in French, each from a key of its own, and no two SHALL share a name in a language. The group that holds the Base and the Turf tiles SHALL be named "Base and Turf" in English and "Base et Turf" in French; the other groups keep the names of `icon-toolbar`, and the fifth group is named in "The Investment Horizon stars and the Annotations group are named in both languages". The Turf tile SHALL be named after the kind it creates, "Team of Teams Turf" and "Turf Team of Teams". The type buttons of the Turf toolbar SHALL carry the names of the four kinds in the language of the interface. Switching the language while a Turf is selected SHALL change those names at once, without a reload, and SHALL keep the Turf selected, its kind, its style and the document unchanged. The kind of a Turf is stored in the document and SHALL NOT depend on the language.

#### Scenario: The Turf types are named in both languages
- **WHEN** the Turf toolbar is shown in English and then in French
- **THEN** its four type buttons are named "Team of Teams Turf", "House Turf", "Product Area Turf" and "Business Unit Turf", then "Turf Team of Teams", "Turf House", "Turf Product Area" and "Turf Business Unit", in that order

#### Scenario: The Turf tile is named after its type
- **WHEN** the board is opened in English and then in French
- **THEN** the Turf tile is named "Team of Teams Turf" then "Turf Team of Teams", and its tooltip has the same name

#### Scenario: The palette groups are named in both languages
- **WHEN** the board is opened in English and then in French
- **THEN** the six groups are named "Base and Turf", "Crews", "Forums", "Avatars", "Annotations" and "Facilitation tools", then "Base et Turf", "Crews", "Forums", "Avatars", "Annotations" and "Outils de facilitation", in that order

#### Scenario: The Turf toolbar follows the language
- **WHEN** the interface is in French and the user selects a House Turf, then switches to English
- **THEN** the four type buttons are named in French, then in English, and the Turf is still selected, still a House Turf, with the House button pressed

#### Scenario: The Turf names never repeat
- **WHEN** the Turf toolbar is shown in French and then in English
- **THEN** none of its four type buttons has an empty name, and no two of them share a name in the same language

#### Scenario: The stored Turf kind does not depend on the language
- **WHEN** the user chooses the House Turf in French in one document and in English in another, and reads each `document.json`
- **THEN** both shapes hold the same kind key

### Requirement: The Investment Horizon stars and the Annotations group are named in both languages

The system SHALL show, in French or in English following the language of the interface and with the same rules as the rest of the interface (no visible word on a button, a name that never falls back to a key): the name of the Annotations palette group, the name of the Annotations tile, the accessible name and the tooltip of the star toolbar, and the names of its four type buttons. The group SHALL be named "Annotations" in both languages. The four kinds SHALL be named, each from a key of its own, "Maintenance star", "Improvement star", "Extension star" and "Disruption star" in English, and "Étoile Maintenance", "Étoile Amélioration", "Étoile Extension" and "Étoile Disruption" in French. The names are those of the horizons of the cards (`unfix/07-annotations-du-schema.md`, section 1; the French library writes Amélioration and the card of the third horizon Extension); no two SHALL share a name in a language. The Annotations tile SHALL be named after the kind it creates, "Maintenance star" and "Étoile Maintenance", and its tooltip SHALL have the same name. The star toolbar SHALL be named "Star type" in English and "Type d'étoile" in French, and the type buttons SHALL carry the names of the four kinds. The letter M, I, E or D drawn on a star is not an interface text: it is fixed whatever the language and SHALL NOT be translated (see `investment-stars`). Switching the language while a star is selected SHALL change those names at once, without a reload, and SHALL keep the star selected, its kind, its size, its parent and the document unchanged. The kind of a star is stored in the document as a key and SHALL NOT depend on the language.

#### Scenario: The Annotations group and tile are named in both languages
- **WHEN** the board is opened in English and then in French
- **THEN** the fifth palette group is named "Annotations" both times, and its tile is named "Maintenance star" then "Étoile Maintenance", with a tooltip of the same name

#### Scenario: The four star kinds are named in both languages
- **WHEN** the star toolbar is shown in English and then in French
- **THEN** its four type buttons are named "Maintenance star", "Improvement star", "Extension star" and "Disruption star", then "Étoile Maintenance", "Étoile Amélioration", "Étoile Extension" and "Étoile Disruption", in that order

#### Scenario: The star toolbar follows the language
- **WHEN** the interface is in French and the user selects a Disruption star, then switches to English
- **THEN** the toolbar is named "Type d'étoile" then "Star type", the buttons are named in the new language, and the star is still selected, still a Disruption star, with the Disruption button pressed

#### Scenario: The star names never repeat
- **WHEN** the star toolbar is shown in French and then in English
- **THEN** none of its four type buttons has an empty name, and no two of them share a name in the same language

#### Scenario: The stored star kind does not depend on the language
- **WHEN** the user changes a star to the Extension type in French in one document and in English in another, and reads each `document.json`
- **THEN** both shapes hold the same kind key

### Requirement: The image import is named in both languages

The system SHALL write the accessible name and the tooltip of the Import image button of the Facilitation tools group of the palette (see `icon-toolbar`) in the language of the interface: "Import image" in English and "Importer une image" in French. It SHALL name the kind `image` with a text of its own, "Image" in English and "Image" in French, from a key of its own, so that no two kinds share a key (the table holds 44 kinds, with 44 different keys, the card included, see "The cards are named in both languages"). It SHALL write the three messages of the alert of a refused image in both languages, each preceded by the name of the file, which is content and SHALL NOT be translated: the file is larger than 20 MiB ("The file is too large (over 20 MB)." and "Le fichier est trop volumineux (plus de 20 Mo)."), the file is not a JPEG, PNG or SVG image that can be read ("This file is not a supported image." and "Ce fichier n'est pas une image prise en charge."), and the SVG cannot be made safe ("This SVG cannot be made safe." and "Ce SVG ne peut pas être rendu sûr."). The names and the messages SHALL follow a change of language at once, without a reload, and the two dictionaries SHALL hold the same keys, so that no key is left without a French or an English text. The dialog of the shell takes its title from the language of the window (see `desktop-shell`): "Import image" and "Importer une image".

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
