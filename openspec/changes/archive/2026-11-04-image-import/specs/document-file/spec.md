# Spec Delta

## MODIFIED Requirements

### Requirement: Files that are refused

The system SHALL refuse to open a file written with a format version newer than the one it knows, and SHALL refuse a file that is not a valid `.ttufx`: not a ZIP archive, missing `manifest.json` or `document.json`, a manifest or document that cannot be read, a shape of a kind that has no definition, or an asset that is declared but missing or whose content does not match its declared identity, or a shape that names an asset the document does not declare. The file SHALL be checked before a window is opened. A refused file SHALL open no window and SHALL leave the current document, history, selection and camera exactly as they were. The user SHALL be told in an alert, in the interface language, in the window where they asked to open it, whether the file comes from a newer version or is not a valid document.

#### Scenario: A file from a newer format is refused
- **WHEN** the user opens a file whose manifest has a format version greater than 1
- **THEN** an alert says that the file was written by a newer version of the application, no window is opened, and the document is unchanged

#### Scenario: A file that is not an archive is refused
- **WHEN** the user opens a file that is not a ZIP archive
- **THEN** an alert says that the file is not a valid document, no window is opened, and the document is unchanged

#### Scenario: A file without a document is refused
- **WHEN** the user opens an archive that has a manifest but no `document.json`
- **THEN** an alert says that the file is not a valid document, no window is opened, and the document is unchanged

#### Scenario: A file with an unknown kind is refused
- **WHEN** the user opens a file whose document holds a shape of a kind that is not defined
- **THEN** an alert says that the file is not a valid document, no window is opened, and the document is unchanged

#### Scenario: A file with a missing asset is refused
- **WHEN** the user opens a file whose document declares an asset that is not in the archive
- **THEN** an alert says that the file is not a valid document, no window is opened, and the document is unchanged

#### Scenario: A file whose image names an undeclared asset is refused
- **WHEN** the user opens a file in which a shape of the kind `image` names an asset that the document does not declare
- **THEN** an alert says that the file is not a valid document, no window is opened, and the document is unchanged

#### Scenario: A refused file leaves the session untouched
- **WHEN** a shape is selected, the history holds a step, and the user opens a refused file
- **THEN** the shape is still selected and undo still reverts the step

#### Scenario: The alert goes away
- **WHEN** the alert of a refused file is shown and the user opens a valid file
- **THEN** the alert is no longer shown in the window where the user asked

### Requirement: Assets travel inside the file

The system SHALL store each asset of a document once, in the `assets/` folder of the file, under a name derived from the content of the asset, so that identical content is stored once. The document SHALL declare its assets with their identity, their media type and their size. The system SHALL write, and declare, only the assets that a shape uses: an asset that no shape of the document names SHALL NOT be written, so that an image that the user deleted and did not bring back leaves no asset in the file, and an image that was imported and then undone leaves none either. Opening a file and saving it again SHALL keep every asset that a shape uses, with identical bytes. Which assets a session holds while it runs is not part of the file: a deleted image keeps its bytes in the session, so that an undo or a paste brings it back.

#### Scenario: An asset survives a save and an open
- **WHEN** a document carries an asset that an image uses, is saved, and a fresh page opens the file
- **THEN** the fresh page holds an asset with the same identity, media type and bytes

#### Scenario: Identical content is stored once
- **WHEN** the same bytes are added twice as assets of a document, two images use them, and the document is saved
- **THEN** the file holds one entry for them in `assets/` and the document declares one asset

#### Scenario: A saved file with assets lists them in the archive
- **WHEN** a document with an image is saved and the file is read as a ZIP archive
- **THEN** the archive holds the asset under `assets/` with the bytes that were added

#### Scenario: An asset that no shape uses is not written
- **WHEN** a document carries an asset that no shape names, and it is saved and the file is read as a ZIP archive
- **THEN** the archive holds no `assets/` folder and `document.json` declares no asset

#### Scenario: A deleted image leaves no asset in the file
- **WHEN** the user imports an image, deletes it and saves
- **THEN** the archive holds no `assets/` folder and `document.json` declares no asset

#### Scenario: An undone import leaves no asset in the file
- **WHEN** the user imports an image, presses undo once and saves
- **THEN** the archive holds no `assets/` folder and `document.json` declares no asset

#### Scenario: A deleted image restored by undo keeps its asset
- **WHEN** the user imports an image, deletes it, presses undo once and saves
- **THEN** the archive holds the asset of the image under `assets/` with its bytes

#### Scenario: Two images of the same bytes are one entry
- **WHEN** the user imports the same file twice and saves
- **THEN** the archive holds one entry under `assets/` and `document.json` declares one asset and two images that name it

## ADDED Requirements

### Requirement: The image of a shape travels in the file

The system SHALL write, for a shape of the kind `image`, the identity of its asset (the lowercase hexadecimal SHA-256 of the stored bytes) in a field of that shape in `document.json`, with the key of the kind, its position and its size, and SHALL read it back so that the image is the same and shows the same picture. A shape that is not an image SHALL write no such field, so that a document without an image is written exactly as before and the format version stays 1. A shape of the kind `image` carries no `text`. An image whose asset is in the archive and declared SHALL open with no alert.

#### Scenario: An image survives a save and an open
- **WHEN** the user imports a PNG, moves it, saves, and a fresh window opens the file
- **THEN** the new window shows one image at the same place with the same size, its picture is displayed, and its asset has the identity and the bytes that were saved

#### Scenario: A JPEG and an SVG survive a save and an open
- **WHEN** the user imports a JPEG and an SVG, saves, and a fresh window opens the file
- **THEN** the new window shows two images with their pictures displayed, and the archive holds both assets with the media types `image/jpeg` and `image/svg+xml`

#### Scenario: An image writes its kind and the identity of its asset
- **WHEN** the user saves a document with one imported PNG and reads `document.json`
- **THEN** the image holds the kind key `image`, its position, its size and the identity of its asset, and no `text`, fill, avatar or number field, and the manifest has the format version 1

#### Scenario: A document without an image is unchanged
- **WHEN** a document with a Base and a Crew bar and no image is saved
- **THEN** no shape of `document.json` has the kind `image` or an asset field, and the file holds no field it did not hold before this change

#### Scenario: Saving a document with an image is repeatable
- **WHEN** the clock is fixed and a document with an image is saved twice
- **THEN** the two files are identical, byte for byte
