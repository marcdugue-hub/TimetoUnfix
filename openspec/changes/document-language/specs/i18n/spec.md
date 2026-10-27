# Spec Delta

## MODIFIED Requirements

### Requirement: The interface speaks French or English

The system SHALL show every tooltip, accessible name and message of the interface in French or in
English. The language of a window SHALL be the language that its document records when the document
records one, and otherwise the locale reported by the host: French when that locale is French,
whatever the region, and English otherwise. A new or blank document SHALL start with the language of
the host and SHALL record no language of its own. Opening a file SHALL apply the language of its
document to the interface of the window that shows it, at once and without a reload, and SHALL leave
the window where the user asked as it was, so that two windows SHALL be able to show two languages at
the same time and a change of language in one SHALL NOT reach the other. The user SHALL be able to
change the language at any time with the language control of the toolbar (see `icon-toolbar`); the
change SHALL take effect at once, without reloading the page, SHALL write the chosen language into
the document of that window (see `document-file`), and SHALL leave the shapes, the settings, the
selection, the armed tool, the camera and an open text exactly as they were. A document that never
had a language chosen SHALL keep following the locale of the host wherever it is opened. A text that
has no translation SHALL fall back to English rather than show a key. The toolbar shows no visible
text (see `icon-toolbar`), so the language of the commands is the language of their tooltips and
accessible names.

#### Scenario: A French locale starts in French
- **WHEN** the board is opened on a new document with a French locale (for example `fr-CA`)
- **THEN** the accessible names of the Open and Save buttons, of the switches, of the language control and of the palette tiles are in French, and the document records no language

#### Scenario: Any other locale starts in English
- **WHEN** the board is opened on a new document with a German locale
- **THEN** the same accessible names are in English, and the document records no language

#### Scenario: Switching changes every label at once
- **WHEN** the interface is in English and the user switches to French
- **THEN** the labels (the accessible names and tooltips) of Open, Save, the switches, the language control and every palette tile change to French without a reload

#### Scenario: Switching leaves the session as it is
- **WHEN** a shape is selected, a tool is armed and the user switches the language
- **THEN** the shape is still selected, the tool is still armed, the shapes and the settings of the document are unchanged, and the document records the language the user chose

#### Scenario: Messages follow the language
- **WHEN** the interface is in French and the user opens a refused file
- **THEN** the alert is written in French, and it is written in English after the user switches to English

#### Scenario: A file brings its language to its window
- **WHEN** a window whose interface is in English opens a file whose document records French
- **THEN** the interface of the new window is in French, its language control marks French, the window where the user asked is still in English, and the document of the new window still records French

#### Scenario: A file without a language follows the host locale
- **WHEN** a window whose host locale is French opens a file whose document records no language
- **THEN** the interface of the new window is in French, and the document of the new window still records no language

#### Scenario: The language of a document is remembered by its file
- **WHEN** the interface is in English, the user switches to French, saves, and a fresh window whose host locale is English opens the saved file
- **THEN** the interface of the new window is in French and its language control marks French

### Requirement: The document holds no interface text

The system SHALL NOT write into the document or into the file any text that belongs to the
interface or depends on the interface language. A kind is identified in the document by a key and is
named for the user only by the interface. The language of the interface SHALL be the one exception,
as an identifier and not as a text: the document records one of the two codes `fr` and `en` (see
`document-file`), the application never puts the name of a language, a label or a message of the
interface into a shape, a group or a setting, and drawing shapes in one language rather than another
SHALL write nothing.

#### Scenario: A document does not know its language
- **WHEN** the same shapes are drawn in French and in English, and the language control is not used
- **THEN** the two documents are identical
