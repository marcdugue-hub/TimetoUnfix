# Spec Delta

## ADDED Requirements

### Requirement: A card travels in the file

The system SHALL write a card in `document.json` like an image (see "The image of a shape travels in the file"): with the key of its kind (`card`), its position, its size, its parent, its place in the paint order and the identity of its asset (the lowercase hexadecimal SHA-256 of the stored bytes), and no `text`, fill, avatar or number field, and no field for the language, the banner or the card title: the picture is an asset of the archive and the banner is drawn by the application. The card kind is a defined kind: a file with a card SHALL keep the format version 1 and SHALL open in the editor with the card drawn. A document without a card SHALL be written exactly as before this change. A card that names an asset the document does not declare SHALL be refused by the rule of "Files that are refused", as an image is; the picture of a card that is no longer on the board (deleted or undone) SHALL NOT be written (see "Assets travel inside the file"). Two cards of one picture SHALL be two shapes that name one asset, stored once. Saving a document with cards SHALL be repeatable: with the clock fixed, two saves give the same bytes.

#### Scenario: A card writes its kind and the identity of its asset
- **WHEN** the user adds a card and saves
- **THEN** `document.json` holds a shape with the kind key `card`, its position, its size and the identity of its asset, and no `text`, fill, avatar, number or language field, and the manifest has the format version 1

#### Scenario: The picture of a card is an asset of the archive
- **WHEN** the user adds a card, saves, and reads the archive
- **THEN** the archive holds the picture under `assets/` with the media type `image/png`, and the stored picture is the card picture (its `IDAT` data are those of the card file)

#### Scenario: A document without a card is unchanged
- **WHEN** a document with a Base and a Crew bar and no card is saved
- **THEN** no shape of `document.json` has the kind `card`, and the file holds no field it did not hold before this change

#### Scenario: Two cards of one picture are one asset
- **WHEN** the user adds the same card twice and saves
- **THEN** the archive holds one entry under `assets/`, and `document.json` declares one asset and two cards that name it

#### Scenario: A file whose card names an undeclared asset is refused
- **WHEN** the user opens a file in which a shape of the kind `card` names an asset that the document does not declare
- **THEN** an alert says that the file is not a valid document, no window is opened, and the document is unchanged

#### Scenario: A deleted card leaves no asset in the file
- **WHEN** the user adds a card, deletes it and saves
- **THEN** the archive holds no `assets/` folder and `document.json` declares no asset

#### Scenario: Saving a document with a card is repeatable
- **WHEN** the clock is fixed and a document with a card is saved twice
- **THEN** the two files are identical byte for byte
