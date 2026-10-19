# Spec Delta

## ADDED Requirements

### Requirement: The text of a shape travels in the file

The system SHALL write the text of a shape in `document.json`, in the format of `rich-text`, together with the position and the size of the shape, and SHALL read it back so that the shape is the same, bit for bit for the numbers and character for character for the text, including line feeds, accented letters, emoji and the characters of the format. A shape with no text SHALL be written with no text field, and a document written before text existed SHALL open and give shapes with no text. A font size SHALL NOT be written. The README of the file SHALL stay for people only and SHALL NOT hold the text of the shapes.

#### Scenario: A text survives a save and an open
- **WHEN** the user types a text with bold, a heading, a bullet, a link, an alignment and an emoji in a post-it, saves, and opens the file
- **THEN** the post-it holds the same text string and shows the same formatting

#### Scenario: The size of a grown post-it survives
- **WHEN** a post-it has grown to hold a long text and the document is saved and opened
- **THEN** the post-it has the same height and shows all its text

#### Scenario: A document without text still opens
- **WHEN** a `.ttufx` file written by the previous version, with a Base and a Crew bar, is opened
- **THEN** the shapes are the same as before and none holds a text

#### Scenario: A shape with no text has no text field
- **WHEN** the user saves a document with an empty post-it and reads `document.json`
- **THEN** the post-it has its position and size and no `text` field

#### Scenario: The font size is not in the file
- **WHEN** the user saves a document with a post-it holding text and reads `document.json`
- **THEN** no field of the file holds a font size

#### Scenario: Saving a text is repeatable
- **WHEN** the same document with texts is saved twice at the same time
- **THEN** the two files are byte for byte identical
