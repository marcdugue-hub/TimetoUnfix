# Spec Delta

## ADDED Requirements

### Requirement: The image import is named in both languages

The system SHALL write the accessible name and the tooltip of the Import image button of the File group (see `icon-toolbar`) in the language of the interface: "Import image" in English and "Importer une image" in French. It SHALL name the kind `image` with a text of its own, "Image" in English and "Image" in French, from a key of its own, so that no two kinds share a key (the table holds 43 kinds, with 43 different keys). It SHALL write the three messages of the alert of a refused image in both languages, each preceded by the name of the file, which is content and SHALL NOT be translated: the file is larger than 20 MiB ("The file is too large (over 20 MB)." and "Le fichier est trop volumineux (plus de 20 Mo)."), the file is not a JPEG, PNG or SVG image that can be read ("This file is not a supported image." and "Ce fichier n'est pas une image prise en charge."), and the SVG cannot be made safe ("This SVG cannot be made safe." and "Ce SVG ne peut pas être rendu sûr."). The names and the messages SHALL follow a change of language at once, without a reload, and the two dictionaries SHALL hold the same keys, so that no key is left without a French or an English text. The dialog of the shell takes its title from the language of the window (see `desktop-shell`): "Import image" and "Importer une image".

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
- **WHEN** the names of the 43 kinds are read in English and in French
- **THEN** no two kinds share a name within a language, and the image is named "Image"

#### Scenario: The two dictionaries hold the same keys
- **WHEN** the keys of the English and the French dictionaries are compared
- **THEN** they are the same, and each new key has a text in both
