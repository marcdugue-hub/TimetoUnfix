# Spec Delta

## ADDED Requirements

### Requirement: The face and the role of an avatar travel in the file

The system SHALL write the face and the role of an avatar in `document.json`, with the other fields of the shape, and SHALL read them back so that the avatar is the same: the face as the name of the face (for example "grinning-face"), and the role Lead as a field present only for a Lead (a Member writes none). The name of an avatar is the `text` of the shape and travels as any text does (see "The text of a shape travels in the file"). A shape that is not an avatar SHALL be written with no avatar field, an avatar with no name SHALL be written with no `text` field, and a document with no avatar SHALL be written and read exactly as before. No image SHALL be written for a face: the file holds the name of the face and the application owns the image. A face that the application does not know SHALL be kept as it is through a save. Saving SHALL stay repeatable (two saves of the same document at the same time give the same bytes).

#### Scenario: A face and a role survive a save and an open
- **WHEN** the user creates an avatar, gives it the face "alien", makes it Lead, writes the name "Alice", saves and opens the file
- **THEN** the avatar has the face "alien", is drawn as a Lead and shows "Alice" under its disc

#### Scenario: A Member writes no role
- **WHEN** the user saves a document with a Member avatar and reads `document.json`
- **THEN** the avatar holds its face and no field for the role

#### Scenario: An avatar with no name has no text
- **WHEN** the user saves a document with an avatar that was never named and reads `document.json`
- **THEN** the avatar has its position, its size and its face, and no `text` field

#### Scenario: No image is written for a face
- **WHEN** the user saves a document with an avatar and lists the content of the `.ttufx` archive
- **THEN** the archive holds no image file for the face, and `document.json` holds no SVG data

#### Scenario: A document without avatars is unchanged
- **WHEN** a document with a Base and a Crew bar and no avatar is saved
- **THEN** no shape of `document.json` has an avatar field

#### Scenario: Saving an avatar is repeatable
- **WHEN** the same document with avatars is saved twice at the same time
- **THEN** the two files are byte for byte identical
