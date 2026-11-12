## MODIFIED Requirements

### Requirement: The document holds no interface text

The system SHALL NOT write into the document or into the file any text that belongs to the
interface or depends on the interface language. A kind is identified in the document by a key and is
named for the user only by the interface. The language of the interface SHALL be the one exception,
as an identifier and not as a text: the document records one of the two codes `fr` and `en` (see
`document-file`), the application never puts the name of a language, a label or a message of the
interface into a shape, a group or a setting, and drawing shapes in one language rather than another
SHALL write nothing. The default name of a frame (see `frames`) SHALL be the one text that the
application writes in the language of the document: "Frame N" in English and "Cadre N" in French,
written once, when the frame is created, as the name of the frame, which then belongs to the user like
a text typed in a shape and SHALL NOT follow a later change of language.

#### Scenario: A document does not know its language
- **WHEN** the same shapes, none of them a frame, are drawn in French and in English
- **THEN** the two documents are identical

#### Scenario: The default name of a frame is written in the language of the document
- **WHEN** the user creates a frame in a document in English and another in a document in French, and reads each `document.json`
- **THEN** the first frame holds the name "Frame 1" and the second the name "Cadre 1", both with the kind `frame`

## ADDED Requirements

### Requirement: The frames and the export scope are named in both languages

The system SHALL write, in the language of the interface, from keys of the dictionaries of `src/i18n/` that exist in both languages: the frame kind, as the accessible name and the tooltip of the Frame tile and of a frame on the board ("Frame" and "Cadre"); the word of the default name of a frame ("Frame" and "Cadre", followed by a space and the number); the accessible name of the field that renames a frame ("Frame name" and "Nom du cadre"); the selection bar of a frame ("Frame" and "Cadre") and its button ("Export frame" and "Exporter le cadre"); the Presentation section of the Properties dialog ("Presentation" and "Présentation") and its selector ("Frame ratio" and "Format des cadres"), whose two choices "16:9" and "4:3" are written the same in both languages; and the Scope of the Export dialog ("Scope" and "Étendue") with its three choices ("Whole drawing" and "Tout le dessin", "Selection" and "Sélection", "Frame" and "Cadre") and its list of frames ("Frame to export" and "Cadre à exporter"). The names of the frames in the list of the Export dialog are content and SHALL NOT be translated. No name SHALL fall back to a key, and no word SHALL be drawn on a button of a bar or of the palette. Switching the language SHALL rename these at once, an open dialog included, SHALL keep the selection and SHALL NOT change the document: the kind of a frame is stored as its key `frame`, the ratio as `4:3` or not at all, and the scope is not stored.

#### Scenario: The Frame tile is named in both languages
- **WHEN** the board is opened in English and then in French
- **THEN** the Frame tile is named "Frame" then "Cadre", each with a tooltip of the same name

#### Scenario: The Export frame button is named in both languages
- **WHEN** a frame is selected and the interface is in English and then in French
- **THEN** the button of its bar is named "Export frame" then "Exporter le cadre"

#### Scenario: The Presentation section is named in both languages
- **WHEN** the Properties dialog is open in French
- **THEN** its section reads "Présentation" and its selector is named "Format des cadres", with the choices "16:9" and "4:3"

#### Scenario: The scope is named in both languages
- **WHEN** the Export dialog is open in English and the user switches to French
- **THEN** the Scope reads "Étendue" with the choices "Tout le dessin", "Sélection" and "Cadre", and the dialog is still open with the same choices

#### Scenario: The frame keys exist in both dictionaries
- **WHEN** the keys of the English and the French dictionaries are compared
- **THEN** they are the same, and every key of the frames and of the scope has a non-empty text in both
